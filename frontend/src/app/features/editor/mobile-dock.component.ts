import { Component, computed, input, output, signal } from '@angular/core';

const tabs = [
  { id: 'editor', label: 'Editor', path: 'm8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16' },
  { id: 'pdf', label: 'PDF', path: 'M6 2.5h8L19 8v13.5H5V2.5h1M14 3v5h5M9 12h6m-6 4h4' },
  { id: 'ai-chat', label: 'AI chat', path: 'M21 11.5a9 8.5 0 0 1-9 8.5 10 10 0 0 1-4-.9L3 21l1.4-5A8.5 8.5 0 0 1 12 3a9 8.5 0 0 1 9 8.5ZM8 10h8m-8 4h5' },
  { id: 'history', label: 'History', path: 'M3 5v5h5M3.5 10a9 9 0 1 1 1 7M12 7v5l3.5 2' },
] as const;

const tools = [
  { id: 'job-match', label: 'Job match', path: 'M3 7h18v13H3zM9 7V4h6v3M3 12q9 4 18 0M12 13v3' },
  { id: 'ats', label: 'ATS check', path: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0m4 0 3 3 5-6' },
  { id: 'library', label: 'Library', path: 'M3 4h4v16H3zM10 4h3v16h-3zM16 5l3-1 3 15-3 1z' },
  { id: 'sharing', label: 'Sharing', path: 'M12 15V2m-4 4 4-4 4 4M6 10H4v11h16V10h-2' },
] as const;

export type EditorPanel = Exclude<(typeof tabs)[number]['id'], 'pdf'> | (typeof tools)[number]['id'];

@Component({
  selector: 'app-mobile-dock',
  standalone: true,
  templateUrl: './mobile-dock.component.html',
  styleUrl: './mobile-dock.component.scss',
})
export class MobileDockComponent {
  readonly panel = input.required<EditorPanel>();
  readonly preview = input.required<boolean>();
  readonly building = input.required<boolean>();
  readonly choose = output<EditorPanel>();
  readonly togglePdf = output<void>();

  protected readonly tabs = tabs;
  protected readonly tools = tools;
  protected readonly expanded = signal(false);
  protected readonly active = computed(() => this.preview() ? 'pdf' : this.panel());
  private readonly currentIndex = computed(() => {
    const index = tabs.findIndex(tab => tab.id === this.active());
    return index < 0 ? tabs.length : index;
  });
  protected readonly dragPosition = signal<number | null>(null);
  protected readonly position = computed(() => this.dragPosition() ?? (this.expanded() ? tabs.length : this.currentIndex()));
  protected readonly highlighted = computed(() => Math.round(this.position()));
  private drag?: { pointerId: number; startX: number; startY: number; index: number; width: number };
  private suppressClick = false;

  protected startDrag(event: PointerEvent): void {
    if (!event.isPrimary || event.button !== 0 || this.drag) return;
    this.suppressClick = false;
    const button = (event.target as Element).closest('button');
    if (!button) return;
    const { width } = button.getBoundingClientRect();
    const index = Number(button.dataset['index']);
    // Keep the grab point stable when picking up the active pill off-center.
    const startX = event.clientX;
    this.drag = { pointerId: event.pointerId, startX, startY: event.clientY, index, width };
    button.setPointerCapture(event.pointerId);
  }

  protected moveDrag(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (this.dragPosition() === null) {
      if (Math.abs(event.clientX - drag.startX) < 6) return;
      this.suppressClick = true;
      this.expanded.set(false);
    }
    const next = drag.index + (event.clientX - drag.startX) / drag.width;
    this.dragPosition.set(Math.max(0, Math.min(tabs.length, next)));
  }

  protected endDrag(event: PointerEvent, cancelled = false): void {
    const drag = this.drag;
    if (!drag || drag.pointerId !== event.pointerId) return;
    this.drag = undefined;
    const index = this.highlighted();
    const moved = this.dragPosition() !== null;
    this.dragPosition.set(null);
    if (!moved || cancelled || Math.abs(event.clientY - drag.startY) > 70) return;
    if (index === tabs.length) this.expanded.set(true);
    else if (index !== this.currentIndex()) this.select(tabs[index].id);
  }

  protected tap(event: MouseEvent, id: EditorPanel | 'pdf' | 'more'): void {
    // Browsers can dispatch a click on the captured button after pointerup.
    if (this.suppressClick && event.detail !== 0) return;
    if (id === 'more') this.expanded.update(open => !open);
    else this.select(id);
  }

  protected select(id: EditorPanel | 'pdf'): void {
    this.expanded.set(false);
    if (id === 'pdf') this.togglePdf.emit();
    else this.choose.emit(id);
  }
}
