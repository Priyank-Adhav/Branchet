import { Component, OnInit, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { ApiClient } from '../../core/api/api-client.service';
import { ThemeService } from '../../core/theme/theme.service';
import { Project, ProjectCardData, Version } from '../../core/workspace/workspace.models';
import { ProjectDashboardComponent } from '../dashboard/project-dashboard.component';
import { ResumeEditorComponent } from '../editor/resume-editor.component';

@Component({
  selector: 'app-workspace-shell',
  standalone: true,
  imports: [ProjectDashboardComponent, ResumeEditorComponent],
  templateUrl: './workspace-shell.component.html',
  styleUrl: './workspace-shell.component.scss',
})
export class WorkspaceShellComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly api = inject(ApiClient);
  protected readonly cards = signal<ProjectCardData[]>([]);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly activeProject = signal<Project | null>(null);
  protected readonly signingOut = signal(false);
  protected readonly signOutError = signal('');

  ngOnInit(): void {
    void this.loadProjects();
  }

  protected async loadProjects(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try {
      const projects = await this.api.get<Project[]>('/api/projects');
      const rows = await Promise.all(projects.map(project => this.toCard(project)));
      this.cards.set(rows);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not load your resume workspaces.'));
    } finally {
      this.loading.set(false);
    }
  }

  private async toCard(project: Project): Promise<ProjectCardData> {
    try {
      const variants = await this.api.get<{ name: string; head: string; isDefault: boolean }[]>('/api/projects/' + project.id + '/variants');
      const histories = await Promise.all(variants.map(item =>
        this.api.get<Version[]>('/api/projects/' + project.id + '/variants/' + encodeURIComponent(item.name) + '/versions')));
      const versions = histories.flat().sort((left, right) => right.createdAt.localeCompare(left.createdAt));
      return { project, variantCount: variants.length, versionCount: versions.length, latestVersion: versions[0] ?? null };
    } catch {
      return { project, variantCount: 1, versionCount: 0, latestVersion: null };
    }
  }

  protected async createProject(name: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const created = await this.api.post<Project>('/api/projects', { name });
      this.cards.set([{ project: created, variantCount: 1, versionCount: 0, latestVersion: null }, ...this.cards()]);
      this.activeProject.set(created);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not create that resume workspace.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected openProject(project: Project): void {
    this.activeProject.set(project);
    this.error.set('');
  }

  protected closeProject(): void {
    this.activeProject.set(null);
    void this.loadProjects();
  }

  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    this.signOutError.set('');
    try {
      await this.auth.signOut();
    } catch (reason) {
      this.signOutError.set(this.message(reason, 'Could not sign out. Please try again.'));
    } finally {
      this.signingOut.set(false);
    }
  }

  private message(reason: unknown, fallback: string): string {
    return reason instanceof Error ? reason.message : fallback;
  }
}
