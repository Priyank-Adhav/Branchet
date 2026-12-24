package dev.resumegit.workspace.compile;

import dev.resumegit.workspace.security.AppUserService;
import dev.resumegit.workspace.versioning.ProjectService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/preview")
public class ProjectPreviewController {

    private final ProjectService projects;
    private final AppUserService users;
    private final CompileJobOwnerStore previews;
    private final Path outputDirectory;

    public ProjectPreviewController(ProjectService projects, AppUserService users, CompileJobOwnerStore previews,
                                    @Value("${resume.compile.output-directory}") String outputDirectory) {
        this.projects = projects;
        this.users = users;
        this.previews = previews;
        this.outputDirectory = Path.of(outputDirectory).toAbsolutePath().normalize();
    }

    @GetMapping
    public ResponseEntity<FileSystemResource> latest(@PathVariable UUID projectId,
                                                      @RequestParam(required = false) String sourceHash,
                                                      @AuthenticationPrincipal OidcUser principal) {
        projects.get(projectId, principal.getSubject());
        if (sourceHash != null && !sourceHash.matches("[a-f0-9]{64}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Preview source hash is invalid.");
        }
        UUID ownerId = users.requireGoogleUser(principal.getSubject()).id();
        CompileJobOwnerStore.PreviewArtifact artifact = previews.latestPreview(ownerId, projectId, sourceHash)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No saved PDF preview is available."));
        Path pdf = outputDirectory.resolve(artifact.jobId() + ".pdf").normalize();
        if (!pdf.startsWith(outputDirectory) || !Files.isRegularFile(pdf)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "The saved PDF preview is no longer available.");
        }
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=resume.pdf")
                .header("X-Resume-Source-Hash", artifact.sourceHash())
                .body(new FileSystemResource(pdf));
    }
}
