package dev.resumegit.workspace.versioning;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;

import java.util.List;
import java.util.UUID;
import dev.resumegit.workspace.sharing.ShareLink;
import dev.resumegit.workspace.sharing.ShareLinkCreated;
import dev.resumegit.workspace.sharing.ShareLinkService;
import org.springframework.web.bind.annotation.DeleteMapping;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    private final ProjectService projects;
    private final GitVersionStore versions;
    private final ShareLinkService shares;
    private final ProjectPreferenceStore preferences;

    public ProjectController(ProjectService projects, GitVersionStore versions, ShareLinkService shares,
                             ProjectPreferenceStore preferences) {
        this.projects = projects;
        this.versions = versions;
        this.shares = shares;
        this.preferences = preferences;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Project create(@RequestBody CreateProjectRequest request, @AuthenticationPrincipal OidcUser user) {
        return projects.create(request.name(), user.getSubject());
    }

    @GetMapping
    public List<Project> list(@AuthenticationPrincipal OidcUser user) {
        return projects.list(user.getSubject());
    }

    @GetMapping("/{projectId}/versions")
    public List<Version> history(@PathVariable UUID projectId, @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.history(projectId, "main");
    }

    @GetMapping("/{projectId}/variants")
    public List<Variant> variants(@PathVariable UUID projectId, @AuthenticationPrincipal OidcUser user) {
        Project project = projects.get(projectId, user.getSubject());
        return versions.branches(projectId).stream()
                .map(name -> new Variant(name, versions.head(projectId, name), name.equals(project.defaultBranch())))
                .toList();
    }

    @GetMapping("/{projectId}/preference")
    public ProjectPreference preference(@PathVariable UUID projectId, @AuthenticationPrincipal OidcUser user) {
        return new ProjectPreference(preferences.lastVariant(projectId, user.getSubject()).orElse(null));
    }

    @org.springframework.web.bind.annotation.PutMapping("/{projectId}/preference")
    public ProjectPreference rememberPreference(@PathVariable UUID projectId,
                                                @RequestBody RememberProjectPreference request,
                                                @AuthenticationPrincipal OidcUser user) {
        return new ProjectPreference(preferences.rememberVariant(projectId, request.lastVariant(), user.getSubject()));
    }

    @PostMapping("/{projectId}/variants")
    @ResponseStatus(HttpStatus.CREATED)
    public Variant createVariant(@PathVariable UUID projectId, @RequestBody CreateVariantRequest request,
                                 @AuthenticationPrincipal OidcUser user) {
        Project project = projects.get(projectId, user.getSubject());
        versions.createBranch(projectId, request.name(), request.fromVariant(), request.expectedHead());
        return new Variant(request.name(), versions.head(projectId, request.name()), false);
    }

    @GetMapping("/{projectId}/variants/{variant}/versions")
    public List<Version> variantHistory(@PathVariable UUID projectId, @PathVariable String variant,
                                        @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.history(projectId, variant);
    }

    @PostMapping("/{projectId}/versions")
    @ResponseStatus(HttpStatus.CREATED)
    public Version save(@PathVariable UUID projectId, @RequestBody SaveVersionRequest request,
                        @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.save(projectId, request);
    }

    @GetMapping("/{projectId}/versions/{versionId}")
    public Version get(@PathVariable UUID projectId, @PathVariable String versionId,
                       @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.get(projectId, versionId);
    }

    @GetMapping("/{projectId}/versions/{olderId}/compare/{newerId}")
    public String compare(@PathVariable UUID projectId, @PathVariable String olderId, @PathVariable String newerId,
                          @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.diff(projectId, olderId, newerId);
    }

    @GetMapping("/{projectId}/versions/{versionId}/apply-preview")
    public ChangeApplyPreview previewApply(@PathVariable UUID projectId, @PathVariable String versionId,
                                           @RequestParam String sourceVariant, @RequestParam String targetVariant,
                                           @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.previewApply(projectId, versionId, sourceVariant, targetVariant);
    }

    @PostMapping("/{projectId}/versions/{versionId}/apply")
    @ResponseStatus(HttpStatus.CREATED)
    public Version applyChange(@PathVariable UUID projectId, @PathVariable String versionId,
                               @RequestBody ApplyChangeRequest request, @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.applyChange(projectId, versionId, request);
    }

    @GetMapping("/{projectId}/merge-preview")
    public MergePreview previewMerge(@PathVariable UUID projectId, @RequestParam String sourceVariant,
                                     @RequestParam String targetVariant, @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.previewMerge(projectId, sourceVariant, targetVariant);
    }

    @PostMapping("/{projectId}/merge")
    @ResponseStatus(HttpStatus.CREATED)
    public Version mergeVariants(@PathVariable UUID projectId, @RequestBody MergeVariantsRequest request,
                                  @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.mergeVariants(projectId, request);
    }

    @PostMapping("/{projectId}/versions/{versionId}/restore")
    public Version restore(@PathVariable UUID projectId, @PathVariable String versionId,
                           @RequestBody RestoreVersionRequest request, @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return versions.restore(projectId, request.branch(), versionId, request.idempotencyKey(), request.expectedHead());
    }

    @GetMapping("/{projectId}/shares")
    public List<ShareLink> shareLinks(@PathVariable UUID projectId, @AuthenticationPrincipal OidcUser user) {
        return shares.list(projectId, user.getSubject());
    }

    @PostMapping("/{projectId}/shares")
    @ResponseStatus(HttpStatus.CREATED)
    public ShareLinkCreated createShare(@PathVariable UUID projectId, @RequestBody CreateShareRequest request,
                                        @AuthenticationPrincipal OidcUser user) {
        return shares.create(projectId, request.versionId(), request.compileId(), request.expiresInDays(), user.getSubject());
    }

    @PostMapping("/{projectId}/shares/{shareId}/refresh")
    public RefreshedShareLink refreshShare(@PathVariable UUID projectId, @PathVariable UUID shareId,
                                           @AuthenticationPrincipal OidcUser user) {
        return new RefreshedShareLink(shares.refreshToken(projectId, shareId, user.getSubject()));
    }

    @DeleteMapping("/{projectId}/shares/{shareId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revokeShare(@PathVariable UUID projectId, @PathVariable UUID shareId,
                            @AuthenticationPrincipal OidcUser user) {
        shares.revoke(projectId, shareId, user.getSubject());
    }

    public record CreateProjectRequest(String name) { }
    public record RestoreVersionRequest(String branch, String idempotencyKey, String expectedHead) { }
    public record CreateVariantRequest(String name, String fromVariant, String expectedHead) { }
    public record CreateShareRequest(String versionId, UUID compileId, int expiresInDays) { }
    public record RememberProjectPreference(String lastVariant) { }
    public record ProjectPreference(String lastVariant) { }
    public record RefreshedShareLink(String token) { }
    public record Variant(String name, String head, boolean isDefault) { }
}
