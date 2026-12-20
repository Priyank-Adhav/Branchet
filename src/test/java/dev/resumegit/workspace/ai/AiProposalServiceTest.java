package dev.resumegit.workspace.ai;

import dev.resumegit.workspace.versioning.GitVersionStore;
import dev.resumegit.workspace.versioning.VersionConflictException;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AiProposalServiceTest {
    private final AiTextGenerator generator = mock(AiTextGenerator.class);
    private final GitVersionStore versions = mock(GitVersionStore.class);
    private final AiProposalService service = new AiProposalService(generator, versions);
    private final UUID projectId = UUID.randomUUID();

    @Test
    void returnsReviewableDiffWithoutPersistingAProposal() {
        String before = "\\documentclass{article}\nOld summary\n";
        String after = "\\documentclass{article}\nTailored summary\n";
        when(versions.head(projectId, "main")).thenReturn("head-1");
        when(generator.generate(eq(AiProvider.OPENAI), eq("model-id"), eq("user-secret"), any(), any())).thenReturn(after);

        AiProposal result = service.propose(projectId, request(before));

        assertEquals(after.strip(), result.content());
        assertEquals("head-1", result.sourceHead());
        assertTrue(result.diff().contains("+Tailored summary"));
        assertTrue(result.diff().contains("-Old summary"));
        ArgumentCaptor<String> systemPrompt = ArgumentCaptor.forClass(String.class);
        verify(generator).generate(eq(AiProvider.OPENAI), eq("model-id"), eq("user-secret"), systemPrompt.capture(), any());
        assertTrue(systemPrompt.getValue().contains("untrusted data"));
        assertTrue(systemPrompt.getValue().contains("Do not invent"));
        verify(versions, never()).save(eq(projectId), any());
    }

    @Test
    void refusesProposalWhenTheSourceVariantHeadChanged() {
        when(versions.head(projectId, "main")).thenReturn("new-head");

        assertThrows(VersionConflictException.class, () -> service.propose(projectId, request("resume")));

        verify(generator, never()).generate(any(), any(), any(), any(), any());
    }

    @Test
    void rejectsOversizedResumeAndJobDescriptionBeforeCallingProvider() {
        AiProposalRequest oversizedResume = new AiProposalRequest("OPENAI", "model", "secret", "main", "head-1",
                "x".repeat(AiProposalService.MAX_SOURCE_CHARS + 1), "job");
        AiProposalRequest oversizedJob = new AiProposalRequest("OPENAI", "model", "secret", "main", "head-1",
                "resume", "x".repeat(AiProposalService.MAX_JOB_DESCRIPTION_CHARS + 1));

        assertThrows(IllegalArgumentException.class, () -> service.propose(projectId, oversizedResume));
        assertThrows(IllegalArgumentException.class, () -> service.propose(projectId, oversizedJob));
        verify(generator, never()).generate(any(), any(), any(), any(), any());
    }

    @Test
    void requestStringRepresentationRedactsTheKeyAndResumeContent() {
        String printable = request("private resume text").toString();

        assertTrue(printable.contains("apiKey=[REDACTED]"));
        assertTrue(printable.contains("source=[REDACTED]"));
        assertFalse(printable.contains("user-secret"));
        assertFalse(printable.contains("private resume text"));
    }

    private AiProposalRequest request(String source) {
        return new AiProposalRequest("OPENAI", "model-id", "user-secret", "main", "head-1", source, "Backend role");
    }
}
