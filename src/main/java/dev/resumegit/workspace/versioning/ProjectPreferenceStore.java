package dev.resumegit.workspace.versioning;

import dev.resumegit.workspace.security.AppUserService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.Optional;
import java.util.UUID;

@Service
public class ProjectPreferenceStore {
    private final JdbcTemplate jdbc;
    private final ProjectService projects;
    private final GitVersionStore versions;
    private final AppUserService users;

    public ProjectPreferenceStore(JdbcTemplate jdbc, ProjectService projects, GitVersionStore versions,
                                  AppUserService users) {
        this.jdbc = jdbc;
        this.projects = projects;
        this.versions = versions;
        this.users = users;
    }

    public Optional<String> lastVariant(UUID projectId, String subject) {
        Project project = projects.get(projectId, subject);
        UUID ownerId = users.requireGoogleUser(subject).id();
        return jdbc.query("SELECT last_variant FROM user_project_preferences WHERE owner_id = ? AND project_id = ?",
                        (rs, row) -> rs.getString("last_variant"), ownerId, project.id())
                .stream().findFirst();
    }

    @Transactional
    public String rememberVariant(UUID projectId, String variant, String subject) {
        if (variant == null || variant.isBlank() || variant.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid variant.");
        }
        Project project = projects.get(projectId, subject);
        if (!versions.branches(projectId).contains(variant)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Variant not found.");
        }
        UUID ownerId = users.requireGoogleUser(subject).id();
        jdbc.update("""
                INSERT INTO user_project_preferences (owner_id, project_id, last_variant)
                VALUES (?, ?, ?)
                ON CONFLICT (owner_id, project_id) DO UPDATE
                SET last_variant = EXCLUDED.last_variant, updated_at = now()
                """, ownerId, project.id(), variant);
        return variant;
    }
}
