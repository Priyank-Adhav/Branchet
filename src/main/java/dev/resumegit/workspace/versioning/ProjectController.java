package dev.resumegit.workspace.versioning;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
public class ProjectController {
    private final ProjectService projects;
    private final GitVersionStore versions;

    public ProjectController(ProjectService projects, GitVersionStore versions) {
        this.projects = projects;
        this.versions = versions;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Project create(@RequestBody CreateProjectRequest request) {
        return projects.create(request.name());
    }

    @GetMapping
    public List<Project> list() {
        return projects.list();
    }

    @GetMapping("/{projectId}/versions")
    public List<Version> history(@PathVariable UUID projectId) {
        projects.get(projectId);
        return versions.history(projectId, "main");
    }

    @PostMapping("/{projectId}/versions")
    @ResponseStatus(HttpStatus.CREATED)
    public Version save(@PathVariable UUID projectId, @RequestBody SaveVersionRequest request) {
        projects.get(projectId);
        return versions.save(projectId, request);
    }

    @GetMapping("/{projectId}/versions/{versionId}")
    public Version get(@PathVariable UUID projectId, @PathVariable String versionId) {
        projects.get(projectId);
        return versions.get(projectId, versionId);
    }

    @GetMapping("/{projectId}/versions/{olderId}/compare/{newerId}")
    public String compare(@PathVariable UUID projectId, @PathVariable String olderId, @PathVariable String newerId) {
        projects.get(projectId);
        return versions.diff(projectId, olderId, newerId);
    }

    @PostMapping("/{projectId}/versions/{versionId}/restore")
    public Version restore(@PathVariable UUID projectId, @PathVariable String versionId,
                           @RequestBody RestoreVersionRequest request) {
        projects.get(projectId);
        return versions.restore(projectId, request.branch(), versionId, request.idempotencyKey(), request.expectedHead());
    }

    public record CreateProjectRequest(String name) { }
    public record RestoreVersionRequest(String branch, String idempotencyKey, String expectedHead) { }
}
