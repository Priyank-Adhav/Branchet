import { DatePipe } from '@angular/common';
import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { ApiClient } from '../../core/api/api-client.service';
import { API_BASE_URL } from '../../core/api/api-config';
import { ProjectCardData, ShareLink } from '../../core/workspace/workspace.models';

interface DashboardShare {
  projectId: string;
  projectName: string;
  link: ShareLink;
}

@Component({
  selector: 'app-sharing-dashboard',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './sharing-dashboard.component.html',
  styleUrl: './sharing-dashboard.component.scss',
})
export class SharingDashboardComponent implements OnChanges {
  @Input() cards: ProjectCardData[] = [];
  private readonly api = inject(ApiClient);
  protected readonly links = signal<DashboardShare[]>([]);
  protected readonly loading = signal(true);
  protected readonly busyId = signal('');
  protected readonly copiedId = signal('');
  protected readonly error = signal('');
  private requestGeneration = 0;

  get totalViews(): number {
    return this.links().reduce((total, item) => total + item.link.viewCount, 0);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['cards']) void this.load();
  }

  protected async revoke(item: DashboardShare): Promise<void> {
    if (this.busyId()) return;
    this.busyId.set(item.link.id);
    this.error.set('');
    try {
      await this.api.delete('/api/projects/' + item.projectId + '/shares/' + item.link.id);
      this.links.update(current => current.filter(row => row.link.id !== item.link.id));
    } catch (reason) {
      this.error.set(reason instanceof Error ? reason.message : 'Could not revoke this link.');
    } finally {
      this.busyId.set('');
    }
  }

  protected async copyLink(item: DashboardShare): Promise<void> {
    if (this.busyId()) return;
    if (!item.link.token && !window.confirm('This link predates link recovery. Replacing it will stop the old URL from working. Continue?')) return;
    this.busyId.set(item.link.id);
    this.error.set('');
    this.copiedId.set('');
    try {
      let token = item.link.token;
      if (!token) {
        const refreshed = await this.api.post<{ token: string }>(
          '/api/projects/' + item.projectId + '/shares/' + item.link.id + '/refresh');
        token = refreshed.token;
        this.links.update(current => current.map(row => row.link.id === item.link.id
          ? { ...row, link: { ...row.link, token } }
          : row));
      }
      await navigator.clipboard.writeText(API_BASE_URL + '/api/shared/' + encodeURIComponent(token));
      this.copiedId.set(item.link.id);
      window.setTimeout(() => {
        if (this.copiedId() === item.link.id) this.copiedId.set('');
      }, 1800);
    } catch (reason) {
      this.error.set(reason instanceof Error ? reason.message : 'Could not copy this share link.');
    } finally {
      this.busyId.set('');
    }
  }

  private async load(): Promise<void> {
    const generation = ++this.requestGeneration;
    this.loading.set(true);
    this.error.set('');
    try {
      let failedProjects = 0;
      const results = await Promise.all(this.cards.map(async card => {
        try {
          const links = await this.api.get<ShareLink[]>('/api/projects/' + card.project.id + '/shares');
          return links.map(link => ({ projectId: card.project.id, projectName: card.project.name, link }));
        } catch {
          failedProjects++;
          return [];
        }
      }));
      if (generation !== this.requestGeneration) return;
      this.links.set(results.flat().sort((a, b) => b.link.createdAt.localeCompare(a.link.createdAt)));
      if (failedProjects) this.error.set('Some share links could not be loaded. Refresh the page to try again.');
    } catch (reason) {
      if (generation === this.requestGeneration) {
        this.error.set(reason instanceof Error ? reason.message : 'Could not load active share links.');
      }
    } finally {
      if (generation === this.requestGeneration) this.loading.set(false);
    }
  }
}
