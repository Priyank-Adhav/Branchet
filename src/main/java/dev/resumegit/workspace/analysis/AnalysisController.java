package dev.resumegit.workspace.analysis;

import dev.resumegit.workspace.versioning.ProjectService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/projects/{projectId}/analysis")
public class AnalysisController {
    private final ProjectService projects;
    private final ResumeAnalysisService analysis;

    public AnalysisController(ProjectService projects, ResumeAnalysisService analysis) {
        this.projects = projects;
        this.analysis = analysis;
    }

    @PostMapping
    public AnalysisReport analyze(@PathVariable UUID projectId, @RequestBody AnalysisRequest request,
                                 @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return analysis.analyze(request.source(), request.jobDescription());
    }
}
