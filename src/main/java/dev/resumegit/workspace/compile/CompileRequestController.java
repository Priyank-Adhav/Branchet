package dev.resumegit.workspace.compile;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import dev.resumegit.workspace.security.AppUserService;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api/compiles")
public class CompileRequestController {

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final CompileStatusStore statuses;
    private final Path inputDirectory;
    private final Path outputDirectory;
    private final String requestTopic;
    private final AppUserService users;
    private final CompileJobOwnerStore owners;
    private final CompileQuotaStore quotas;
    private final int hourlyLimit;
    private final int maxSourceBytes;

    public CompileRequestController(
            KafkaTemplate<String, String> kafkaTemplate,
            CompileStatusStore statuses,
            @Value("${resume.compile.input-directory}") String inputDirectory,
            @Value("${resume.compile.output-directory}") String outputDirectory,
            @Value("${resume.compile.request-topic}") String requestTopic,
            AppUserService users,
            CompileJobOwnerStore owners,
            CompileQuotaStore quotas,
            @Value("${resume.compile.max-per-user-per-hour:20}") int hourlyLimit,
            @Value("${resume.compile.max-source-bytes:131072}") int maxSourceBytes) {
        this.kafkaTemplate = kafkaTemplate;
        this.statuses = statuses;
        this.inputDirectory = Path.of(inputDirectory);
        this.outputDirectory = Path.of(outputDirectory);
        this.requestTopic = requestTopic;
        this.users = users;
        this.owners = owners;
        this.quotas = quotas;
        this.hourlyLimit = hourlyLimit;
        this.maxSourceBytes = maxSourceBytes;
    }

    @PostMapping
    public ResponseEntity<CompileStatus> submit(@RequestBody CompileSubmission submission,
                                                @AuthenticationPrincipal OidcUser principal) {
        if (submission.source() == null || submission.source().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Add LaTeX source before compiling.");
        }
        byte[] source = submission.source().getBytes(StandardCharsets.UTF_8);
        if (maxSourceBytes < 1 || source.length > maxSourceBytes) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "LaTeX source exceeds the configured size limit.");
        }

        CompilerEngine engine = submission.engine() == null ? CompilerEngine.PDFLATEX : submission.engine();
        UUID id = UUID.randomUUID();
        UUID ownerId = users.requireGoogleUser(principal.getSubject()).id();
        String sourceHash = sha256(source);
        if (!quotas.reserve(ownerId, hourlyLimit)) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "You have reached the compile limit. Try again in the next hour.");
        }
        Path sourceFile = inputDirectory.resolve(id.toString()).resolve("main.tex");
        try {
            Files.createDirectories(sourceFile.getParent());
            Files.write(sourceFile, source);
            owners.create(id, ownerId, submission.projectId(), sourceHash);
            CompileStatus queued = statuses.createQueued(id);
            kafkaTemplate.send(requestTopic, id.toString(), CompileJobCodec.request(id, engine))
                    .get(5, TimeUnit.SECONDS);
            return ResponseEntity.accepted().body(queued);
        } catch (Exception e) {
            deleteSourceDirectory(sourceFile.getParent());
            owners.delete(id);
            statuses.update(id, CompileState.FAILED, "The compile request could not be queued.");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "The compile service is temporarily unavailable.");
        }
    }

    @GetMapping("/{id}")
    public CompileStatus status(@PathVariable UUID id, @AuthenticationPrincipal OidcUser principal) {
        UUID ownerId = users.requireGoogleUser(principal.getSubject()).id();
        owners.requireOwner(id, ownerId);
        return statuses.find(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compile job not found."));
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<FileSystemResource> pdf(@PathVariable UUID id,
                                                   @AuthenticationPrincipal OidcUser principal) {
        UUID ownerId = users.requireGoogleUser(principal.getSubject()).id();
        owners.requireOwner(id, ownerId);
        CompileStatus status = statuses.find(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Compile job not found."));
        if (status.state() != CompileState.SUCCEEDED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The PDF is not ready yet.");
        }
        Path file = outputDirectory.resolve(id + ".pdf").normalize();
        if (!file.startsWith(outputDirectory.normalize()) || !Files.isRegularFile(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "The compiled PDF is no longer available.");
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=resume.pdf")
                .body(new FileSystemResource(file));
    }

    private static void deleteSourceDirectory(Path directory) {
        try {
            Files.deleteIfExists(directory.resolve("main.tex"));
            Files.deleteIfExists(directory);
        } catch (IOException ignored) {
            // No source text or filesystem detail is written to logs.
        }
    }

    private static String sha256(byte[] source) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(source);
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte value : digest) hex.append(String.format("%02x", value));
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is unavailable.", e);
        }
    }
}
