package dev.resumegit.workspace.sharing;

import dev.resumegit.workspace.security.AppUserService;
import dev.resumegit.workspace.versioning.GitVersionStore;
import dev.resumegit.workspace.versioning.ProjectService;
import dev.resumegit.workspace.versioning.Version;
import dev.resumegit.workspace.compile.CompileJobOwnerStore;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

@Service
public class ShareLinkService {
    private final JdbcTemplate jdbc;
    private final ProjectService projects;
    private final GitVersionStore versions;
    private final AppUserService users;
    private final CompileJobOwnerStore compileOwners;
    private final ShareTokenCipher tokenCipher;
    private final SecureRandom random = new SecureRandom();

    public ShareLinkService(JdbcTemplate jdbc, ProjectService projects, GitVersionStore versions, AppUserService users,
                            CompileJobOwnerStore compileOwners, ShareTokenCipher tokenCipher) {
        this.jdbc = jdbc; this.projects = projects; this.versions = versions; this.users = users;
        this.compileOwners = compileOwners; this.tokenCipher = tokenCipher;
    }

    public ShareLinkCreated create(UUID projectId, String versionId, UUID compileId, int expiresInDays, String subject) {
        projects.get(projectId, subject);
        if (expiresInDays < 1 || expiresInDays > 30) throw new IllegalArgumentException("Choose an expiry between 1 and 30 days.");
        Version version = versions.get(projectId, versionId);
        UUID ownerId = users.requireGoogleUser(subject).id();
        compileOwners.requireOwner(compileId, ownerId);
        byte[] entropy = new byte[32]; random.nextBytes(entropy);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(entropy);
        UUID id = UUID.randomUUID();
        Instant expires = Instant.now().plus(expiresInDays, ChronoUnit.DAYS);
        jdbc.update("INSERT INTO resume_share_links (id, project_id, version_id, compile_id, owner_id, token_hash, token_ciphertext, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                id, projectId, version.id(), compileId, ownerId, hash(token), tokenCipher.encrypt(token), java.sql.Timestamp.from(expires));
        return new ShareLinkCreated(id, token, version.id(), expires);
    }

    public List<ShareLink> list(UUID projectId, String subject) {
        projects.get(projectId, subject);
        UUID ownerId = users.requireGoogleUser(subject).id();
        return jdbc.query("SELECT id, version_id, created_at, expires_at, view_count, token_ciphertext FROM resume_share_links WHERE project_id = ? AND owner_id = ? AND compile_id IS NOT NULL AND revoked_at IS NULL AND expires_at > now() ORDER BY created_at DESC",
                (rs, row) -> new ShareLink(rs.getObject("id", UUID.class), rs.getString("version_id"),
                        rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("expires_at").toInstant(),
                        rs.getLong("view_count"), recoverToken(rs.getBytes("token_ciphertext"))), projectId, ownerId);
    }

    public String refreshToken(UUID projectId, UUID shareId, String subject) {
        projects.get(projectId, subject);
        UUID ownerId = users.requireGoogleUser(subject).id();
        byte[] entropy = new byte[32]; random.nextBytes(entropy);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(entropy);
        int updated = jdbc.update("UPDATE resume_share_links SET token_hash = ?, token_ciphertext = ? WHERE id = ? AND project_id = ? AND owner_id = ? AND revoked_at IS NULL AND expires_at > now()",
                hash(token), tokenCipher.encrypt(token), shareId, projectId, ownerId);
        if (updated == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Active share link not found.");
        return token;
    }

    public void revoke(UUID projectId, UUID shareId, String subject) {
        projects.get(projectId, subject);
        UUID ownerId = users.requireGoogleUser(subject).id();
        int changed = jdbc.update("UPDATE resume_share_links SET revoked_at = now() WHERE id = ? AND project_id = ? AND owner_id = ? AND revoked_at IS NULL",
                shareId, projectId, ownerId);
        if (changed == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Share link not found.");
    }

    public UUID open(String token) {
        if (token == null || !token.matches("[A-Za-z0-9_-]{40,50}")) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Share link not found.");
        List<UUID> rows = jdbc.query("UPDATE resume_share_links SET view_count = view_count + 1 WHERE token_hash = ? AND compile_id IS NOT NULL AND revoked_at IS NULL AND expires_at > now() RETURNING compile_id",
                (rs, row) -> rs.getObject("compile_id", UUID.class), hash(token));
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Share link not found.");
        return rows.getFirst();
    }

    private static String hash(String token) {
        try { return java.util.HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); }
        catch (Exception impossible) { throw new IllegalStateException("SHA-256 is unavailable.", impossible); }
    }

    private String recoverToken(byte[] ciphertext) {
        try {
            return tokenCipher.decrypt(ciphertext);
        } catch (IllegalStateException unavailable) {
            // Keep the active link manageable: the owner can replace and copy it if its old key is unavailable.
            return null;
        }
    }
}
