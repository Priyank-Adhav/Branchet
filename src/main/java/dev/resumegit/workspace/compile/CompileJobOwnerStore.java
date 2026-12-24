package dev.resumegit.workspace.compile;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;
import java.util.Optional;
import java.util.List;

@Component
public class CompileJobOwnerStore {

    private final JdbcTemplate jdbc;

    public CompileJobOwnerStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void create(UUID jobId, UUID ownerId, UUID projectId, String sourceHash) {
        jdbc.update("""
                INSERT INTO compile_job_owners (job_id, owner_id, project_id, source_hash)
                VALUES (?, ?, ?, ?)
                """, jobId, ownerId, projectId, sourceHash);
    }

    public void updateState(UUID jobId, CompileState state) {
        jdbc.update("UPDATE compile_job_owners SET state = ?, updated_at = now() WHERE job_id = ?",
                state.name(), jobId);
    }

    public Optional<PreviewArtifact> latestPreview(UUID ownerId, UUID projectId, String sourceHash) {
        String sql = """
                SELECT job_id, source_hash FROM compile_job_owners
                WHERE owner_id = ? AND project_id = ? AND state = 'SUCCEEDED'
                """ + (sourceHash == null ? "" : " AND source_hash = ?") + " ORDER BY updated_at DESC LIMIT 1";
        return jdbc.query(sql, (rs, row) -> new PreviewArtifact(
                        rs.getObject("job_id", UUID.class), rs.getString("source_hash")),
                sourceHash == null ? new Object[]{ownerId, projectId} : new Object[]{ownerId, projectId, sourceHash})
                .stream().findFirst();
    }

    /** Retains the newest successful project preview and PDFs used by live share links. */
    public List<UUID> previewsToDeleteForJob(UUID jobId) {
        return jdbc.query("""
                SELECT job.job_id FROM compile_job_owners job
                WHERE job.project_id = (SELECT project_id FROM compile_job_owners WHERE job_id = ?)
                  AND job.project_id IS NOT NULL AND job.state = 'SUCCEEDED'
                  AND job.job_id <> (
                    SELECT newest.job_id FROM compile_job_owners newest
                    WHERE newest.project_id = job.project_id AND newest.state = 'SUCCEEDED'
                    ORDER BY newest.updated_at DESC LIMIT 1
                  )
                  AND NOT EXISTS (
                    SELECT 1 FROM resume_share_links share
                    WHERE share.compile_id = job.job_id AND share.revoked_at IS NULL AND share.expires_at > now()
                  )
                """, (rs, row) -> rs.getObject("job_id", UUID.class), jobId);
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

    public record PreviewArtifact(UUID jobId, String sourceHash) { }
}
