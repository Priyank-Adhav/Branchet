package dev.resumegit.workspace.versioning;

public record ChangeApplyPreview(
        String sourceVersionId,
        String sourceMessage,
        String sourceBranch,
        String targetBranch,
        String targetHead,
        String sourceDiff,
        String beforeContent,
        String afterContent,
        boolean canApply,
        String explanation) {
}
