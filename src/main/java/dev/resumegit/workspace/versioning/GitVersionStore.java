package dev.resumegit.workspace.versioning;

import java.util.List;
import java.util.UUID;

/** Persistence boundary for project files and their version history. */
public interface GitVersionStore {
    void initialize(UUID projectId, String initialBranch) throws VersionStoreException;

    Version save(UUID projectId, SaveVersionRequest request) throws VersionStoreException;

    List<Version> history(UUID projectId, String branch) throws VersionStoreException;

    Version get(UUID projectId, String versionId) throws VersionStoreException;

    String head(UUID projectId, String branch) throws VersionStoreException;

    String diff(UUID projectId, String olderVersionId, String newerVersionId) throws VersionStoreException;

    Version restore(UUID projectId, String branch, String versionId, String idempotencyKey, String expectedHead)
            throws VersionStoreException;
}
