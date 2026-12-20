package dev.resumegit.workspace.ai;

import java.time.Instant;
import java.util.UUID;

public record AiChatMessage(UUID id, String role, String content, String provider, String model, Instant createdAt) {
}
