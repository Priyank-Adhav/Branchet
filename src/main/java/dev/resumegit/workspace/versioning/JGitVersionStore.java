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
import org.eclipse.jgit.diff.RawText;
import org.eclipse.jgit.diff.RawTextComparator;
import org.eclipse.jgit.merge.MergeAlgorithm;
import org.eclipse.jgit.merge.MergeChunk;
import org.eclipse.jgit.merge.MergeResult;
import org.eclipse.jgit.revwalk.filter.RevFilter;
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
    private final int maxVersionsPerProject;
    private final int maxVariantsPerProject;
    private final ConcurrentHashMap<UUID, ReentrantLock> projectLocks = new ConcurrentHashMap<>();

    @Autowired
    public JGitVersionStore(@Value("${resume.versioning.repositories-directory:./data/repositories}") String path,
                            @Value("${resume.limits.max-versions-per-project:100}") int maxVersionsPerProject,
                            @Value("${resume.limits.max-variants-per-project:10}") int maxVariantsPerProject) {
        this(Path.of(path), maxVersionsPerProject, maxVariantsPerProject);
    }

    public JGitVersionStore(Path repositoriesDirectory) {
        this(repositoriesDirectory, 100, 10);
    }

    public JGitVersionStore(Path repositoriesDirectory, int maxVersionsPerProject, int maxVariantsPerProject) {
        this.repositoriesDirectory = repositoriesDirectory.toAbsolutePath().normalize();
        this.maxVersionsPerProject = maxVersionsPerProject;
        this.maxVariantsPerProject = maxVariantsPerProject;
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
                if (countProjectVersions(repository) >= maxVersionsPerProject) {
                    throw new IllegalArgumentException("This workspace reached its saved-version limit. Export your resume before creating another workspace.");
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
        return createCommit(inserter, treeId, parent, null, message, idempotencyKey);
    }

    private ObjectId createCommit(ObjectInserter inserter, ObjectId treeId, ObjectId parent, ObjectId secondParent,
                                  String message, String idempotencyKey) throws IOException {
        org.eclipse.jgit.lib.CommitBuilder builder = new org.eclipse.jgit.lib.CommitBuilder();
        builder.setTreeId(treeId);
        if (parent != null) {
            builder.setParentId(parent);
            if (secondParent != null) builder.setParentIds(parent, secondParent);
        }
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
            // Keep the timeline focused on versions made on this variant. The second parent
            // still preserves Git merge ancestry, but its commits remain in their own timeline.
            RevCommit commit = walk.parseCommit(head);
            while (commit != null) {
                versions.add(toVersion(repository, commit, branch));
                commit = commit.getParentCount() == 0 ? null : walk.parseCommit(commit.getParent(0).getId());
            }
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
    public List<String> branches(UUID projectId) {
        try (Repository repository = openRepository(projectId)) {
            return repository.getRefDatabase().getRefsByPrefix(Constants.R_HEADS).stream()
                    .map(ref -> Repository.shortenRefName(ref.getName())).sorted().toList();
        } catch (IOException e) {
            throw new VersionStoreException("Could not list variants.", e);
        }
    }

    @Override
    public void createBranch(UUID projectId, String name, String sourceBranch, String expectedSourceHead) {
        validateBranch(name);
        validateBranch(sourceBranch);
        if (name.equals(sourceBranch)) throw new IllegalArgumentException("Choose a different variant name.");
        withProjectLock(projectId, () -> {
            try (Repository repository = openRepository(projectId)) {
                String sourceRef = branchRef(sourceBranch);
                ObjectId sourceHead = repository.resolve(sourceRef);
                if (sourceHead == null) throw new VersionStoreException("The source variant has no saved version yet.");
                if (repository.getRefDatabase().getRefsByPrefix(Constants.R_HEADS).size() >= maxVariantsPerProject)
                    throw new IllegalArgumentException("This workspace reached its variant limit.");
                if (expectedSourceHead != null && !expectedSourceHead.equals(sourceHead.name()))
                    throw new VersionConflictException("The source variant changed. Refresh before creating a variant.");
                RefUpdate update = repository.updateRef(branchRef(name));
                update.setExpectedOldObjectId(ObjectId.zeroId());
                update.setNewObjectId(sourceHead);
                update.setRefLogMessage("create variant", false);
                RefUpdate.Result result = update.update();
                if (result != RefUpdate.Result.NEW)
                    throw new VersionConflictException("A variant with that name already exists.");
                return null;
            } catch (IOException e) {
                throw new VersionStoreException("Could not create variant.", e);
            }
        });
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

    @Override
    public ChangeApplyPreview previewApply(UUID projectId, String versionId, String sourceBranch, String targetBranch) {
        validateBranch(sourceBranch);
        validateBranch(targetBranch);
        return withProjectLock(projectId, () -> {
            try (Repository repository = openRepository(projectId); RevWalk walk = new RevWalk(repository)) {
                return buildApplyPreview(repository, walk, versionId, sourceBranch, targetBranch).preview();
            } catch (IOException | IllegalArgumentException e) {
                if (e instanceof IllegalArgumentException invalid) throw invalid;
                throw new VersionStoreException("Could not preview this change.", e);
            }
        });
    }

    @Override
    public Version applyChange(UUID projectId, String versionId, ApplyChangeRequest request) {
        validateApplyRequest(request);
        return withProjectLock(projectId, () -> {
            try (Repository repository = openRepository(projectId); RevWalk walk = new RevWalk(repository)) {
                String targetRef = branchRef(request.targetBranch());
                ObjectId targetHead = repository.resolve(targetRef);
                if (targetHead != null) {
                    RevCommit retry = findRequestCommit(walk, targetHead, request.idempotencyKey());
                    if (retry != null) return toVersion(repository, retry, request.targetBranch());
                }
                if (countProjectVersions(repository) >= maxVersionsPerProject) {
                    throw new IllegalArgumentException("This workspace reached its saved-version limit. Export your resume before creating another workspace.");
                }
                String currentHead = targetHead == null ? "" : targetHead.name();
                if (!request.expectedTargetHead().equals(currentHead)) {
                    throw new VersionConflictException("The target variant changed after preview. Review the change again.");
                }

                PreviewPlan plan = buildApplyPreview(repository, walk, versionId,
                        request.sourceBranch(), request.targetBranch());
                if (!plan.preview().canApply()) {
                    throw new VersionConflictException(plan.preview().explanation());
                }

                SaveVersionRequest validation = new SaveVersionRequest(request.targetBranch(),
                        request.idempotencyKey(), request.message(), "main.tex", plan.preview().afterContent(), currentHead);
                validateRequest(validation);

                ObjectId commitId;
                try (ObjectInserter inserter = repository.newObjectInserter()) {
                    ObjectId blobId = inserter.insert(Constants.OBJ_BLOB,
                            plan.preview().afterContent().getBytes(StandardCharsets.UTF_8));
                    TreeFormatter tree = new TreeFormatter();
                    tree.append("main.tex", org.eclipse.jgit.lib.FileMode.REGULAR_FILE, blobId);
                    ObjectId treeId = inserter.insert(tree);
                    commitId = createCommit(inserter, treeId, targetHead, request.message(), request.idempotencyKey());
                    inserter.flush();
                }

                RefUpdate update = repository.updateRef(targetRef);
                update.setExpectedOldObjectId(targetHead);
                update.setNewObjectId(commitId);
                update.setRefLogMessage("apply saved change", false);
                RefUpdate.Result result = update.update();
                if (result != RefUpdate.Result.FAST_FORWARD && result != RefUpdate.Result.FORCED) {
                    throw new VersionConflictException("The target variant changed while applying. Review the change again.");
                }
                return toVersion(repository, walk.parseCommit(commitId), request.targetBranch());
            } catch (IOException e) {
                throw new VersionStoreException("Could not apply this change.", e);
            }
        });
    }

    @Override
    public MergePreview previewMerge(UUID projectId, String sourceBranch, String targetBranch) {
        validateBranch(sourceBranch);
        validateBranch(targetBranch);
        if (sourceBranch.equals(targetBranch)) throw new IllegalArgumentException("Choose two different variants.");
        return withProjectLock(projectId, () -> {
            try (Repository repository = openRepository(projectId); RevWalk walk = new RevWalk(repository)) {
                return buildMergePreview(repository, walk, sourceBranch, targetBranch);
            } catch (IOException | IllegalArgumentException e) {
                if (e instanceof IllegalArgumentException invalid) throw invalid;
                throw new VersionStoreException("Could not preview this merge.", e);
            }
        });
    }

    @Override
    public Version mergeVariants(UUID projectId, MergeVariantsRequest request) {
        validateMergeRequest(request);
        return withProjectLock(projectId, () -> {
            try (Repository repository = openRepository(projectId); RevWalk walk = new RevWalk(repository)) {
                String targetRef = branchRef(request.targetBranch());
                ObjectId targetHead = repository.resolve(targetRef);
                if (targetHead != null) {
                    RevCommit retry = findRequestCommit(walk, targetHead, request.idempotencyKey());
                    if (retry != null) return toVersion(repository, retry, request.targetBranch());
                }
                ObjectId sourceHead = repository.resolve(branchRef(request.sourceBranch()));
                String currentTarget = targetHead == null ? "" : targetHead.name();
                String currentSource = sourceHead == null ? "" : sourceHead.name();
                if (!request.expectedTargetHead().equals(currentTarget)
                        || !request.expectedSourceHead().equals(currentSource)) {
                    throw new VersionConflictException("A variant changed after preview. Review the merge again.");
                }

                MergePreview preview = buildMergePreview(repository, walk, request.sourceBranch(), request.targetBranch());
                if (!preview.canMerge()) throw new VersionConflictException(preview.explanation());
                boolean hasConflicts = preview.segments().stream().anyMatch(MergeSegment::conflict);
                String content = hasConflicts ? request.resolvedContent() : cleanMergeContent(preview.segments());
                validateRequest(new SaveVersionRequest(request.targetBranch(), request.idempotencyKey(),
                        request.message(), "main.tex", content, currentTarget));

                ObjectId commitId;
                try (ObjectInserter inserter = repository.newObjectInserter()) {
                    ObjectId blobId = inserter.insert(Constants.OBJ_BLOB, content.getBytes(StandardCharsets.UTF_8));
                    TreeFormatter tree = new TreeFormatter();
                    tree.append("main.tex", org.eclipse.jgit.lib.FileMode.REGULAR_FILE, blobId);
                    ObjectId treeId = inserter.insert(tree);
                    commitId = createCommit(inserter, treeId, targetHead, sourceHead,
                            request.message(), request.idempotencyKey());
                    inserter.flush();
                }
                RefUpdate update = repository.updateRef(targetRef);
                update.setExpectedOldObjectId(targetHead);
                update.setNewObjectId(commitId);
                update.setRefLogMessage("merge variants", false);
                RefUpdate.Result result = update.update();
                if (result != RefUpdate.Result.FAST_FORWARD && result != RefUpdate.Result.FORCED) {
                    throw new VersionConflictException("A variant changed while merging. Review the merge again.");
                }
                return toVersion(repository, walk.parseCommit(commitId), request.targetBranch());
            } catch (IOException e) {
                throw new VersionStoreException("Could not merge these variants.", e);
            }
        });
    }

    private MergePreview buildMergePreview(Repository repository, RevWalk walk,
                                           String sourceBranch, String targetBranch) throws IOException {
        ObjectId sourceId = repository.resolve(branchRef(sourceBranch));
        ObjectId targetId = repository.resolve(branchRef(targetBranch));
        if (sourceId == null || targetId == null) {
            throw new VersionStoreException("Save a version in both variants before merging.");
        }
        RevCommit source = walk.parseCommit(sourceId);
        RevCommit target = walk.parseCommit(targetId);
        String targetContent = readMainTex(repository, target);
        if (sourceId.equals(targetId)) {
            return unavailableMerge(sourceBranch, targetBranch, sourceId, targetId, null,
                    visibleMessage(source), targetContent, "These variants are already at the same version.");
        }
        if (walk.isMergedInto(source, target)) {
            return unavailableMerge(sourceBranch, targetBranch, sourceId, targetId, null,
                    visibleMessage(source), targetContent, "All saved changes from this variant are already in the selected variant.");
        }

        RevCommit base;
        try (RevWalk baseWalk = new RevWalk(repository)) {
            baseWalk.setRevFilter(RevFilter.MERGE_BASE);
            baseWalk.markStart(baseWalk.parseCommit(sourceId));
            baseWalk.markStart(baseWalk.parseCommit(targetId));
            base = baseWalk.next();
        }
        if (base == null) {
            return unavailableMerge(sourceBranch, targetBranch, sourceId, targetId, null,
                    visibleMessage(source), targetContent, "These variants do not share a saved starting point.");
        }

        String baseContent = readMainTex(repository, base);
        String sourceContent = readMainTex(repository, source);
        MergeResult<RawText> result = mergeText(baseContent, targetContent, sourceContent);
        List<MergeSegment> segments = mergeSegments(result);
        if (segments.stream().anyMatch(MergeSegment::conflict)) {
            return new MergePreview(sourceBranch, targetBranch, sourceId.name(), targetId.name(), base.name(),
                    visibleMessage(source), targetContent, segments, true,
                    "Some lines were changed in both variants. Choose which text to keep in each section.");
        }
        String content = cleanMergeContent(segments);
        if (content.equals(targetContent)) {
            return unavailableMerge(sourceBranch, targetBranch, sourceId, targetId, base,
                    visibleMessage(source), targetContent, "There are no new text changes to add to the selected variant.");
        }
        if (content.getBytes(StandardCharsets.UTF_8).length > 512 * 1024) {
            return unavailableMerge(sourceBranch, targetBranch, sourceId, targetId, base,
                    visibleMessage(source), targetContent, "The combined resume would exceed the 512 KiB source limit.");
        }
        return new MergePreview(sourceBranch, targetBranch, sourceId.name(), targetId.name(), base.name(),
                visibleMessage(source), targetContent, segments, true, "The changes fit together. Review the result before saving.");
    }

    private static MergePreview unavailableMerge(String sourceBranch, String targetBranch, ObjectId sourceHead,
                                                  ObjectId targetHead, RevCommit base, String message,
                                                  String targetContent, String explanation) {
        return new MergePreview(sourceBranch, targetBranch, sourceHead.name(), targetHead.name(),
                base == null ? "" : base.getId().name(), message, targetContent, List.of(), false, explanation);
    }

    private static MergeResult<RawText> mergeText(String base, String target, String source) {
        return new MergeAlgorithm().merge(RawTextComparator.DEFAULT,
                new RawText(base.getBytes(StandardCharsets.UTF_8)),
                new RawText(target.getBytes(StandardCharsets.UTF_8)),
                new RawText(source.getBytes(StandardCharsets.UTF_8)));
    }

    private static List<MergeSegment> mergeSegments(MergeResult<RawText> result) {
        List<RawText> sequences = result.getSequences();
        List<MergeSegment> segments = new ArrayList<>();
        List<StringBuilder> conflictText = null;
        for (MergeChunk chunk : result) {
            if (chunk.getConflictState() == MergeChunk.ConflictState.NO_CONFLICT) {
                if (conflictText != null) {
                    segments.add(conflictSegment(conflictText));
                    conflictText = null;
                }
                segments.add(new MergeSegment(false,
                        sequences.get(chunk.getSequenceIndex()).getString(chunk.getBegin(), chunk.getEnd(), false),
                        null, null, null));
            } else {
                if (chunk.getConflictState() == MergeChunk.ConflictState.FIRST_CONFLICTING_RANGE
                        && conflictText != null) {
                    segments.add(conflictSegment(conflictText));
                    conflictText = null;
                }
                if (conflictText == null) conflictText = List.of(new StringBuilder(), new StringBuilder(), new StringBuilder());
                conflictText.get(chunk.getSequenceIndex()).append(
                        sequences.get(chunk.getSequenceIndex()).getString(chunk.getBegin(), chunk.getEnd(), false));
            }
        }
        if (conflictText != null) segments.add(conflictSegment(conflictText));
        return List.copyOf(segments);
    }

    private static MergeSegment conflictSegment(List<StringBuilder> text) {
        return new MergeSegment(true, "", text.get(0).toString(), text.get(1).toString(), text.get(2).toString());
    }

    private static String cleanMergeContent(List<MergeSegment> segments) {
        StringBuilder content = new StringBuilder();
        for (MergeSegment segment : segments) {
            if (segment.conflict()) throw new IllegalStateException("A conflicted merge needs a reviewed resolution.");
            content.append(segment.content());
        }
        return content.toString();
    }

    private static void validateMergeRequest(MergeVariantsRequest request) {
        if (request == null) throw new IllegalArgumentException("Merge details are required.");
        validateBranch(request.sourceBranch());
        validateBranch(request.targetBranch());
        if (request.sourceBranch().equals(request.targetBranch()))
            throw new IllegalArgumentException("Choose two different variants.");
        if (request.idempotencyKey() == null || !request.idempotencyKey().matches("[a-zA-Z0-9._:-]{1,100}"))
            throw new IllegalArgumentException("A valid idempotency key is required.");
        if (request.expectedSourceHead() == null || request.expectedTargetHead() == null)
            throw new IllegalArgumentException("Preview the merge again before saving.");
        if (request.message() == null || request.message().isBlank() || request.message().length() > 200)
            throw new IllegalArgumentException("Version message must be between 1 and 200 characters.");
        if (request.resolvedContent() == null)
            throw new IllegalArgumentException("Review the combined resume before saving.");
    }

    private PreviewPlan buildApplyPreview(Repository repository, RevWalk walk, String versionId,
                                          String sourceBranch, String targetBranch) throws IOException {
        if (sourceBranch.equals(targetBranch)) {
            throw new IllegalArgumentException("Choose a different target variant.");
        }
        RevCommit source = walk.parseCommit(ObjectId.fromString(versionId));
        ObjectId sourceHeadId = repository.resolve(branchRef(sourceBranch));
        if (sourceHeadId == null || !walk.isMergedInto(source, walk.parseCommit(sourceHeadId))) {
            throw new VersionStoreException("The selected version is not part of the source variant.");
        }
        ObjectId targetHeadId = repository.resolve(branchRef(targetBranch));
        if (targetHeadId == null) {
            return unavailablePreview(source, sourceBranch, targetBranch, "",
                    "Save a version in the target variant before applying a change.", "", null);
        }
        RevCommit targetHead = walk.parseCommit(targetHeadId);
        String before = readMainTex(repository, targetHead);
        if (source.getParentCount() == 0) {
            return unavailablePreview(source, sourceBranch, targetBranch, targetHeadId.name(),
                    "The first saved version has no earlier change to apply.", before, before);
        }
        if (walk.isMergedInto(source, targetHead)) {
            return unavailablePreview(source, sourceBranch, targetBranch, targetHeadId.name(),
                    "This change is already included in the target variant.", before, before);
        }

        RevCommit base = walk.parseCommit(source.getParent(0));
        String baseContent = readMainTex(repository, base);
        String sourceContent = readMainTex(repository, source);
        String sourceDiff = formatDiff(repository, base.getTree(), source.getTree());
        if (sourceContent.equals(baseContent)) {
            return unavailablePreview(source, sourceBranch, targetBranch, targetHeadId.name(),
                    "This version contains no text changes to apply.", before, before);
        }

        MergeResult<RawText> merge = new MergeAlgorithm().merge(RawTextComparator.DEFAULT,
                new RawText(baseContent.getBytes(StandardCharsets.UTF_8)),
                new RawText(before.getBytes(StandardCharsets.UTF_8)),
                new RawText(sourceContent.getBytes(StandardCharsets.UTF_8)));
        if (merge.containsConflicts()) {
            return new PreviewPlan(new ChangeApplyPreview(source.getId().name(), visibleMessage(source), sourceBranch,
                    targetBranch, targetHeadId.name(), sourceDiff, before, null, false,
                    "This change overlaps with edits in the target variant. No changes were made."));
        }
        String after = mergedContent(merge);
        if (after.getBytes(StandardCharsets.UTF_8).length > 512 * 1024) {
            return unavailablePreview(source, sourceBranch, targetBranch, targetHeadId.name(),
                    "The combined resume would exceed the 512 KiB source limit.", before, null);
        }
        return new PreviewPlan(new ChangeApplyPreview(source.getId().name(), visibleMessage(source), sourceBranch,
                targetBranch, targetHeadId.name(), sourceDiff, before, after, true, ""));
    }

    private static PreviewPlan unavailablePreview(RevCommit source, String sourceBranch, String targetBranch,
                                                  String targetHead, String explanation, String before, String after) {
        return new PreviewPlan(new ChangeApplyPreview(source.getId().name(), visibleMessage(source), sourceBranch,
                targetBranch, targetHead, "", before, after, false, explanation));
    }

    private static String mergedContent(MergeResult<RawText> merge) {
        StringBuilder result = new StringBuilder();
        List<RawText> sequences = merge.getSequences();
        for (MergeChunk chunk : merge) {
            if (chunk.getConflictState() != MergeChunk.ConflictState.NO_CONFLICT) {
                throw new IllegalStateException("Conflicting merge result cannot be applied.");
            }
            result.append(sequences.get(chunk.getSequenceIndex())
                    .getString(chunk.getBegin(), chunk.getEnd(), false));
        }
        return result.toString();
    }

    private static String readMainTex(Repository repository, RevCommit commit) throws IOException {
        try (TreeWalk tree = new TreeWalk(repository)) {
            tree.addTree(commit.getTree());
            tree.setRecursive(true);
            while (tree.next()) {
                if (tree.getPathString().equals("main.tex")) {
                    try (ObjectReader reader = repository.newObjectReader();
                         var input = reader.open(tree.getObjectId(0)).openStream()) {
                        return new String(input.readAllBytes(), StandardCharsets.UTF_8);
                    }
                }
            }
        }
        throw new VersionStoreException("Version does not contain main.tex.");
    }

    private static String formatDiff(Repository repository, org.eclipse.jgit.revwalk.RevTree oldTree,
                                    org.eclipse.jgit.revwalk.RevTree newTree) throws IOException {
        try (ByteArrayOutputStream output = new ByteArrayOutputStream(); DiffFormatter formatter = new DiffFormatter(output)) {
            formatter.setRepository(repository);
            formatter.format(oldTree, newTree);
            formatter.flush();
            return output.toString(StandardCharsets.UTF_8);
        }
    }

    private static RevCommit findRequestCommit(RevWalk walk, ObjectId head, String idempotencyKey) throws IOException {
        walk.reset();
        walk.markStart(walk.parseCommit(head));
        String marker = "[request:" + idempotencyKey + "]";
        for (RevCommit commit : walk) {
            if (commit.getFullMessage().startsWith(marker)) return commit;
        }
        return null;
    }

    private static int countProjectVersions(Repository repository) throws IOException {
        try (RevWalk walk = new RevWalk(repository)) {
            for (org.eclipse.jgit.lib.Ref ref : repository.getRefDatabase().getRefsByPrefix(Constants.R_HEADS)) {
                ObjectId head = ref.getObjectId();
                if (head != null) walk.markStart(walk.parseCommit(head));
            }
            int count = 0;
            for (RevCommit ignored : walk) count++;
            return count;
        }
    }

    private static String visibleMessage(RevCommit commit) {
        return commit.getFullMessage().replaceFirst("^\\[request:[^]]+] ", "");
    }

    private static void validateApplyRequest(ApplyChangeRequest request) {
        if (request == null) throw new IllegalArgumentException("Change details are required.");
        validateBranch(request.sourceBranch());
        validateBranch(request.targetBranch());
        if (request.idempotencyKey() == null || !request.idempotencyKey().matches("[a-zA-Z0-9._:-]{1,100}"))
            throw new IllegalArgumentException("A valid idempotency key is required.");
        if (request.expectedTargetHead() == null)
            throw new IllegalArgumentException("Refresh the target variant and preview the change again.");
        if (request.message() == null || request.message().isBlank() || request.message().length() > 200)
            throw new IllegalArgumentException("Version message must be between 1 and 200 characters.");
    }

    private record PreviewPlan(ChangeApplyPreview preview) { }

    private Version toVersion(Repository repository, RevCommit commit, String branch) throws IOException {
        try (TreeWalk tree = new TreeWalk(repository)) {
            tree.addTree(commit.getTree());
            tree.setRecursive(true);
            if (!tree.next()) throw new VersionStoreException("Version does not contain a resume file.");
            String content;
            try (ObjectReader reader = repository.newObjectReader(); var stream = reader.open(tree.getObjectId(0)).openStream()) {
                content = new String(stream.readAllBytes(), StandardCharsets.UTF_8);
            }
            return new Version(commit.getId().name(), branch, visibleMessage(commit),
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
