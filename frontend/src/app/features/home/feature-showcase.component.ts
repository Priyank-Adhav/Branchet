import { Component, ElementRef, computed, effect, model, signal, viewChild } from '@angular/core';

const clips = [
  {
    id: 'variants', label: 'Variants',
    description: 'Switch between backend and ML resumes. Each keeps its own edits.',
    icon: 'M6 3v12m3 3a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM6 15c0-6 12-1 12-7m3-3a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  },
  {
    id: 'history', label: 'History',
    description: 'Compare two versions and restore an earlier draft without losing later edits.',
    icon: 'M3 4v5h5M3 9a9 9 0 1 1 .5 7M12 7v5l3 2',
  },
  {
    id: 'assistant', label: 'AI chat',
    description: 'Ask your model to tailor a resume, then review the changes before saving.',
    icon: 'M10 4Q11 12 18 13Q11 14 10 22Q9 14 2 13Q9 12 10 4ZM19 2v6m-3-3h6',
  },
  {
    id: 'sharing', label: 'Sharing',
    description: 'Share a read-only PDF, check how often it’s opened and revoke access anytime.',
    icon: 'M9 15l6-6M8 11l-3 3a4 4 0 0 0 5 6l4-4M16 13l3-3a4 4 0 0 0-5-6l-4 4',
  },
] as const;

export type ShowcaseView = typeof clips[number]['id'];

@Component({
  selector: 'app-feature-showcase',
  templateUrl: './feature-showcase.component.html',
  styleUrl: './feature-showcase.component.scss',
})
export class FeatureShowcaseComponent {
  readonly showcaseView = model<ShowcaseView>('variants');
  protected readonly clips = clips;
  protected readonly current = computed(() => clips.find(clip => clip.id === this.showcaseView())!);
  private readonly player = viewChild.required<ElementRef<HTMLVideoElement>>('player');
  private readonly visible = signal(false);
  private readonly foreground = signal(!document.hidden);
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  private readonly enabled = signal(!this.motion.matches && !this.connection?.saveData);
  protected readonly playing = signal(false);
  protected readonly failed = signal(false);
  protected readonly progress = signal(0);

  constructor() {
    effect(onCleanup => {
      const video = this.player().nativeElement;
      const observer = new IntersectionObserver(([entry]) => {
        this.visible.set(entry.intersectionRatio >= 0.3);
      }, { threshold: 0.3 });
      observer.observe(video);
      const visibility = () => this.foreground.set(!document.hidden);
      const motion = () => { if (this.motion.matches) this.enabled.set(false); };
      document.addEventListener('visibilitychange', visibility);
      this.motion.addEventListener('change', motion);
      onCleanup(() => {
        observer.disconnect();
        document.removeEventListener('visibilitychange', visibility);
        this.motion.removeEventListener('change', motion);
      });
    });

    effect(() => {
      const video = this.player().nativeElement;
      const id = this.showcaseView();
      video.poster = '/assets/showcase/' + id + '.webp';
      video.removeAttribute('src');
      video.load();
      this.playing.set(false);
      this.progress.set(0);
      this.failed.set(false);
    });

    effect(() => {
      const video = this.player().nativeElement;
      if (this.enabled() && this.visible() && this.foreground()) {
        this.play(video, this.showcaseView());
      } else {
        video.pause();
      }
    });
  }

  protected toggle(video: HTMLVideoElement): void {
    this.enabled.set(video.paused);
    if (video.paused) this.play(video, this.showcaseView());
    else video.pause();
  }

  private play(video: HTMLVideoElement, id: ShowcaseView): void {
    if (!video.paused) return;
    if (!video.hasAttribute('src')) video.src = '/assets/showcase/' + id + '.mp4';
    video.muted = true;
    video.play().catch(error => {
      // Switching clips or scrolling away can interrupt a pending play request.
      if (error.name === 'AbortError' || id !== this.showcaseView()) return;
      this.enabled.set(false);
      if (video.error) this.failed.set(true);
    });
  }

  protected expand(video: HTMLVideoElement & { webkitEnterFullscreen?: () => void }): void {
    if (video.requestFullscreen) void video.requestFullscreen().catch(() => video.webkitEnterFullscreen?.());
    else video.webkitEnterFullscreen?.();
  }
}
