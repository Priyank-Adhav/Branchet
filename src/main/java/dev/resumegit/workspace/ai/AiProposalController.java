package dev.resumegit.workspace.ai;

import dev.resumegit.workspace.versioning.ProjectService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.context.annotation.Profile;

import java.util.UUID;

@RestController
@Profile("api")
@RequestMapping("/api/projects/{projectId}/ai/proposals")
public class AiProposalController {
    private final ProjectService projects;
    private final AiProposalService proposals;

    public AiProposalController(ProjectService projects, AiProposalService proposals) {
        this.projects = projects;
        this.proposals = proposals;
    }

    @PostMapping
    public AiProposal propose(@PathVariable UUID projectId, @RequestBody AiProposalRequest request,
                              @AuthenticationPrincipal OidcUser user) {
        projects.get(projectId, user.getSubject());
        return proposals.propose(projectId, request);
    }
}
