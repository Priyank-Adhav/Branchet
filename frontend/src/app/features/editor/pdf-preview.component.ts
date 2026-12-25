import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, SimpleChanges, ViewChild, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

@Component({
  selector: 'app-pdf-preview',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './pdf-preview.component.html',
  styleUrl: './pdf-preview.component.scss',
})
export class PdfPreviewComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() data: Blob | null = null;
  @ViewChild('pages', { static: true }) private pagesElement!: ElementRef<HTMLDivElement>;

  @ViewChild('renderedPages', { static: true }) private renderedPages!: ElementRef<HTMLDivElement>;
  private renderedWidth = 0;

  protected readonly zoom = signal(1);
  protected readonly pageCount = signal(0);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  private documentTask: PDFDocumentLoadingTask | null = null;
  private pdf: PDFDocumentProxy | null = null;
  private readonly renderTasks: RenderTask[] = [];
  private resizeObserver: ResizeObserver | null = null;
  private generation = 0;
  private viewReady = false;
  private resizeTimer = 0;
  private renderGeneration = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] && this.viewReady) void this.loadPdf();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    const container = this.pagesElement.nativeElement;
    this.resizeObserver = new ResizeObserver(() => {
      window.clearTimeout(this.resizeTimer);
      if (!container.clientWidth || container.clientWidth === this.renderedWidth) return;
      this.resizeTimer = window.setTimeout(() => void this.renderPages(), 90);
    });
    this.resizeObserver.observe(container);
    if (this.data) void this.loadPdf();
  }

  ngOnDestroy(): void {
    this.generation++;
    this.renderGeneration++;
    window.clearTimeout(this.resizeTimer);
    this.resizeObserver?.disconnect();
    this.cancelRenderTasks();
    void this.documentTask?.destroy();
  }

  protected changeZoom(delta: number): void {
    this.zoom.set(Math.max(0.5, Math.min(2.5, Math.round((this.zoom() + delta) * 100) / 100)));
    void this.renderPages();
  }

  protected fitWidth(): void {
    this.zoom.set(1);
    void this.renderPages();
  }

  protected download(): void {
    if (!this.data) return;
    const url = URL.createObjectURL(this.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'resume.pdf';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private async loadPdf(): Promise<void> {
    const generation = ++this.generation;
    this.renderGeneration++;
    this.cancelRenderTasks();
    const previousTask = this.documentTask;
    this.documentTask = null;
    this.pdf = null;
    this.pageCount.set(0);
    this.renderedPages.nativeElement.replaceChildren();
    this.renderedWidth = 0;
    this.pagesElement.nativeElement.scrollTo(0, 0);
    await previousTask?.destroy();
    if (generation !== this.generation) return;
    this.zoom.set(1);
    this.error.set('');

    if (!this.data) {
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    try {
      const bytes = new Uint8Array(await this.data.arrayBuffer());
      if (generation !== this.generation) return;
      const pdfjs = await import('pdfjs-dist');
      if (generation !== this.generation) return;
      pdfjs.GlobalWorkerOptions.workerSrc = '/assets/pdfjs/pdf.worker.min.mjs';
      this.documentTask = pdfjs.getDocument({ data: bytes });
      const pdf = await this.documentTask.promise;
      if (generation !== this.generation) return;
      this.pdf = pdf;
      this.pageCount.set(this.pdf.numPages);
      await this.renderPages(generation);
    } catch (reason) {
      if (generation === this.generation) {
        this.error.set(reason instanceof Error ? reason.message : 'Could not open the PDF preview.');
        this.loading.set(false);
      }
    }
  }

  private async renderPages(expectedGeneration = this.generation): Promise<void> {
    const pdf = this.pdf;
    if (!pdf || expectedGeneration !== this.generation) return;
    const container = this.pagesElement.nativeElement;
    const availableWidth = container.clientWidth;
    if (!availableWidth) return;
    const previousWidth = this.renderedPages.nativeElement.querySelector('canvas')?.clientWidth;
    const scaleChange = previousWidth ? availableWidth * this.zoom() / previousWidth : 1;
    const scrollTop = container.scrollTop * scaleChange;
    const center = previousWidth && previousWidth > availableWidth
      ? (container.scrollLeft + availableWidth / 2) / previousWidth
      : 0.5;
    const scrollLeft = availableWidth * (center * this.zoom() - 0.5);
    let restoringPosition = true;
    const renderGeneration = ++this.renderGeneration;
    this.cancelRenderTasks();
    const pages = this.renderedPages.nativeElement;
    pages.replaceChildren();
    this.renderedWidth = availableWidth;
    this.error.set('');
    this.loading.set(true);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    try {
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        if (expectedGeneration !== this.generation || renderGeneration !== this.renderGeneration) return;
        const page = await pdf.getPage(pageNumber);
        if (renderGeneration !== this.renderGeneration) return;
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: availableWidth / base.width * this.zoom() });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        if (!context) throw new Error('This browser could not draw the PDF preview.');
        canvas.width = Math.floor(viewport.width * pixelRatio);
        canvas.height = Math.floor(viewport.height * pixelRatio);
        canvas.style.width = String(viewport.width) + 'px';
        canvas.style.height = String(viewport.height) + 'px';
        canvas.setAttribute('aria-label', 'PDF page ' + pageNumber + ' of ' + pdf.numPages);
        const frame = document.createElement('div');
        frame.className = 'pdf-page';
        frame.append(canvas);
        frame.style.flex = 'none';
        canvas.style.display = 'block';
        pages.append(frame);
        if (restoringPosition) {
          container.scrollTo(scrollLeft, scrollTop);
          restoringPosition = container.scrollTop + 1 < scrollTop;
        }
        const task = page.render({
          canvas,
          canvasContext: context,
          viewport,
          transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0],
        });
        this.renderTasks.push(task);
        await task.promise;
      }
      if (expectedGeneration === this.generation && renderGeneration === this.renderGeneration) this.loading.set(false);
    } catch (reason) {
      if (expectedGeneration === this.generation && renderGeneration === this.renderGeneration) {
        this.error.set(reason instanceof Error ? reason.message : 'Could not draw the PDF preview.');
        this.loading.set(false);
      }
    }
  }

  private cancelRenderTasks(): void {
    this.renderTasks.splice(0).forEach(task => task.cancel());
  }
}
