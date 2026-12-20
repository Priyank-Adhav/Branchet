package dev.resumegit.workspace.versioning;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Transactional;
import dev.resumegit.workspace.security.AppUserService;

import java.util.List;
import java.util.UUID;

@Service
public class ProjectService {

    private final JdbcTemplate jdbc;
    private final GitVersionStore versionStore;
    private final AppUserService users;
    private final int maxProjectsPerUser;

    public ProjectService(JdbcTemplate jdbc, GitVersionStore versionStore, AppUserService users) {
        this(jdbc, versionStore, users, 10);
    }

    @Autowired
    public ProjectService(JdbcTemplate jdbc, GitVersionStore versionStore, AppUserService users,
                          @Value("${resume.limits.max-projects-per-user:10}") int maxProjectsPerUser) {
        this.jdbc = jdbc;
        this.versionStore = versionStore;
        this.users = users;
        this.maxProjectsPerUser = maxProjectsPerUser;
    }

    @Transactional
    public Project create(String name, String googleSubject) {
        if (name == null || name.isBlank() || name.length() > 100) {
            throw new IllegalArgumentException("Project name must be between 1 and 100 characters.");
        }
        UUID id = UUID.randomUUID();
        UUID ownerId = users.requireGoogleUser(googleSubject).id();
        // Serialize project creation for this account so concurrent requests cannot exceed the cap.
        jdbc.queryForObject("SELECT id FROM app_users WHERE id = ? FOR UPDATE", UUID.class, ownerId);
        Integer projectCount = jdbc.queryForObject("SELECT count(*) FROM projects WHERE owner_id = ?", Integer.class, ownerId);
        if (projectCount != null && projectCount >= maxProjectsPerUser) {
            throw new IllegalArgumentException("You have reached the limit of " + maxProjectsPerUser + " workspaces.");
        }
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
