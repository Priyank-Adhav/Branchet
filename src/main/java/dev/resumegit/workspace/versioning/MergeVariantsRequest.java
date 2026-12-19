package dev.resumegit.workspace.versioning;

public record MergeVariantsRequest(
        String sourceBranch,
        String targetBranch,
        String idempotencyKey,
        String expectedSourceHead,
        String expectedTargetHead,
        String message,
        String resolvedContent) {
}
