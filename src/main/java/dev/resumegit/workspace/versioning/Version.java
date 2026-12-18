package dev.resumegit.workspace.versioning;

import java.time.Instant;

public record Version(String id, String branch, String message, Instant createdAt, String fileName, String content) {
}
