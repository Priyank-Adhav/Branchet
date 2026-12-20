package dev.resumegit.workspace.compile;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

@Component
public class CompileQuotaStore {
    private final JdbcTemplate jdbc;

    public CompileQuotaStore(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public boolean reserve(UUID ownerId, int hourlyLimit) {
        List<Integer> rows = jdbc.query("""
                INSERT INTO compile_usage (owner_id, window_start, compile_count)
                VALUES (?, date_trunc('hour', now()), 1)
                ON CONFLICT (owner_id, window_start) DO UPDATE
                    SET compile_count = compile_usage.compile_count + 1
                    WHERE compile_usage.compile_count < ?
                RETURNING compile_count
                """, (rs, row) -> rs.getInt(1), ownerId, hourlyLimit);
        return !rows.isEmpty();
    }
}
