package dev.resumegit.workspace.compile;

import org.springframework.stereotype.Component;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Component
public class CompileStatusStore {

    private final ConcurrentMap<UUID, CompileStatus> statuses = new ConcurrentHashMap<>();
    private final MeterRegistry meters;

    public CompileStatusStore(MeterRegistry meters) {
        this.meters = meters;
        io.micrometer.core.instrument.Gauge.builder("resume.compile.queue.depth", this, store -> store.count(CompileState.QUEUED)).register(meters);
        io.micrometer.core.instrument.Gauge.builder("resume.compile.active", this, store -> store.count(CompileState.COMPILING)).register(meters);
    }

    public CompileStatus createQueued(UUID id) {
        CompileStatus status = new CompileStatus(id, CompileState.QUEUED, "Waiting for a compiler.", Instant.now());
        statuses.put(id, status);
        meters.counter("resume.compile.jobs", "state", CompileState.QUEUED.name()).increment();
        return status;
    }

    public void update(UUID id, CompileState state, String message) {
        statuses.computeIfPresent(id, (ignored, current) -> {
            Instant now = Instant.now();
            if (current.state() != state) meters.counter("resume.compile.jobs", "state", state.name()).increment();
            if (state == CompileState.COMPILING && current.state() == CompileState.QUEUED)
                Timer.builder("resume.compile.queue.wait").register(meters).record(java.time.Duration.between(current.updatedAt(), now));
            if ((state == CompileState.SUCCEEDED || state == CompileState.FAILED || state == CompileState.TIMED_OUT)
                    && current.state() == CompileState.COMPILING)
                Timer.builder("resume.compile.execution").tag("result", state.name().toLowerCase()).register(meters)
                        .record(java.time.Duration.between(current.updatedAt(), now));
            return new CompileStatus(id, state, message, now);
        });
    }

    public Optional<CompileStatus> find(UUID id) {
        return Optional.ofNullable(statuses.get(id));
    }

    public int count(CompileState state) {
        return (int) statuses.values().stream().filter(status -> status.state() == state).count();
    }
}
