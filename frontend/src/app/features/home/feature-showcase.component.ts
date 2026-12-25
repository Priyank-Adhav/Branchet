import { Component, input, output } from '@angular/core';

import { VariantExampleComponent } from './variant-example.component';

type ShowcaseView = 'variants' | 'history' | 'compare' | 'assistant';

@Component({
  selector: 'app-feature-showcase',
  standalone: true,
  imports: [VariantExampleComponent],
  templateUrl: './feature-showcase.component.html',
  styleUrl: './feature-showcase.component.scss',
})
export class FeatureShowcaseComponent {
  readonly showcaseView = input<ShowcaseView>('variants');
  readonly showcaseViewChange = output<ShowcaseView>();

  protected showComparison(tab: HTMLButtonElement): void {
    this.selectShowcase('compare');
    tab.focus({ preventScroll: true });
    tab.scrollIntoView({ block: 'center' });
  }

  protected selectShowcase(view: ShowcaseView): void {
    this.showcaseViewChange.emit(view);
  }
}
