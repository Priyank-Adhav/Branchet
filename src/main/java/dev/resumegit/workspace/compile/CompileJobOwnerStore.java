package dev.resumegit.workspace.compile;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@Component
public class CompileJobOwnerStore {

    private final JdbcTemplate jdbc;

    public CompileJobOwnerStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void create(UUID jobId, UUID ownerId) {
        jdbc.update("INSERT INTO compile_job_owners (job_id, owner_id) VALUES (?, ?)", jobId, ownerId);
    }

    public void requireOwner(UUID jobId, UUID ownerId) {
        Boolean owned = jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM compile_job_owners WHERE job_id = ? AND owner_id = ?)",
                Boolean.class, jobId, ownerId);
        if (!Boolean.TRUE.equals(owned)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Compile job not found.");
        }
    }

    public void delete(UUID jobId) {
        jdbc.update("DELETE FROM compile_job_owners WHERE job_id = ?", jobId);
    }
}
