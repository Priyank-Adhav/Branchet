package dev.resumegit.workspace.versioning;

import java.util.List;

public record MergePreview(
        String sourceBranch,
        String targetBranch,
        String sourceHead,
        String targetHead,
        String baseVersionId,
        String sourceMessage,
        String targetContent,
        List<MergeSegment> segments,
        boolean canMerge,
        String explanation) {
}
