package dev.resumegit.workspace.compile;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Component
public class CompileStatusStore {

    private final ConcurrentMap<UUID, CompileStatus> statuses = new ConcurrentHashMap<>();

    public CompileStatus createQueued(UUID id) {
        CompileStatus status = new CompileStatus(id, CompileState.QUEUED, "Waiting for a compiler.", Instant.now());
        statuses.put(id, status);
        return status;
    }

    public void update(UUID id, CompileState state, String message) {
        statuses.computeIfPresent(id,
                (ignored, current) -> new CompileStatus(id, state, message, Instant.now()));
    }

    public Optional<CompileStatus> find(UUID id) {
        return Optional.ofNullable(statuses.get(id));
    }
}
