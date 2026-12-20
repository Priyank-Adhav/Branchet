package dev.resumegit.workspace.ai;

import java.time.Instant;
import java.util.UUID;

public record AiPendingVariantAction(UUID id, UUID projectId, String sourceVariant, String sourceHead,
                                     String targetVariant, String versionMessage, String content, String diff,
                                     String status, Instant createdAt) {
}
