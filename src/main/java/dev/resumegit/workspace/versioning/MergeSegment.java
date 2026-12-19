package dev.resumegit.workspace.versioning;

/** A clean part of a merge, or one set of competing lines to review. */
public record MergeSegment(
        boolean conflict,
        String content,
        String baseContent,
        String targetContent,
        String sourceContent) {
}
