package dev.resumegit.workspace.sharing;

import java.time.Instant;
import java.util.UUID;

public record ShareLinkCreated(UUID id, String token, String versionId, Instant expiresAt) { }
