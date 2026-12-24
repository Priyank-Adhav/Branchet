package dev.resumegit.workspace.sharing;

import java.time.Instant;
import java.util.UUID;

public record ShareLink(UUID id, String versionId, Instant createdAt, Instant expiresAt, long viewCount, String token) { }
