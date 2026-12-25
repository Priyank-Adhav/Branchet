import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FeatureShowcaseComponent, type ShowcaseView } from './feature-showcase.component';


@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, FeatureShowcaseComponent],
  templateUrl: './home-page.component.html',
  styleUrl: './home-page.component.scss',
})
export class HomePageComponent {
  protected readonly menuOpen = signal(false);
  protected readonly selectedShowcase = signal<ShowcaseView>('variants');

  protected openShowcase(view: ShowcaseView): void {
    this.selectedShowcase.set(view);
  }
}
