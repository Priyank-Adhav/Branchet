package dev.resumegit.workspace.versioning;

public record ApplyChangeRequest(
        String sourceBranch,
        String targetBranch,
        String idempotencyKey,
        String expectedTargetHead,
        String message) {
}
