package dev.resumegit.workspace.ai;

import java.time.Instant;
import java.util.UUID;

public record AiConversation(UUID id, String title, Instant createdAt, Instant updatedAt) {
}
