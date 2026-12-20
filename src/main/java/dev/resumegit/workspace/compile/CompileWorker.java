package dev.resumegit.workspace.compile;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

@Component
@Profile("worker")
public class CompileWorker {

    private final SandboxCompiler compiler;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final Path inputDirectory;
    private final Path outputDirectory;
    private final String resultTopic;

    public CompileWorker(
            SandboxCompiler compiler,
            KafkaTemplate<String, String> kafkaTemplate,
            @Value("${resume.compile.input-directory}") String inputDirectory,
            @Value("${resume.compile.output-directory}") String outputDirectory,
            @Value("${resume.compile.result-topic}") String resultTopic) {
        this.compiler = compiler;
        this.kafkaTemplate = kafkaTemplate;
        this.inputDirectory = Path.of(inputDirectory);
        this.outputDirectory = Path.of(outputDirectory);
        this.resultTopic = resultTopic;
    }

    @KafkaListener(topics = "${resume.compile.request-topic}", groupId = "compile-worker",
            concurrency = "${resume.compile.worker.concurrency:2}")
    public void receive(String message) {
        CompileJobCodec.Request request;
        try {
            request = CompileJobCodec.parseRequest(message);
        } catch (IllegalArgumentException ignored) {
            return;
        }

        publish(request.id(), CompileState.COMPILING, "Compiling the LaTeX document.");

        Path jobDirectory = inputDirectory.resolve(request.id().toString()).normalize();
        Path sourceFile = jobDirectory.resolve("main.tex");
        SandboxCompiler.Outcome outcome;
        try {
            if (!jobDirectory.startsWith(inputDirectory.normalize()) || !Files.isRegularFile(sourceFile)) {
                Path existingPdf = outputDirectory.resolve(request.id() + ".pdf");
                outcome = Files.isRegularFile(existingPdf)
                        ? SandboxCompiler.Outcome.succeeded("PDF is ready.")
                        : SandboxCompiler.Outcome.failed("The source file for this compile job is unavailable.");
            } else {
                outcome = compiler.compile(request.id(), request.engine(), sourceFile);
            }
        } catch (RuntimeException e) {
            outcome = SandboxCompiler.Outcome.failed("The compile sandbox could not complete this job.");
        } finally {
            deleteSource(jobDirectory, sourceFile);
        }

        publish(request.id(), outcome.state(), outcome.message());
    }

    private void publish(java.util.UUID id, CompileState state, String message) {
        try {
            kafkaTemplate.send(resultTopic, id.toString(), CompileJobCodec.result(id, state, message))
                    .get(5, TimeUnit.SECONDS);
        } catch (Exception e) {
            throw new IllegalStateException("Compile result could not be published.");
        }
    }

    private static void deleteSource(Path jobDirectory, Path sourceFile) {
        try {
            Files.deleteIfExists(sourceFile);
            Files.deleteIfExists(jobDirectory);
        } catch (Exception ignored) {
            // Never log source data or filesystem contents.
        }
    }
}
