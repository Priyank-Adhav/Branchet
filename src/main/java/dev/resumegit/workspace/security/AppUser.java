package dev.resumegit.workspace.security;

import java.util.UUID;

public record AppUser(UUID id, String googleSubject, String email, String displayName) {
}
