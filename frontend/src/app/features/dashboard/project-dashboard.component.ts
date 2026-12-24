import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { Project, ProjectCardData } from '../../core/workspace/workspace.models';
import { SharingDashboardComponent } from './sharing-dashboard.component';

@Component({
  selector: 'app-project-dashboard',
  standalone: true,
  imports: [DatePipe, SharingDashboardComponent],
  templateUrl: './project-dashboard.component.html',
  styleUrl: './project-dashboard.component.scss',
})
export class ProjectDashboardComponent {
  @Input() cards: ProjectCardData[] = [];
  @Input() loading = false;
  @Input() busy = false;
  @Input() error = '';
  @Output() openProject = new EventEmitter<Project>();
  @Output() createProject = new EventEmitter<string>();

  protected readonly createFormOpen = signal(false);
  protected readonly projectName = signal('');

  get totalVariants(): number {
    return this.cards.reduce((total, card) => total + card.variantCount, 0);
  }

  get totalVersions(): number {
    return this.cards.reduce((total, card) => total + card.versionCount, 0);
  }

  get latestSaveLabel(): string {
    const latest = this.cards
      .map(card => card.latestVersion)
      .filter((version): version is NonNullable<typeof version> => version !== null)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];
    return latest ? new Date(latest.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Nothing saved yet';
  }

  protected submitProject(event: Event): void {
    event.preventDefault();
    const name = this.projectName().trim();
    if (!name || this.busy) return;
    this.createProject.emit(name);
  }

  protected cancelCreate(): void {
    this.createFormOpen.set(false);
    this.projectName.set('');
  }
}
