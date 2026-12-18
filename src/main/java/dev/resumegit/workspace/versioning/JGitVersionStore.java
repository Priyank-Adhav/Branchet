package dev.resumegit.workspace.versioning;

import org.eclipse.jgit.lib.Constants;
import org.eclipse.jgit.lib.ObjectId;
import org.eclipse.jgit.lib.ObjectInserter;
import org.eclipse.jgit.lib.ObjectReader;
import org.eclipse.jgit.lib.PersonIdent;
import org.eclipse.jgit.lib.RefUpdate;
import org.eclipse.jgit.lib.Repository;
import org.eclipse.jgit.lib.RepositoryBuilder;
import org.eclipse.jgit.lib.TreeFormatter;
import org.eclipse.jgit.revwalk.RevCommit;
import org.eclipse.jgit.revwalk.RevWalk;
import org.eclipse.jgit.treewalk.TreeWalk;
import org.eclipse.jgit.diff.DiffFormatter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

@Component
public class JGitVersionStore implements GitVersionStore {

    private final Path repositoriesDirectory;
    private final ConcurrentHashMap<UUID, ReentrantLock> projectLocks = new ConcurrentHashMap<>();

    @Autowired
    public JGitVersionStore(@Value("${resume.versioning.repositories-directory:./data/repositories}") String path) {
        this(Path.of(path));
    }

    public JGitVersionStore(Path repositoriesDirectory) {
        this.repositoriesDirectory = repositoriesDirectory.toAbsolutePath().normalize();
    }

    @Override
    public void initialize(UUID projectId, String initialBranch) {
        validateBranch(initialBranch);
        withProjectLock(projectId, () -> {
            Path repoPath = repoPath(projectId);
            try {
                Files.createDirectories(repositoriesDirectory);
                if (Files.exists(repoPath)) {
                    throw new VersionStoreException("Project repository already exists.");
                }
                try (Repository repository = new RepositoryBuilder().setBare().setGitDir(repoPath.toFile()).build()) {
                    repository.create(true);
                    // An empty bare repository has no branch ref until its first save.
                }
                return null;
            } catch (IOException e) {
                throw new VersionStoreException("Could not initialize project repository.", e);
            }
        });
    }

    @Override
    public Version save(UUID projectId, SaveVersionRequest request) {
        validateRequest(request);
        return withProjectLock(projectId, () -> {
            try (Repository repository = openRepository(projectId)) {
                String branchRef = branchRef(request.branch());
                ObjectId head = repository.resolve(branchRef);
                String currentHead = head == null ? "" : head.name();
                if (head != null) {
                    try (RevWalk walk = new RevWalk(repository)) {
                        walk.markStart(walk.parseCommit(head));
                        for (RevCommit commit : walk) {
                            if (commit.getFullMessage().startsWith("[request:" + request.idempotencyKey() + "]")) {
                                return toVersion(repository, commit, request.branch());
                            }
                        }
                    }
                }
                if (request.expectedHead() != null && !request.expectedHead().equals(currentHead)) {
                    throw new VersionConflictException("This variant changed since it was loaded. Refresh before saving.");
                }

                ObjectId commitId;
                try (ObjectInserter inserter = repository.newObjectInserter()) {
                    ObjectId blobId = inserter.insert(Constants.OBJ_BLOB,
                            request.content().getBytes(StandardCharsets.UTF_8));
                    TreeFormatter tree = new TreeFormatter();
                    tree.append(request.fileName(), org.eclipse.jgit.lib.FileMode.REGULAR_FILE, blobId);
                    ObjectId treeId = inserter.insert(tree);
                    commitId = createCommit(inserter, treeId, head, request.message(), request.idempotencyKey());
                    inserter.flush();
                }
                RefUpdate update = repository.updateRef(branchRef);
                update.setExpectedOldObjectId(head == null ? ObjectId.zeroId() : head);
                update.setNewObjectId(commitId);
                update.setRefLogMessage("save version", false);
                RefUpdate.Result result = update.update();
                if (result != RefUpdate.Result.NEW
                        && result != RefUpdate.Result.FORCED
                        && result != RefUpdate.Result.FAST_FORWARD) {
                    throw new VersionConflictException("This variant changed while saving. Refresh before trying again.");
                }
                try (RevWalk walk = new RevWalk(repository)) {
                    return toVersion(repository, walk.parseCommit(commitId), request.branch());
                }
            } catch (IOException e) {
                throw new VersionStoreException("Could not save this version.", e);
            }
        });
    }

    private ObjectId createCommit(ObjectInserter inserter, ObjectId treeId, ObjectId parent,
                                  String message, String idempotencyKey) throws IOException {
        org.eclipse.jgit.lib.CommitBuilder builder = new org.eclipse.jgit.lib.CommitBuilder();
        builder.setTreeId(treeId);
        if (parent != null) builder.setParentId(parent);
        PersonIdent author = new PersonIdent("Resume Workspace", "noreply@localhost");
        builder.setAuthor(author);
        builder.setCommitter(author);
        builder.setMessage("[request:" + idempotencyKey + "] " + message);
        return inserter.insert(builder);
    }

    @Override
    public List<Version> history(UUID projectId, String branch) {
        validateBranch(branch);
        try (Repository repository = openRepository(projectId); RevWalk walk = new RevWalk(repository)) {
            ObjectId head = repository.resolve(branchRef(branch));
            if (head == null) return List.of();
            List<Version> versions = new ArrayList<>();
            walk.markStart(walk.parseCommit(head));
            for (RevCommit commit : walk) versions.add(toVersion(repository, commit, branch));
            return List.copyOf(versions);
        } catch (IOException e) {
            throw new VersionStoreException("Could not read version history.", e);
        }
    }

    @Override
    public Version get(UUID projectId, String versionId) {
        try (Repository repository = openRepository(projectId); RevWalk walk = new RevWalk(repository)) {
            RevCommit commit = walk.parseCommit(ObjectId.fromString(versionId));
            return toVersion(repository, commit, "");
        } catch (IOException | IllegalArgumentException e) {
            throw new VersionStoreException("Version was not found.", e);
        }
    }

    @Override
    public String head(UUID projectId, String branch) {
        validateBranch(branch);
        try (Repository repository = openRepository(projectId)) {
            ObjectId head = repository.resolve(branchRef(branch));
            return head == null ? "" : head.name();
        } catch (IOException e) {
            throw new VersionStoreException("Could not read variant head.", e);
        }
    }

    @Override
    public String diff(UUID projectId, String olderVersionId, String newerVersionId) {
        try (Repository repository = openRepository(projectId);
             RevWalk walk = new RevWalk(repository);
             ByteArrayOutputStream output = new ByteArrayOutputStream();
             DiffFormatter formatter = new DiffFormatter(output)) {
            RevCommit older = walk.parseCommit(ObjectId.fromString(olderVersionId));
            RevCommit newer = walk.parseCommit(ObjectId.fromString(newerVersionId));
            formatter.setRepository(repository);
            formatter.format(older.getTree(), newer.getTree());
            formatter.flush();
            return output.toString(StandardCharsets.UTF_8);
        } catch (IOException | IllegalArgumentException e) {
            throw new VersionStoreException("Could not compare the selected versions.", e);
        }
    }

    @Override
    public Version restore(UUID projectId, String branch, String versionId, String idempotencyKey, String expectedHead) {
        Version selected = get(projectId, versionId);
        return save(projectId, new SaveVersionRequest(branch, idempotencyKey,
                "Restored an earlier version", selected.fileName(), selected.content(), expectedHead));
    }

    private Version toVersion(Repository repository, RevCommit commit, String branch) throws IOException {
        try (TreeWalk tree = new TreeWalk(repository)) {
            tree.addTree(commit.getTree());
            tree.setRecursive(true);
            if (!tree.next()) throw new VersionStoreException("Version does not contain a resume file.");
            String content;
            try (ObjectReader reader = repository.newObjectReader(); var stream = reader.open(tree.getObjectId(0)).openStream()) {
                content = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            }
            String message = commit.getFullMessage().replaceFirst("^\\[request:[^]]+] ", "");
            return new Version(commit.getId().name(), branch, message,
                    Instant.ofEpochMilli(commit.getCommitTime() * 1000L), tree.getPathString(), content);
        }
    }

    private Repository openRepository(UUID projectId) throws IOException {
        Path path = repoPath(projectId);
        if (!Files.isDirectory(path)) throw new VersionStoreException("Project was not found.");
        return new RepositoryBuilder().setGitDir(path.toFile()).setBare().build();
    }

    private Path repoPath(UUID id) {
        return repositoriesDirectory.resolve(id + ".git").normalize();
    }

    private static String branchRef(String branch) {
        validateBranch(branch);
        return Constants.R_HEADS + branch;
    }

    private static void validateBranch(String branch) {
        if (branch == null || !branch.matches("[a-zA-Z0-9][a-zA-Z0-9._/-]{0,63}")
                || branch.contains("..") || branch.endsWith("/") || branch.endsWith(".")) {
            throw new IllegalArgumentException("Variant name must use letters, numbers, dots, underscores, hyphens, or slashes.");
        }
    }

    private static void validateRequest(SaveVersionRequest request) {
        branchRef(request.branch());
        if (request.idempotencyKey() == null || !request.idempotencyKey().matches("[a-zA-Z0-9._:-]{1,100}"))
            throw new IllegalArgumentException("A valid idempotency key is required.");
        if (request.message() == null || request.message().isBlank() || request.message().length() > 200)
            throw new IllegalArgumentException("Version message must be between 1 and 200 characters.");
        if (request.fileName() == null || !request.fileName().equals("main.tex"))
            throw new IllegalArgumentException("Only main.tex is supported in this phase.");
        if (request.content() == null || request.content().getBytes(StandardCharsets.UTF_8).length > 512 * 1024)
            throw new IllegalArgumentException("Resume source must be 512 KiB or smaller.");
    }

    private <T> T withProjectLock(UUID id, java.util.concurrent.Callable<T> work) {
        ReentrantLock lock = projectLocks.computeIfAbsent(id, ignored -> new ReentrantLock());
        lock.lock();
        try {
            return work.call();
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new VersionStoreException("Version storage operation failed.", e);
        } finally {
            lock.unlock();
        }
    }
}
