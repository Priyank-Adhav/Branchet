package dev.resumegit.workspace.career;

import java.time.Instant;
import java.util.UUID;

public record CareerLibraryEntry(UUID id, String category, String title, String content,
                                 Instant createdAt, Instant updatedAt) {
}
