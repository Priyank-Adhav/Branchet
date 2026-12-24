package dev.resumegit.workspace.versioning;

import dev.resumegit.workspace.security.AppUser;
import dev.resumegit.workspace.security.AppUserService;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class ProjectPreferenceStoreTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final ProjectService projects = mock(ProjectService.class);
    private final GitVersionStore versions = mock(GitVersionStore.class);
    private final AppUserService users = mock(AppUserService.class);
    private final ProjectPreferenceStore preferences = new ProjectPreferenceStore(jdbc, projects, versions, users);
    private final UUID projectId = UUID.randomUUID();
    private final UUID ownerId = UUID.randomUUID();

    @Test
    void remembersVariantOnlyWhenItBelongsToTheProject() {
        when(projects.get(projectId, "google-subject"))
                .thenReturn(new Project(projectId, "Resume", "main", Instant.now()));
        when(versions.branches(projectId)).thenReturn(List.of("main", "backend"));
        when(users.requireGoogleUser("google-subject"))
                .thenReturn(new AppUser(ownerId, "google-subject", "user@example.com", "User"));

        assertEquals("backend", preferences.rememberVariant(projectId, "backend", "google-subject"));
        verify(jdbc).update(contains("ON CONFLICT (owner_id, project_id)"), eq(ownerId), eq(projectId), eq("backend"));
    }

    @Test
    void rejectsVariantThatDoesNotExist() {
        when(projects.get(projectId, "google-subject"))
                .thenReturn(new Project(projectId, "Resume", "main", Instant.now()));
        when(versions.branches(projectId)).thenReturn(List.of("main"));

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> preferences.rememberVariant(projectId, "missing", "google-subject"));
        assertEquals(404, error.getStatusCode().value());
        verifyNoInteractions(users, jdbc);
    }
}
