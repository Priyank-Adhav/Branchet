package dev.resumegit.workspace.compile;

import java.time.Instant;
import java.util.UUID;

public record CompileStatus(UUID id, CompileState state, String message, Instant updatedAt) {
}
