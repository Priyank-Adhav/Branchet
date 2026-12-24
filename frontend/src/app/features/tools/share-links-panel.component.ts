import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { ApiClient } from '../../core/api/api-client.service';
import { API_BASE_URL } from '../../core/api/api-config';
import { ShareLink, Version } from '../../core/workspace/workspace.models';

@Component({
  selector: 'app-share-links-panel',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './share-links-panel.component.html',
  styleUrl: './share-links-panel.component.scss',
})
export class ShareLinksPanelComponent implements OnChanges {
  @Input({ required: true }) projectId = '';
  @Input() versions: Version[] = [];
  @Input() refreshToken = 0;
  @Input() creating = false;
  @Output() createLink = new EventEmitter<void>();

  private readonly api = inject(ApiClient);
  protected readonly links = signal<ShareLink[]>([]);
  protected readonly loading = signal(true);
  protected readonly busyId = signal('');
  protected readonly copiedId = signal('');
  protected readonly error = signal('');

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['projectId'] && this.projectId) || changes['refreshToken']) void this.load();
  }

  protected versionLabel(link: ShareLink): string {
    return this.versions.find(item => item.id === link.versionId)?.message || 'Saved resume version';
  }

  protected async revoke(link: ShareLink): Promise<void> {
    if (this.busyId()) return;
    this.busyId.set(link.id);
    this.error.set('');
    try {
      await this.api.delete('/api/projects/' + this.projectId + '/shares/' + link.id);
      this.links.set(this.links().filter(item => item.id !== link.id));
    } catch (reason) {
      this.error.set(reason instanceof Error ? reason.message : 'Could not revoke this link.');
    } finally {
      this.busyId.set('');
    }
  }

  protected async copy(link: ShareLink): Promise<void> {
    if (this.busyId()) return;
    if (!link.token && !window.confirm('This link predates link recovery. Replacing it will stop the old URL from working. Continue?')) return;
    this.busyId.set(link.id);
    this.error.set('');
    try {
      let token = link.token;
      if (!token) {
        token = (await this.api.post<{ token: string }>(
          '/api/projects/' + this.projectId + '/shares/' + link.id + '/refresh')).token;
        this.links.update(current => current.map(item => item.id === link.id ? { ...item, token } : item));
      }
      await navigator.clipboard.writeText(API_BASE_URL + '/api/shared/' + encodeURIComponent(token));
      this.copiedId.set(link.id);
      window.setTimeout(() => {
        if (this.copiedId() === link.id) this.copiedId.set('');
      }, 1800);
    } catch (reason) {
      this.error.set(reason instanceof Error ? reason.message : 'Could not copy this share link.');
    } finally {
      this.busyId.set('');
    }
  }

  private async load(): Promise<void> {
    if (!this.projectId) return;
    this.loading.set(true);
    this.error.set('');
    try { this.links.set(await this.api.get<ShareLink[]>('/api/projects/' + this.projectId + '/shares')); }
    catch (reason) { this.error.set(reason instanceof Error ? reason.message : 'Could not load share links.'); }
    finally { this.loading.set(false); }
  }
}
