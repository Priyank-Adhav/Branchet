package dev.resumegit.workspace.versioning;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class GitVersionStoreTest {

    @TempDir
    Path repositoriesDirectory;

    @Test
    void retryingSameRequestDoesNotCreateAnotherVersion() throws Exception {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");

        SaveVersionRequest request = new SaveVersionRequest(
                "main", "first-save", "first version", "main.tex", "\\documentclass{article}");
        Version first = store.save(projectId, request);
        Version retry = store.save(projectId, request);

        assertEquals(first.id(), retry.id());
        assertEquals(1, store.history(projectId, "main").size());
    }

    @Test
    void retryAfterSuccessfulUpdateReturnsExistingVersionBeforeStaleHeadCheck() throws Exception {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version first = store.save(projectId, new SaveVersionRequest(
                "main", "retry-after-advance-a", "first", "main.tex", "first", ""));
        SaveVersionRequest secondRequest = new SaveVersionRequest(
                "main", "retry-after-advance-b", "second", "main.tex", "second", first.id());

        Version second = store.save(projectId, secondRequest);
        Version retried = store.save(projectId, secondRequest);

        assertEquals(second.id(), retried.id());
        assertEquals(2, store.history(projectId, "main").size());
    }

    @Test
    void sequentialSaveCanAdvanceAnExistingBranchHead() throws Exception {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version first = store.save(projectId, new SaveVersionRequest(
                "main", "sequential-a", "first", "main.tex", "first", ""));

        Version second = store.save(projectId, new SaveVersionRequest(
                "main", "sequential-b", "second", "main.tex", "second", first.id()));

        assertEquals(2, store.history(projectId, "main").size());
        assertEquals(second.id(), store.head(projectId, "main"));
    }

    @Test
    void staleConcurrentSaveFailsAndDoesNotLoseTheWinningUpdate() throws Exception {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        String expectedHead = store.head(projectId, "main");
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            Future<Version> first = executor.submit(() -> saveAfterBarrier(
                    store, projectId, "request-a", expectedHead, ready, start));
            Future<Version> second = executor.submit(() -> saveAfterBarrier(
                    store, projectId, "request-b", expectedHead, ready, start));

            ready.await();
            start.countDown();
            int succeeded = 0;
            int conflicted = 0;
            for (Future<Version> result : new Future[]{first, second}) {
                try {
                    result.get();
                    succeeded++;
                } catch (java.util.concurrent.ExecutionException exception) {
                    if (exception.getCause() instanceof VersionConflictException) {
                        conflicted++;
                    } else {
                        throw exception;
                    }
                }
            }
            assertEquals(1, succeeded);
            assertEquals(1, conflicted);
            assertEquals(1, store.history(projectId, "main").size());
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void changePreviewShowsTheCombinedTargetAndApplyCreatesOneNewVersion() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version base = store.save(projectId, new SaveVersionRequest(
                "main", "apply-base", "Starting point", "main.tex",
                "HEADER=Priyank\nSUMMARY=base\nEXPERIENCE=base\nPROJECT=base\nEDUCATION=base\n"));
        store.createBranch(projectId, "backend", "main", base.id());
        Version source = store.save(projectId, new SaveVersionRequest(
                "main", "apply-source", "Improved summary", "main.tex",
                "HEADER=Priyank\nSUMMARY=better\nEXPERIENCE=base\nPROJECT=base\nEDUCATION=base\n", base.id()));
        Version target = store.save(projectId, new SaveVersionRequest(
                "backend", "apply-target", "Updated project", "main.tex",
                "HEADER=Priyank\nSUMMARY=base\nEXPERIENCE=base\nPROJECT=base\nEDUCATION=VIIT\n", base.id()));

        ChangeApplyPreview preview = store.previewApply(projectId, source.id(), "main", "backend");

        assertEquals(true, preview.canApply(), preview.explanation());
        assertEquals(target.id(), preview.targetHead());
        assertEquals("HEADER=Priyank\nSUMMARY=base\nEXPERIENCE=base\nPROJECT=base\nEDUCATION=VIIT\n", preview.beforeContent());
        assertEquals("HEADER=Priyank\nSUMMARY=better\nEXPERIENCE=base\nPROJECT=base\nEDUCATION=VIIT\n", preview.afterContent());
        assertEquals("Improved summary", preview.sourceMessage());

        ApplyChangeRequest request = new ApplyChangeRequest(
                "main", "backend", "apply-summary-to-backend", target.id(), "Applied: Improved summary");
        Version applied = store.applyChange(projectId, source.id(), request);
        Version retried = store.applyChange(projectId, source.id(), request);

        assertEquals(applied.id(), retried.id());
        assertEquals("HEADER=Priyank\nSUMMARY=better\nEXPERIENCE=base\nPROJECT=base\nEDUCATION=VIIT\n", applied.content());
        assertEquals(applied.id(), store.head(projectId, "backend"));
        assertEquals(source.id(), store.head(projectId, "main"));
        assertEquals(3, store.history(projectId, "backend").size());
    }

    @Test
    void overlappingChangeIsExplainedAndDoesNotMoveTheTargetHead() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version base = store.save(projectId, new SaveVersionRequest(
                "main", "conflict-base", "Starting point", "main.tex", "SUMMARY=base\n"));
        store.createBranch(projectId, "ai", "main", base.id());
        Version source = store.save(projectId, new SaveVersionRequest(
                "main", "conflict-source", "Source wording", "main.tex", "SUMMARY=source\n", base.id()));
        Version target = store.save(projectId, new SaveVersionRequest(
                "ai", "conflict-target", "Target wording", "main.tex", "SUMMARY=target\n", base.id()));

        ChangeApplyPreview preview = store.previewApply(projectId, source.id(), "main", "ai");

        assertEquals(false, preview.canApply());
        assertEquals(null, preview.afterContent());
        assertEquals(target.id(), store.head(projectId, "ai"));
        VersionConflictException error = assertThrows(VersionConflictException.class, () -> store.applyChange(
                projectId, source.id(), new ApplyChangeRequest(
                        "main", "ai", "apply-overlap", target.id(), "Applied: Source wording")));
        assertEquals("This change overlaps with edits in the target variant. No changes were made.", error.getMessage());
        assertEquals(target.id(), store.head(projectId, "ai"));
    }

    @Test
    void applyingWithAnOutdatedPreviewHeadFailsWithoutChangingTheTarget() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version base = store.save(projectId, new SaveVersionRequest(
                "main", "stale-apply-base", "Starting point", "main.tex", "A\nB\n"));
        store.createBranch(projectId, "backend", "main", base.id());
        Version source = store.save(projectId, new SaveVersionRequest(
                "main", "stale-apply-source", "Changed first line", "main.tex", "A changed\nB\n", base.id()));
        Version target = store.save(projectId, new SaveVersionRequest(
                "backend", "stale-apply-target", "Changed second line", "main.tex", "A\nB changed\n", base.id()));

        assertThrows(VersionConflictException.class, () -> store.applyChange(projectId, source.id(),
                new ApplyChangeRequest("main", "backend", "stale-apply-request", base.id(), "Applied change")));
        assertEquals(target.id(), store.head(projectId, "backend"));
    }

    @Test
    void cleanMergeShowsCombinedTextAndCreatesAnIdempotentMergeVersion() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version base = store.save(projectId, new SaveVersionRequest(
                "main", "merge-clean-base", "Starting point", "main.tex",
                "SUMMARY=base\nEXPERIENCE=base\nPROJECT=base\nEDUCATION=base\n"));
        store.createBranch(projectId, "backend", "main", base.id());
        Version source = store.save(projectId, new SaveVersionRequest(
                "main", "merge-clean-source", "Improve summary", "main.tex",
                "SUMMARY=better\nEXPERIENCE=base\nPROJECT=base\nEDUCATION=base\n", base.id()));
        Version target = store.save(projectId, new SaveVersionRequest(
                "backend", "merge-clean-target", "Update project", "main.tex",
                "SUMMARY=base\nEXPERIENCE=base\nPROJECT=service\nEDUCATION=base\n", base.id()));

        MergePreview preview = store.previewMerge(projectId, "main", "backend");

        assertEquals(true, preview.canMerge(), preview.explanation());
        assertEquals(source.id(), preview.sourceHead());
        assertEquals(target.id(), preview.targetHead());
        assertEquals("SUMMARY=better\nEXPERIENCE=base\nPROJECT=service\nEDUCATION=base\n",
                preview.segments().stream().map(MergeSegment::content).reduce("", String::concat));
        MergeVariantsRequest request = new MergeVariantsRequest("main", "backend", "merge-clean-request",
                source.id(), target.id(), "Merged backend changes", "client text is ignored for a clean merge");

        Version merged = store.mergeVariants(projectId, request);
        Version retried = store.mergeVariants(projectId, request);

        assertEquals(merged.id(), retried.id());
        assertEquals("SUMMARY=better\nEXPERIENCE=base\nPROJECT=service\nEDUCATION=base\n", merged.content());
        assertEquals(merged.id(), store.head(projectId, "backend"));
        assertEquals(source.id(), store.head(projectId, "main"));
        assertEquals(false, store.history(projectId, "backend").stream().anyMatch(v -> v.id().equals(source.id())));
        assertEquals(true, store.history(projectId, "main").stream().anyMatch(v -> v.id().equals(source.id())));
        assertEquals(3, store.history(projectId, "backend").size());
        assertEquals(false, store.previewMerge(projectId, "main", "backend").canMerge());
    }

    @Test
    void conflictPreviewExposesBothChoicesAndReviewedResolutionIsSaved() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version base = store.save(projectId, new SaveVersionRequest(
                "main", "merge-conflict-base", "Starting point", "main.tex", "SUMMARY=base\nPROJECT=base\n"));
        store.createBranch(projectId, "backend", "main", base.id());
        Version source = store.save(projectId, new SaveVersionRequest(
                "main", "merge-conflict-source", "Source summary", "main.tex", "SUMMARY=source\nPROJECT=base\n", base.id()));
        Version target = store.save(projectId, new SaveVersionRequest(
                "backend", "merge-conflict-target", "Target summary", "main.tex", "SUMMARY=target\nPROJECT=service\n", base.id()));

        MergePreview preview = store.previewMerge(projectId, "main", "backend");

        assertEquals(true, preview.canMerge(), preview.explanation());
        MergeSegment conflict = preview.segments().stream().filter(MergeSegment::conflict).findFirst().orElseThrow();
        assertEquals("SUMMARY=base\nPROJECT=base\n", conflict.baseContent());
        assertEquals("SUMMARY=target\nPROJECT=service\n", conflict.targetContent());
        assertEquals("SUMMARY=source\nPROJECT=base\n", conflict.sourceContent());
        Version merged = store.mergeVariants(projectId, new MergeVariantsRequest(
                "main", "backend", "merge-conflict-request", source.id(), target.id(),
                "Resolved summary wording", "SUMMARY=target\nPROJECT=service\n"));

        assertEquals("SUMMARY=target\nPROJECT=service\n", merged.content());
        assertEquals(merged.id(), store.head(projectId, "backend"));
    }

    @Test
    void mergeRejectsStaleSourceOrTargetHeadsWithoutMovingEitherVariant() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version base = store.save(projectId, new SaveVersionRequest(
                "main", "merge-stale-base", "Starting point", "main.tex", "A\nB\n"));
        store.createBranch(projectId, "backend", "main", base.id());
        Version source = store.save(projectId, new SaveVersionRequest(
                "main", "merge-stale-source", "Source change", "main.tex", "A source\nB\n", base.id()));
        Version target = store.save(projectId, new SaveVersionRequest(
                "backend", "merge-stale-target", "Target change", "main.tex", "A\nB target\n", base.id()));
        store.save(projectId, new SaveVersionRequest(
                "main", "merge-stale-source-advance", "New source edit", "main.tex", "A source\nB\nC\n", source.id()));

        assertThrows(VersionConflictException.class, () -> store.mergeVariants(projectId, new MergeVariantsRequest(
                "main", "backend", "merge-stale-request", source.id(), target.id(), "Merge variants", "A source\nB target\n")));
        assertEquals(target.id(), store.head(projectId, "backend"));

        String currentSource = store.head(projectId, "main");
        MergePreview preview = store.previewMerge(projectId, "main", "backend");
        Version advancedTarget = store.save(projectId, new SaveVersionRequest(
                "backend", "merge-stale-target-advance", "New target edit", "main.tex",
                "A\nB target\nC\n", target.id()));
        assertThrows(VersionConflictException.class, () -> store.mergeVariants(projectId, new MergeVariantsRequest(
                "main", "backend", "merge-stale-target-request", currentSource, preview.targetHead(),
                "Merge variants", "A source\nB target\nC\n")));
        assertEquals(advancedTarget.id(), store.head(projectId, "backend"));
    }

    @Test
    void branchNameRejectsGitMetacharacters() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        assertThrows(IllegalArgumentException.class, () -> store.initialize(UUID.randomUUID(), "../outside"));
    }

    @Test
    void savedVersionQuotaIncludesHistoryAcrossVariantsButAllowsIdempotentRetry() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory, 1, 2);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        SaveVersionRequest request = new SaveVersionRequest("main", "quota-save", "First", "main.tex", "resume", "");
        Version saved = store.save(projectId, request);

        assertEquals(saved.id(), store.save(projectId, request).id());
        assertThrows(IllegalArgumentException.class, () -> store.save(projectId,
                new SaveVersionRequest("main", "quota-second", "Second", "main.tex", "new resume", saved.id())));
    }

    @Test
    void variantQuotaRejectsNewVariantAtConfiguredLimit() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory, 10, 1);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version first = store.save(projectId, new SaveVersionRequest("main", "variant-quota-base", "First",
                "main.tex", "resume", ""));

        assertThrows(IllegalArgumentException.class, () -> store.createBranch(projectId, "backend", "main", first.id()));
        assertEquals(List.of("main"), store.branches(projectId));
    }

    @Test
    void variantStartsAtSourceHeadAndThenAdvancesIndependently() throws Exception {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        UUID projectId = UUID.randomUUID();
        store.initialize(projectId, "main");
        Version base = store.save(projectId, new SaveVersionRequest("main", "variant-base", "base",
                "main.tex", "base", ""));

        store.createBranch(projectId, "backend", "main", base.id());
        assertEquals(List.of("backend", "main"), store.branches(projectId));
        assertEquals(base.id(), store.head(projectId, "backend"));

        store.save(projectId, new SaveVersionRequest("backend", "backend-save", "backend edit",
                "main.tex", "backend only", base.id()));
        assertEquals(base.id(), store.head(projectId, "main"));
        assertEquals(2, store.history(projectId, "backend").size());
    }

    private static Version saveAfterBarrier(
            GitVersionStore store,
            UUID projectId,
            String key,
            String expectedHead,
            CountDownLatch ready,
            CountDownLatch start) throws Exception {
        ready.countDown();
        start.await();
        return store.save(projectId, new SaveVersionRequest(
                "main", key, "parallel save", "main.tex", "content " + key, expectedHead));
    }
}
