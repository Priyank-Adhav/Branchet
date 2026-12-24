package dev.resumegit.workspace.compile;

import org.springframework.context.annotation.Profile;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.beans.factory.annotation.Value;

import java.nio.file.Files;
import java.nio.file.Path;

@Component
@Profile("api")
public class CompileResultListener {

    private final CompileStatusStore statuses;
    private final CompileJobOwnerStore owners;
    private final Path outputDirectory;
    private final boolean retainAllPreviews;

    public CompileResultListener(CompileStatusStore statuses, CompileJobOwnerStore owners,
                                 @Value("${resume.compile.output-directory}") String outputDirectory,
                                 @Value("${resume.compile.retain-all-previews:true}") boolean retainAllPreviews) {
        this.statuses = statuses;
        this.owners = owners;
        this.outputDirectory = Path.of(outputDirectory);
        this.retainAllPreviews = retainAllPreviews;
    }

    @KafkaListener(topics = "${resume.compile.result-topic}", groupId = "core-api")
    public void receive(String message) {
        try {
            CompileJobCodec.Result result = CompileJobCodec.parseResult(message);
            statuses.update(result.id(), result.state(), result.message());
            owners.updateState(result.id(), result.state());
            if (result.state() == CompileState.SUCCEEDED && !retainAllPreviews) {
                owners.previewsToDeleteForJob(result.id()).forEach(this::deletePreview);
            }
        } catch (IllegalArgumentException ignored) {
            // Malformed broker messages are discarded without logging message content.
        }
    }

    private void deletePreview(java.util.UUID id) {
        Path file = outputDirectory.resolve(id + ".pdf").normalize();
        if (!file.startsWith(outputDirectory.normalize())) return;
        try {
            Files.deleteIfExists(file);
        } catch (java.io.IOException ignored) {
            // A later cleanup can retry; never log resume file paths.
        }
    }
}
