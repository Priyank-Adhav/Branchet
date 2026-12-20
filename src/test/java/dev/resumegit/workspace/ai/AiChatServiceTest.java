package dev.resumegit.workspace.ai;

import dev.resumegit.workspace.career.CareerLibraryService;
import dev.resumegit.workspace.security.AppUser;
import dev.resumegit.workspace.security.AppUserService;
import dev.resumegit.workspace.versioning.GitVersionStore;
import dev.resumegit.workspace.versioning.ProjectService;
import dev.resumegit.workspace.versioning.VersionConflictException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class AiChatServiceTest {
    private static final String SUBJECT = "google-subject";
    private static final UUID OWNER_ID = UUID.randomUUID();
    private JdbcTemplate jdbc;
    private AppUserService users;
    private AiTextGenerator generator;
    private AiChatTurnWriter writer;
    private ProjectService projects;
    private GitVersionStore versions;
    private AiChatService service;

    @BeforeEach
    void setUp() {
        jdbc = mock(JdbcTemplate.class);
        users = mock(AppUserService.class);
        generator = mock(AiTextGenerator.class);
        writer = mock(AiChatTurnWriter.class);
        projects = mock(ProjectService.class);
        versions = mock(GitVersionStore.class);
        when(users.requireGoogleUser(SUBJECT)).thenReturn(new AppUser(OWNER_ID, SUBJECT, "person@example.test", "Person"));
        service = new AiChatService(jdbc, users, generator, mock(CareerLibraryService.class), writer,
                projects, versions, mock(AiToolProtocol.class));
    }

    @Test
    void rejectsInvalidMessageBeforeCallingProviderOrStoringAnything() {
        UUID chatId = UUID.randomUUID();
        doReturn(List.of(true)).when(jdbc).query(anyString(), any(RowMapper.class), eq(chatId), eq(OWNER_ID));
        AiChatTurnRequest request = new AiChatTurnRequest("OPENAI", "model", "temporary-key", " ",
                false, null, List.of(), null);

        assertThrows(IllegalArgumentException.class, () -> service.sendTurn(SUBJECT, chatId, request));

        verifyNoInteractions(generator, writer);
    }

    @Test
    void deletingAChatAlwaysIncludesTheSignedInOwnerId() {
        UUID chatId = UUID.randomUUID();
        when(jdbc.update(anyString(), eq(chatId), eq(OWNER_ID))).thenReturn(0);

        assertThrows(AiConversationNotFoundException.class, () -> service.delete(SUBJECT, chatId));

        verify(jdbc).update("DELETE FROM ai_conversations WHERE id = ? AND owner_id = ?", chatId, OWNER_ID);
    }

    @Test
    void validatesCustomInstructionsBeforeSavingThem() {
        assertThrows(IllegalArgumentException.class,
                () -> service.saveInstructions(SUBJECT, "x".repeat(8001)));

        verify(jdbc, never()).queryForObject(anyString(), any(RowMapper.class), eq(OWNER_ID), anyString());
    }

    @Test
    void turnRequestToStringRedactsKeysMessagesAndResumeContent() {
        AiChatTurnRequest request = new AiChatTurnRequest("OPENAI", "model", "secret-key", "private question",
                true, "private resume", List.of(), null);

        String rendered = request.toString();

        assertTrue(rendered.contains("[REDACTED]"));
        assertFalse(rendered.contains("secret-key"));
        assertFalse(rendered.contains("private question"));
        assertFalse(rendered.contains("private resume"));
    }

    @Test
    void confirmationRejectsAProposalWhenTheSourceVariantHeadChanged() {
        UUID actionId = UUID.randomUUID();
        UUID projectId = UUID.randomUUID();
        AiPendingVariantAction pending = new AiPendingVariantAction(actionId, projectId, "main", "expected-head",
                "backend", "AI proposal", "\\documentclass{article}", "", "PENDING", java.time.Instant.now());
        doReturn(List.of(pending)).when(jdbc).query(anyString(), any(RowMapper.class), eq(actionId), eq(OWNER_ID));
        when(versions.head(projectId, "main")).thenReturn("new-head");
        when(projects.get(projectId, SUBJECT)).thenReturn(new dev.resumegit.workspace.versioning.Project(
                projectId, "project", "main", java.time.Instant.now()));

        assertThrows(VersionConflictException.class, () -> service.confirmAction(SUBJECT, actionId));

        verify(jdbc).update(anyString(), eq(actionId), eq(OWNER_ID));
        verifyNoInteractions(generator, writer);
    }

    @Test
    void confirmationLoadsOnlyActionsOwnedByTheSignedInUser() {
        UUID actionId = UUID.randomUUID();
        when(jdbc.query(anyString(), any(RowMapper.class), eq(actionId), eq(OWNER_ID))).thenReturn(List.of());

        assertThrows(AiConversationNotFoundException.class, () -> service.confirmAction(SUBJECT, actionId));

        verifyNoInteractions(generator, writer);
    }

}
