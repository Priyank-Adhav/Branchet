package dev.resumegit.workspace.versioning;

public record SaveVersionRequest(
        String branch,
        String idempotencyKey,
        String message,
        String fileName,
        String content,
        String expectedHead) {

    public SaveVersionRequest(String branch, String idempotencyKey, String message, String fileName, String content) {
        this(branch, idempotencyKey, message, fileName, content, null);
    }
}
