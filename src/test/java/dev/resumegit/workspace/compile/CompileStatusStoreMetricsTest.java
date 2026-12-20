package dev.resumegit.workspace.compile;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CompileStatusStoreMetricsTest {
    @Test
    void recordsQueueAndExecutionMetricsWithoutJobLabels() {
        var meters = new SimpleMeterRegistry();
        var statuses = new CompileStatusStore(meters);
        UUID id = UUID.randomUUID();

        statuses.createQueued(id);
        assertEquals(1.0, meters.get("resume.compile.queue.depth").gauge().value());
        statuses.update(id, CompileState.COMPILING, "Compiling.");
        assertEquals(0.0, meters.get("resume.compile.queue.depth").gauge().value());
        assertEquals(1.0, meters.get("resume.compile.active").gauge().value());
        statuses.update(id, CompileState.SUCCEEDED, "Ready.");

        assertEquals(0.0, meters.get("resume.compile.active").gauge().value());
        assertEquals(1L, meters.get("resume.compile.jobs").tag("state", "SUCCEEDED").counter().count());
        assertEquals(1L, meters.get("resume.compile.queue.wait").timer().count());
        assertEquals(1L, meters.get("resume.compile.execution").tag("result", "succeeded").timer().count());
        assertEquals(null, meters.get("resume.compile.jobs").counter().getId().getTag("job"));
    }
}
