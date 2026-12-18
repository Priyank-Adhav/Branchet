package dev.resumegit.workspace.versioning;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class ProjectService {

    // Temporary local owner until Google OAuth supplies an authenticated user ID.
    private static final UUID LOCAL_OWNER_ID = UUID.fromString("00000000-0000-0000-0000-000000000001");
    private final JdbcTemplate jdbc;
    private final GitVersionStore versionStore;

    public ProjectService(JdbcTemplate jdbc, GitVersionStore versionStore) {
        this.jdbc = jdbc;
        this.versionStore = versionStore;
    }

    public Project create(String name) {
        if (name == null || name.isBlank() || name.length() > 100) {
            throw new IllegalArgumentException("Project name must be between 1 and 100 characters.");
        }
        UUID id = UUID.randomUUID();
        try {
            versionStore.initialize(id, "main");
            return jdbc.queryForObject("""
                    INSERT INTO projects (id, owner_id, name, default_branch)
                    VALUES (?, ?, ?, 'main')
                    RETURNING id, name, default_branch, created_at
                    """, (rs, row) -> new Project(rs.getObject("id", UUID.class), rs.getString("name"),
                    rs.getString("default_branch"), rs.getTimestamp("created_at").toInstant()),
                    id, LOCAL_OWNER_ID, name.trim());
        } catch (RuntimeException e) {
            throw e;
        }
    }

    public List<Project> list() {
        return jdbc.query("SELECT id, name, default_branch, created_at FROM projects WHERE owner_id = ? ORDER BY created_at DESC",
                (rs, row) -> new Project(rs.getObject("id", UUID.class), rs.getString("name"),
                        rs.getString("default_branch"), rs.getTimestamp("created_at").toInstant()), LOCAL_OWNER_ID);
    }

    public Project get(UUID id) {
        return jdbc.query("SELECT id, name, default_branch, created_at FROM projects WHERE id = ? AND owner_id = ?",
                (rs, row) -> new Project(rs.getObject("id", UUID.class), rs.getString("name"),
                        rs.getString("default_branch"), rs.getTimestamp("created_at").toInstant()), id, LOCAL_OWNER_ID)
                .stream().findFirst().orElseThrow(() -> new VersionStoreException("Project was not found."));
    }
}
