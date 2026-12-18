package dev.resumegit.workspace.versioning;

import java.time.Instant;
import java.util.UUID;

public record Project(UUID id, String name, String defaultBranch, Instant createdAt) {
}
