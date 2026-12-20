package dev.resumegit.workspace.sharing;

import org.springframework.http.CacheControl;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.beans.factory.annotation.Value;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/shared")
public class SharedResumeController {
    private final ShareLinkService shares;
    private final Path outputDirectory;
    public SharedResumeController(ShareLinkService shares, @Value("${resume.compile.output-directory}") String outputDirectory) {
        this.shares = shares; this.outputDirectory = Path.of(outputDirectory).toAbsolutePath().normalize();
    }

    @GetMapping("/{token}")
    public ResponseEntity<FileSystemResource> open(@PathVariable String token) {
        UUID compileId = shares.open(token);
        Path pdf = outputDirectory.resolve(compileId + ".pdf").normalize();
        if (!pdf.startsWith(outputDirectory) || !Files.isRegularFile(pdf))
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "This shared PDF is no longer available.");
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.APPLICATION_PDF)
                .header("X-Robots-Tag", "noindex, nofollow")
                .header("Content-Disposition", "inline; filename=resume.pdf")
                .body(new FileSystemResource(pdf));
    }
}
