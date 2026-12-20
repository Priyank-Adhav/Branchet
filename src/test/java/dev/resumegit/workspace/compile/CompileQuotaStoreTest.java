package dev.resumegit.workspace.compile;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CompileQuotaStoreTest {
    @Test
    void reportsWhenHourlyQuotaWasAlreadyReached() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UUID owner = UUID.randomUUID();
        when(jdbc.query(anyString(), org.mockito.ArgumentMatchers.<RowMapper<Integer>>any(), eq(owner), eq(20)))
                .thenReturn(List.of());

        assertEquals(false, new CompileQuotaStore(jdbc).reserve(owner, 20));
    }

    @Test
    void reportsSuccessfulAtomicQuotaReservation() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        UUID owner = UUID.randomUUID();
        when(jdbc.query(anyString(), org.mockito.ArgumentMatchers.<RowMapper<Integer>>any(), eq(owner), eq(20)))
                .thenReturn(List.of(1));

        assertEquals(true, new CompileQuotaStore(jdbc).reserve(owner, 20));
    }
}
