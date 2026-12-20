package dev.resumegit.workspace.ai;

import java.time.Instant;

public record AiUserInstructions(String customInstructions, Instant updatedAt) {
}
