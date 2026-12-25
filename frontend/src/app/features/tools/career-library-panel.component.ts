import { Component, EventEmitter, OnInit, Output, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiClient } from '../../core/api/api-client.service';
import { CareerEntry } from '../../core/workspace/workspace.models';

const CATEGORIES = ['EXPERIENCE', 'PROJECT', 'EDUCATION', 'SKILL', 'ACHIEVEMENT', 'CERTIFICATION', 'OTHER'];

@Component({
  selector: 'app-career-library-panel',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './career-library-panel.component.html',
  styleUrl: './career-library-panel.component.scss',
})
export class CareerLibraryPanelComponent implements OnInit {
  @Output() changed = new EventEmitter<void>();

  private readonly api = inject(ApiClient);
  protected readonly categories = CATEGORIES;
  protected readonly entries = signal<CareerEntry[]>([]);
  protected readonly category = signal('EXPERIENCE');
  protected readonly title = signal('');
  protected readonly content = signal('');
  protected readonly adding = signal(false);
  protected readonly editingId = signal('');
  protected readonly search = signal('');
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  get filteredEntries(): CareerEntry[] {
    const query = this.search().trim().toLocaleLowerCase();
    return this.entries().filter(entry => !query || (entry.title + ' ' + entry.content + ' ' + entry.category).toLocaleLowerCase().includes(query));
  }

  ngOnInit(): void { void this.load(); }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    try { this.entries.set(await this.api.get<CareerEntry[]>('/api/career-library')); }
    catch (reason) { this.error.set(this.message(reason, 'Could not load your Career Library.')); }
    finally { this.loading.set(false); }
  }

  protected edit(entry: CareerEntry): void {
    this.editingId.set(entry.id);
    this.category.set(entry.category);
    this.title.set(entry.title);
    this.content.set(entry.content);
  }

  protected reset(): void {
    this.adding.set(false);
    this.editingId.set('');
    this.category.set('EXPERIENCE');
    this.title.set('');
    this.content.set('');
  }

  protected async save(): Promise<void> {
    if (!this.title().trim() || !this.content().trim() || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const id = this.editingId();
    try {
      const path = id ? '/api/career-library/' + id : '/api/career-library';
      const saved = id
        ? await this.api.put<CareerEntry>(path, { category: this.category(), title: this.title(), content: this.content() })
        : await this.api.post<CareerEntry>(path, { category: this.category(), title: this.title(), content: this.content() });
      this.entries.set([saved, ...this.entries().filter(item => item.id !== saved.id)].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
      this.reset();
      this.changed.emit();
    } catch (reason) { this.error.set(this.message(reason, 'Could not save this library item.')); }
    finally { this.busy.set(false); }
  }

  protected async remove(entry: CareerEntry): Promise<void> {
    if (this.busy() || !window.confirm('Delete “' + entry.title + '” from your Career Library?')) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.delete('/api/career-library/' + entry.id);
      this.entries.set(this.entries().filter(item => item.id !== entry.id));
      if (this.editingId() === entry.id) this.reset();
      this.changed.emit();
    } catch (reason) { this.error.set(this.message(reason, 'Could not delete this library item.')); }
    finally { this.busy.set(false); }
  }

  private message(reason: unknown, fallback: string): string { return reason instanceof Error ? reason.message : fallback; }
}
