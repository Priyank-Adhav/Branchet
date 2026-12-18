package dev.resumegit.workspace.versioning;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;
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
    void branchNameRejectsGitMetacharacters() {
        GitVersionStore store = new JGitVersionStore(repositoriesDirectory);
        assertThrows(IllegalArgumentException.class, () -> store.initialize(UUID.randomUUID(), "../outside"));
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
