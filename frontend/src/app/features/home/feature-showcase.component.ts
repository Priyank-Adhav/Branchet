import { Component, input, output } from '@angular/core';

type ShowcaseView = 'variants' | 'history' | 'compare' | 'assistant';

@Component({
  selector: 'app-feature-showcase',
  standalone: true,
  templateUrl: './feature-showcase.component.html',
  styleUrl: './feature-showcase.component.scss',
})
export class FeatureShowcaseComponent {
  readonly showcaseView = input<ShowcaseView>('variants');
  readonly showcaseViewChange = output<ShowcaseView>();

  protected selectShowcase(view: ShowcaseView): void {
    this.showcaseViewChange.emit(view);
  }
}
