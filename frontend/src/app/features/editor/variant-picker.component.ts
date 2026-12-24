import { Component, ElementRef, EventEmitter, HostListener, Input, Output, ViewChild, signal } from '@angular/core';
import { Variant } from '../../core/workspace/workspace.models';

@Component({
  selector: 'app-variant-picker',
  standalone: true,
  templateUrl: './variant-picker.component.html',
  styleUrl: './variant-picker.component.scss',
})
export class VariantPickerComponent {
  @Input() variants: Variant[] = [];
  @Input() selected = 'main';
  @Input() disabled = false;
  @Output() selectedChange = new EventEmitter<string>();
  @ViewChild('pickerRoot') private pickerRoot?: ElementRef<HTMLElement>;

  protected readonly open = signal(false);

  protected choose(name: string): void {
    this.open.set(false);
    if (name !== this.selected) this.selectedChange.emit(name);
  }

  @HostListener('document:pointerdown', ['$event'])
  protected closeOnOutsideClick(event: PointerEvent): void {
    if (this.open() && !this.pickerRoot?.nativeElement.contains(event.target as Node)) this.open.set(false);
  }

  @HostListener('document:keydown.escape')
  protected closeOnEscape(): void {
    this.open.set(false);
  }
}
