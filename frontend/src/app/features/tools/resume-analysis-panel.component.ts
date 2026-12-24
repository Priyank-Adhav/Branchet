import { Component, Input, OnChanges, SimpleChanges, inject, signal } from '@angular/core';
import { ApiClient } from '../../core/api/api-client.service';
import { AnalysisReport } from '../../core/workspace/workspace.models';

@Component({
  selector: 'app-resume-analysis-panel',
  standalone: true,
  templateUrl: './resume-analysis-panel.component.html',
  styleUrl: './resume-analysis-panel.component.scss',
})
export class ResumeAnalysisPanelComponent implements OnChanges {
  @Input({ required: true }) projectId = '';
  @Input({ required: true }) source = '';
  @Input() mode: 'job-match' | 'ats' = 'ats';

  private readonly api = inject(ApiClient);
  protected readonly jobDescription = signal('');
  protected readonly report = signal<AnalysisReport | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private generation = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['source'] && !changes['source'].firstChange) || (changes['mode'] && !changes['mode'].firstChange)) {
      this.generation++;
      this.report.set(null);
      this.busy.set(false);
    }
  }

  protected async analyze(): Promise<void> {
    const generation = ++this.generation;
    this.busy.set(true);
    this.error.set('');
    try {
      const report = await this.api.post<AnalysisReport>('/api/projects/' + this.projectId + '/analysis', {
        source: this.source,
        jobDescription: this.mode === 'job-match' ? this.jobDescription() : '',
      });
      if (generation === this.generation) this.report.set(report);
    } catch (reason) {
      if (generation === this.generation) this.error.set(reason instanceof Error ? reason.message : 'Could not analyze this resume.');
    } finally {
      if (generation === this.generation) this.busy.set(false);
    }
  }
}
