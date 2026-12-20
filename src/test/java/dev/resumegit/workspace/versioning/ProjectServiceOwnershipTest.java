package dev.resumegit.workspace.versioning;

import dev.resumegit.workspace.security.AppUser;
import dev.resumegit.workspace.security.AppUserService;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.never;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ProjectServiceOwnershipTest {

    @Test
    void creatingWorkspaceAtAccountLimitIsRejectedBeforeRepositoryCreation() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        GitVersionStore versions = mock(GitVersionStore.class);
        AppUserService users = mock(AppUserService.class);
        UUID ownerId = UUID.randomUUID();
        when(users.requireGoogleUser("google-subject-a")).thenReturn(
                new AppUser(ownerId, "google-subject-a", "a@example.test", "User A"));
        when(jdbc.queryForObject("SELECT id FROM app_users WHERE id = ? FOR UPDATE", UUID.class, ownerId)).thenReturn(ownerId);
        when(jdbc.queryForObject("SELECT count(*) FROM projects WHERE owner_id = ?", Integer.class, ownerId)).thenReturn(10);
        ProjectService service = new ProjectService(jdbc, versions, users, 10);

        assertThrows(IllegalArgumentException.class, () -> service.create("Too many", "google-subject-a"));
        verify(versions, never()).initialize(any(), any());
    }

    @Test
    void projectLookupIsAlwaysScopedToTheSignedInGoogleUser() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        GitVersionStore versions = mock(GitVersionStore.class);
        AppUserService users = mock(AppUserService.class);
        UUID projectId = UUID.randomUUID();
        UUID ownerId = UUID.randomUUID();
        when(users.requireGoogleUser("google-subject-b")).thenReturn(
                new AppUser(ownerId, "google-subject-b", "b@example.test", "User B"));
        when(jdbc.query(any(String.class), any(RowMapper.class), eq(projectId), eq(ownerId)))
                .thenReturn(List.of());
        ProjectService service = new ProjectService(jdbc, versions, users);

        assertThrows(VersionStoreException.class, () -> service.get(projectId, "google-subject-b"));

        verify(jdbc).query(eq("SELECT id, name, default_branch, created_at FROM projects WHERE id = ? AND owner_id = ?"),
                any(RowMapper.class), eq(projectId), eq(ownerId));
    }
}
