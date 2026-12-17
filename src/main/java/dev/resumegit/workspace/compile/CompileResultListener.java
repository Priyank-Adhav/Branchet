package dev.resumegit.workspace.compile;

import org.springframework.context.annotation.Profile;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@Profile("api")
public class CompileResultListener {

    private final CompileStatusStore statuses;

    public CompileResultListener(CompileStatusStore statuses) {
        this.statuses = statuses;
    }

    @KafkaListener(topics = "${resume.compile.result-topic}", groupId = "core-api")
    public void receive(String message) {
        try {
            CompileJobCodec.Result result = CompileJobCodec.parseResult(message);
            statuses.update(result.id(), result.state(), result.message());
        } catch (IllegalArgumentException ignored) {
            // Malformed broker messages are discarded without logging message content.
        }
    }
}
