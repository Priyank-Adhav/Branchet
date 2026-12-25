import { Component, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, inject, signal } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ApiClient } from '../../core/api/api-client.service';
import { API_BASE_URL } from '../../core/api/api-config';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme/theme.service';
import { Project, Variant, Version, CompileJob } from '../../core/workspace/workspace.models';
import { starter } from '../../core/workspace/starter';
import { createSourceArchive } from '../../core/workspace/zip-export';
import { LatexEditorComponent } from './latex-editor.component';
import { PdfPreviewComponent } from './pdf-preview.component';
import { AiChatPanelComponent } from '../tools/ai-chat-panel.component';
import { CareerLibraryPanelComponent } from '../tools/career-library-panel.component';
import { ResumeAnalysisPanelComponent } from '../tools/resume-analysis-panel.component';
import { ShareLinksPanelComponent } from '../tools/share-links-panel.component';
import { VariantPickerComponent } from './variant-picker.component';
import { NotificationToastsComponent } from '../notifications/notification-toasts.component';

import { MobileHeaderComponent } from './mobile-header.component';
import { MobileDockComponent, type EditorPanel } from './mobile-dock.component';

@Component({
  selector: 'app-resume-editor',
  standalone: true,
  imports: [DatePipe, NgTemplateOutlet, MobileHeaderComponent, MobileDockComponent, LatexEditorComponent, PdfPreviewComponent, AiChatPanelComponent, CareerLibraryPanelComponent, ResumeAnalysisPanelComponent, ShareLinksPanelComponent, VariantPickerComponent, NotificationToastsComponent],
  templateUrl: './resume-editor.component.html',
  styleUrls: ['./resume-editor.component.scss', './workspace-navigation.scss'],
})
export class ResumeEditorComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) project!: Project;
  @Output() back = new EventEmitter<void>();
  @Output() signOut = new EventEmitter<void>();
  @ViewChild(MobileHeaderComponent) private mobileHeader?: MobileHeaderComponent;
  @ViewChild(LatexEditorComponent) private latexEditor?: LatexEditorComponent;

  private readonly api = inject(ApiClient);
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly panel = signal<EditorPanel>('editor');
  protected readonly previewOpen = signal(false);
  protected readonly panelRatio = signal(46);
  protected readonly accountOpen = signal(false);
  protected readonly sharing = signal(false);
  protected readonly shareUrl = signal('');
  protected readonly shareCopied = signal(false);
  protected readonly shareRefresh = signal(0);
  protected readonly libraryRefresh = signal(0);
  protected readonly compareBefore = signal('');
  protected readonly compareAfter = signal('');
  protected readonly versionDiff = signal<string | null>(null);
  protected readonly searchOpen = signal(false);
  protected readonly searchQuery = signal('');
  protected readonly variants = signal<Variant[]>([]);
  protected readonly versions = signal<Version[]>([]);
  protected readonly variant = signal('main');
  protected readonly source = signal(starter);
  protected readonly savedSource = signal(starter);
  protected readonly versionMessage = signal('Updated resume');
  protected readonly newVariantName = signal('');
  protected readonly creatingVariant = signal(false);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly compileJob = signal<CompileJob | null>(null);
  protected readonly pdfData = signal<Blob | null>(null);
  protected readonly previewSource = signal<string | null>(null);
  protected readonly success = signal('');
  private loadGeneration = 0;
  private compileGeneration = 0;
  private previewGeneration = 0;
  private pollTimer = 0;
  private successTimer = 0;
  private destroyed = false;

  get currentHead(): string {
    return this.variants().find(item => item.name === this.variant())?.head ?? '';
  }

  get changed(): boolean {
    return this.source() !== this.savedSource();
  }

  get canSave(): boolean {
    return this.changed || this.versions().length === 0;
  }

  get isCompiling(): boolean {
    return ['QUEUED', 'COMPILING', 'RUNNING'].includes(this.compileJob()?.state ?? '');
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['project'] && this.project) void this.loadProject();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.loadGeneration++;
    this.compileGeneration++;
    window.clearTimeout(this.pollTimer);
    window.clearTimeout(this.successTimer);
  }

  protected async loadProject(): Promise<void> {
    const generation = ++this.loadGeneration;
    this.compileGeneration++;
    window.clearTimeout(this.pollTimer);
    this.loading.set(true);
    this.error.set('');
    this.success.set('');
    this.variants.set([]);
    this.versions.set([]);
    this.variant.set(this.project.defaultBranch || 'main');
    this.source.set(starter);
    this.savedSource.set(starter);
    this.compileJob.set(null);
    this.pdfData.set(null);
    this.previewSource.set(null);
    try {
      const [variants, preference] = await Promise.all([
        this.api.get<Variant[]>('/api/projects/' + this.project.id + '/variants'),
        this.api.get<{ lastVariant: string | null }>('/api/projects/' + this.project.id + '/preference'),
      ]);
      if (generation !== this.loadGeneration) return;
      const fallback = this.project.defaultBranch || 'main';
      const branch = variants.some(item => item.name === preference.lastVariant)
        ? preference.lastVariant!
        : (variants.some(item => item.name === fallback) ? fallback : variants[0]?.name ?? fallback);
      const history = await this.api.get<Version[]>('/api/projects/' + this.project.id + '/variants/' + encodeURIComponent(branch) + '/versions');
      if (generation !== this.loadGeneration) return;
      this.variants.set(variants);
      this.variant.set(branch);
      this.versions.set(history);
      this.resetComparison(history);
      const initialSource = history[0]?.content ?? starter;
      this.source.set(initialSource);
      this.savedSource.set(initialSource);
      await this.loadSavedPreview(initialSource);
    } catch (reason) {
      if (generation === this.loadGeneration) this.error.set(this.message(reason, 'Could not load this resume workspace.'));
    } finally {
      if (generation === this.loadGeneration) this.loading.set(false);
    }
  }

  protected updateSource(value: string): void {
    this.source.set(value);
    this.success.set('');
    if (this.compileJob()) {
      this.compileGeneration++;
      window.clearTimeout(this.pollTimer);
      this.compileJob.set(null);
    }
  }

  protected async switchVariant(next: string): Promise<void> {
    if (next === this.variant()) return;
    if (this.changed && !window.confirm('This draft has unsaved changes. Discard them and switch variants?')) return;
    const generation = ++this.loadGeneration;
    this.compileGeneration++;
    window.clearTimeout(this.pollTimer);
    this.loading.set(true);
    this.error.set('');
    this.success.set('');
    this.variant.set(next);
    this.compileJob.set(null);
    try {
      const history = await this.api.get<Version[]>('/api/projects/' + this.project.id + '/variants/' + encodeURIComponent(next) + '/versions');
      if (generation !== this.loadGeneration) return;
      this.versions.set(history);
      this.resetComparison(history);
      const nextSource = history[0]?.content ?? starter;
      this.source.set(nextSource);
      this.savedSource.set(nextSource);
      await this.loadSavedPreview(nextSource);
      if (generation === this.loadGeneration) {
        await this.api.put('/api/projects/' + this.project.id + '/preference', { lastVariant: next });
      }
    } catch (reason) {
      if (generation === this.loadGeneration) this.error.set(this.message(reason, 'Could not open that variant.'));
    } finally {
      if (generation === this.loadGeneration) this.loading.set(false);
    }
  }

  protected async createVariant(): Promise<void> {
    const name = this.newVariantName().trim();
    if (!name || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.success.set('');
    try {
      await this.api.post<Variant>('/api/projects/' + this.project.id + '/variants', {
        name,
        fromVariant: this.variant(),
        expectedHead: this.currentHead,
      });
      this.newVariantName.set('');
      this.creatingVariant.set(false);
      this.variants.set(await this.api.get<Variant[]>('/api/projects/' + this.project.id + '/variants'));
      await this.switchVariant(name);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not create that variant.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async saveVersion(): Promise<void> {
    if (!this.canSave || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.success.set('');
    try {
      const saved = await this.api.post<Version>('/api/projects/' + this.project.id + '/versions', {
        branch: this.variant(),
        idempotencyKey: crypto.randomUUID(),
        message: this.versionMessage().trim() || 'Updated resume',
        fileName: 'main.tex',
        content: this.source(),
        expectedHead: this.currentHead,
      });
      this.savedSource.set(this.source());
      this.versionMessage.set('Updated resume');
      await this.refreshHistory();
      this.showSuccess('Saved version ' + saved.id.slice(0, 7) + '.');
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not save this version.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async compareVersions(): Promise<void> {
    const before = this.compareBefore();
    const after = this.compareAfter();
    if (!before || !after || before === after || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.versionDiff.set(await this.api.getText('/api/projects/' + this.project.id + '/versions/' + before + '/compare/' + after));
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not compare those versions.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected useVersion(version: Version): void {
    if (this.changed && !window.confirm('Replace the current draft with this saved version?')) return;
    this.source.set(version.content);
    void this.loadSavedPreview(version.content);
    this.selectPanel('editor');
  }

  protected diffClass(line: string): string {
    if (line.startsWith('+++') || line.startsWith('---')) return 'diff-file';
    if (line.startsWith('+')) return 'diff-added';
    if (line.startsWith('-')) return 'diff-removed';
    if (line.startsWith('@@')) return 'diff-hunk';
    return '';
  }

  protected get diffLines(): string[] {
    return (this.versionDiff() || '').split('\n').filter(line => !line.startsWith('diff --git ') && !line.startsWith('index '));
  }

  protected downloadSource(): void {
    const file = createSourceArchive('main.tex', this.source());
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'resume.zip';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  protected async createShare(): Promise<void> {
    const version = this.versions()[0];
    if (!version || this.sharing()) return;
    this.sharing.set(true);
    this.error.set('');
    this.shareUrl.set('');
    try {
      let job = await this.api.post<CompileJob>('/api/compiles', { source: version.content, engine: 'PDFLATEX', projectId: this.project.id });
      for (let attempt = 0; attempt < 180 && !['SUCCEEDED', 'FAILED', 'TIMED_OUT'].includes(job.state); attempt++) {
        await new Promise(resolve => window.setTimeout(resolve, 1000));
        job = await this.api.get<CompileJob>('/api/compiles/' + job.id);
      }
      if (job.state !== 'SUCCEEDED') throw new Error(job.message || 'Could not prepare this saved version for sharing.');
      const created = await this.api.post<{ token: string }>('/api/projects/' + this.project.id + '/shares', {
        versionId: version.id,
        compileId: job.id,
        expiresInDays: 7,
      });
      this.shareUrl.set(API_BASE_URL + '/api/shared/' + encodeURIComponent(created.token));
      this.shareRefresh.update(value => value + 1);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not create a share link.'));
    } finally {
      this.sharing.set(false);
    }
  }

  protected async copyShareUrl(): Promise<void> {
    if (!this.shareUrl()) return;
    try {
      await navigator.clipboard.writeText(this.shareUrl());
      this.shareCopied.set(true);
    } catch {
      this.error.set('Could not copy the link. Select and copy it from the field.');
    }
  }

  protected async openCreatedVariant(name: string): Promise<void> {
    try {
      this.variants.set(await this.api.get<Variant[]>('/api/projects/' + this.project.id + '/variants'));
      await this.switchVariant(name);
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not open the new variant.'));
    }
  }

  protected libraryChanged(): void {
    this.libraryRefresh.update(value => value + 1);
  }

  protected get selectedDiffLines(): { content: string; type: string }[] {
    return this.diffLines.map(content => ({ content, type: this.diffClass(content) }));
  }

  protected togglePreview(): void {
    this.previewOpen.update(open => !open);
    this.searchOpen.set(false);
    this.accountOpen.set(false);
  }

  protected selectPanel(panel: EditorPanel): void {
    this.previewOpen.set(false);
    this.searchOpen.set(false);
    this.accountOpen.set(false);
    this.panel.set(panel);
  }

  protected jumpToSection(section: string): void {
    const position = this.source().indexOf('\\section{' + section + '}');
    if (position >= 0) this.latexEditor?.reveal(position);
  }

  protected findInSource(): void {
    const query = this.searchQuery().trim();
    if (!query) return;
    const position = this.source().toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
    if (position < 0) {
      this.error.set('No matching text in this variant.');
      return;
    }
    this.error.set('');
    this.selectPanel('editor');
    requestAnimationFrame(() => this.latexEditor?.reveal(position));
  }

  @HostListener('document:keydown', ['$event'])
  protected handleShortcut(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (!this.mobileHeader?.openSearchIfVisible()) this.searchOpen.set(true);
    }
    if (event.key === 'Escape') {
      this.searchOpen.set(false);
      this.accountOpen.set(false);
    }
  }

  protected async restore(version: Version): Promise<void> {
    if (this.busy()) return;
    if (!window.confirm('Restore “' + version.message + '”? This creates a new saved version and keeps the current history.')) return;
    this.busy.set(true);
    this.error.set('');
    this.success.set('');
    try {
      const restored = await this.api.post<Version>('/api/projects/' + this.project.id + '/versions/' + version.id + '/restore', {
        branch: this.variant(),
        idempotencyKey: crypto.randomUUID(),
        expectedHead: this.currentHead,
      });
      this.source.set(restored.content);
      this.savedSource.set(restored.content);
      this.compileGeneration++;
      window.clearTimeout(this.pollTimer);
      this.compileJob.set(null);
      await this.loadSavedPreview(restored.content);
      await this.refreshHistory();
      this.showSuccess('Earlier version restored as a new saved version.');
      this.selectPanel('editor');
    } catch (reason) {
      this.error.set(this.message(reason, 'Could not restore that version.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async compile(): Promise<void> {
    if (!this.source().trim() || this.busy() || this.isCompiling) return;
    const generation = ++this.compileGeneration;
    this.previewGeneration++;
    const compileSource = this.source();
    this.busy.set(true);
    this.error.set('');
    this.success.set('');
    try {
      const job = await this.api.post<CompileJob>('/api/compiles', { source: compileSource, engine: 'PDFLATEX', projectId: this.project.id });
      if (generation !== this.compileGeneration) return;
      this.compileJob.set(job);
      this.busy.set(false);
      if (job.state === 'SUCCEEDED') await this.loadPdf(job, generation, compileSource);
      else if (!['FAILED', 'TIMED_OUT'].includes(job.state)) void this.poll(job.id, generation, compileSource);
    } catch (reason) {
      if (generation === this.compileGeneration) this.error.set(this.message(reason, 'Could not queue the PDF compile.'));
      this.busy.set(false);
    }
  }

  private async poll(id: string, generation: number, compiledSource: string): Promise<void> {
    if (generation !== this.compileGeneration || this.destroyed) return;
    this.pollTimer = window.setTimeout(async () => {
      try {
        const job = await this.api.get<CompileJob>('/api/compiles/' + id);
        if (generation !== this.compileGeneration || this.destroyed) return;
        this.compileJob.set(job);
        if (job.state === 'SUCCEEDED') await this.loadPdf(job, generation, compiledSource);
        else if (['FAILED', 'TIMED_OUT'].includes(job.state)) this.error.set(job.message);
        else void this.poll(id, generation, compiledSource);
      } catch (reason) {
        if (generation === this.compileGeneration) this.error.set(this.message(reason, 'Could not check compile status.'));
      }
    }, 1000);
  }

  private async loadPdf(job: CompileJob, generation: number, compiledSource: string): Promise<void> {
    try {
      const data = await this.api.getBlob('/api/compiles/' + job.id + '/pdf');
      if (!data) throw new Error('The compiled PDF is unavailable.');
      if (generation === this.compileGeneration && !this.destroyed) {
        this.previewGeneration++;
        this.pdfData.set(data);
        this.previewSource.set(compiledSource);
      }
    } catch (reason) {
      if (generation === this.compileGeneration) this.error.set(this.message(reason, 'The PDF is ready but could not be loaded.'));
    }
  }

  private async loadSavedPreview(content: string): Promise<void> {
    const generation = ++this.previewGeneration;
    const projectId = this.project.id;
    try {
      const hash = await this.sha256(content);
      const path = '/api/projects/' + projectId + '/preview';
      const exact = await this.api.getBlob(path + '?sourceHash=' + hash);
      const data = exact ?? await this.api.getBlob(path);
      if (generation !== this.previewGeneration || projectId !== this.project.id || this.destroyed) return;
      this.pdfData.set(data);
      this.previewSource.set(exact ? content : null);
    } catch {
      if (generation !== this.previewGeneration || projectId !== this.project.id || this.destroyed) return;
      this.pdfData.set(null);
      this.previewSource.set(null);
      this.error.set('Could not load the saved PDF. Try compiling again.');
    }
  }

  private async sha256(content: string): Promise<string> {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  protected get previewLabel(): string {
    if (this.loading()) return 'Loading';
    if (this.isCompiling) return 'Building';
    const state = this.compileJob()?.state;
    if (state === 'FAILED' || state === 'TIMED_OUT') return 'Failed';
    if (!this.pdfData()) return 'No preview';
    return this.previewSource() === this.source() ? 'Up to date' : 'Out of date';
  }

  protected get previewTitle(): string {
    if (this.previewLabel === 'Failed') return 'The latest compile failed. The displayed PDF is the last successful preview.';
    if (this.previewLabel === 'Out of date') return 'This PDF was compiled from different source text.';
    if (this.previewLabel === 'Building') return 'A new PDF is being compiled. The previous preview stays visible.';
    return this.previewLabel;
  }

  private async refreshHistory(): Promise<void> {
    const [variants, history] = await Promise.all([
      this.api.get<Variant[]>('/api/projects/' + this.project.id + '/variants'),
      this.api.get<Version[]>('/api/projects/' + this.project.id + '/variants/' + encodeURIComponent(this.variant()) + '/versions'),
    ]);
    this.variants.set(variants);
    this.versions.set(history);
    this.resetComparison(history);
  }

  private resetComparison(history: Version[]): void {
    this.compareBefore.set(history[1]?.id || '');
    this.compareAfter.set(history[0]?.id || '');
    this.versionDiff.set(null);
  }

  protected goBack(): void {
    if (this.changed && !window.confirm('This draft has unsaved changes. Leave the editor?')) return;
    this.back.emit();
  }

  protected beginResize(event: PointerEvent): void {
    if (event.button !== 0 || window.matchMedia('(max-width: 760px)').matches) return;
    event.preventDefault();
    const move = (pointer: PointerEvent): void => {
      this.panelRatio.set(Math.max(28, Math.min(70, (pointer.clientX / window.innerWidth) * 100)));
    };
    const stop = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop, { once: true });
    window.addEventListener('pointercancel', stop, { once: true });
  }

  private message(reason: unknown, fallback: string): string {
    return reason instanceof Error ? reason.message : fallback;
  }

  protected dismissError(): void {
    this.error.set('');
  }

  protected dismissSuccess(): void {
    window.clearTimeout(this.successTimer);
    this.success.set('');
  }

  private showSuccess(message: string): void {
    window.clearTimeout(this.successTimer);
    this.success.set(message);
    this.successTimer = window.setTimeout(() => {
      if (this.success() === message) this.success.set('');
    }, 4200);
  }
}
