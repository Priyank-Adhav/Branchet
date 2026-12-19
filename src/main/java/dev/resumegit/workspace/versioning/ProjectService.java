package dev.resumegit.workspace.versioning;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import dev.resumegit.workspace.security.AppUserService;

import java.util.List;
import java.util.UUID;

@Service
public class ProjectService {

    private final JdbcTemplate jdbc;
    private final GitVersionStore versionStore;
    private final AppUserService users;

    public ProjectService(JdbcTemplate jdbc, GitVersionStore versionStore, AppUserService users) {
        this.jdbc = jdbc;
        this.versionStore = versionStore;
        this.users = users;
    }

    public Project create(String name, String googleSubject) {
        if (name == null || name.isBlank() || name.length() > 100) {
            throw new IllegalArgumentException("Project name must be between 1 and 100 characters.");
        }
        UUID id = UUID.randomUUID();
        UUID ownerId = users.requireGoogleUser(googleSubject).id();
        try {
            versionStore.initialize(id, "main");
            return jdbc.queryForObject("""
                    INSERT INTO projects (id, owner_id, name, default_branch)
                    VALUES (?, ?, ?, 'main')
                    RETURNING id, name, default_branch, created_at
                    """, (rs, row) -> new Project(rs.getObject("id", UUID.class), rs.getString("name"),
                    rs.getString("default_branch"), rs.getTimestamp("created_at").toInstant()),
                    id, ownerId, name.trim());
        } catch (RuntimeException e) {
            throw e;
        }
    }

    public List<Project> list(String googleSubject) {
        UUID ownerId = users.requireGoogleUser(googleSubject).id();
        return jdbc.query("SELECT id, name, default_branch, created_at FROM projects WHERE owner_id = ? ORDER BY created_at DESC",
                (rs, row) -> new Project(rs.getObject("id", UUID.class), rs.getString("name"),
                        rs.getString("default_branch"), rs.getTimestamp("created_at").toInstant()), ownerId);
    }

    public Project get(UUID id, String googleSubject) {
        UUID ownerId = users.requireGoogleUser(googleSubject).id();
        return jdbc.query("SELECT id, name, default_branch, created_at FROM projects WHERE id = ? AND owner_id = ?",
                (rs, row) -> new Project(rs.getObject("id", UUID.class), rs.getString("name"),
                        rs.getString("default_branch"), rs.getTimestamp("created_at").toInstant()), id, ownerId)
                .stream().findFirst().orElseThrow(() -> new VersionStoreException("Project was not found."));
    }
}
