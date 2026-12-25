import { Component, ElementRef, inject, input, model, output, signal, viewChild } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme/theme.service';
import type { Variant } from '../../core/workspace/workspace.models';

type Sheet = 'actions' | 'variants' | 'create' | 'save' | 'search';

@Component({
  selector: 'app-mobile-header',
  standalone: true,
  host: { '(window:resize)': 'closeIfHidden()' },
  templateUrl: './mobile-header.component.html',
  styleUrl: './mobile-header.component.scss',
})
export class MobileHeaderComponent {
  readonly name = input.required<string>();
  readonly variant = input.required<string>();
  readonly variants = input.required<Variant[]>();
  readonly busy = input.required<boolean>();
  readonly canSave = input.required<boolean>();
  readonly canCompile = input.required<boolean>();
  readonly compiling = input.required<boolean>();
  readonly note = model.required<string>();
  readonly newName = model.required<string>();
  readonly query = model.required<string>();
  readonly home = output<void>();
  readonly save = output<void>();
  readonly compile = output<void>();
  readonly share = output<void>();
  readonly download = output<void>();
  readonly signOut = output<void>();
  readonly switchVariant = output<string>();
  readonly create = output<void>();
  readonly find = output<void>();

  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly page = signal<Sheet>('actions');
  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');
  private readonly host = inject(ElementRef<HTMLElement>);

  protected closeIfHidden(): void {
    const dialog = this.sheet().nativeElement;
    if (dialog.open && !this.host.nativeElement.offsetWidth) dialog.close();
  }

  openSearchIfVisible(): boolean {
    if (!this.host.nativeElement.offsetWidth) return false;
    this.open('search');
    return true;
  }

  protected open(page: Sheet): void {
    this.page.set(page);
    const dialog = this.sheet().nativeElement;
    dialog.showModal();
    requestAnimationFrame(() => {
      if (!dialog.open) return;
      dialog.scrollTop = 0;
      const input = dialog.querySelector('input');
      input?.focus();
      input?.select();
    });
  }
}
