package dev.resumegit.workspace.compile;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CompileJobOwnerStoreTest {

    @Test
    void anotherUsersCompileJobIsReportedAsNotFound() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UUID jobId = UUID.randomUUID();
        UUID otherUserId = UUID.randomUUID();
        when(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM compile_job_owners WHERE job_id = ? AND owner_id = ?)",
                Boolean.class, jobId, otherUserId)).thenReturn(false);
        CompileJobOwnerStore owners = new CompileJobOwnerStore(jdbc);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> owners.requireOwner(jobId, otherUserId));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
        verify(jdbc).queryForObject(
                "SELECT EXISTS (SELECT 1 FROM compile_job_owners WHERE job_id = ? AND owner_id = ?)",
                Boolean.class, jobId, otherUserId);
    }
}
