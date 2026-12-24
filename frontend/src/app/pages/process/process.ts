import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';

@Component({
  selector: 'app-process',
  templateUrl: './process.html',
  styleUrl: './process.css',
})
export class Process implements AfterViewInit, OnDestroy {
  @ViewChild('journeyMap') private map?: ElementRef<HTMLElement>;
  readonly steps = [
    { title: 'Idea', x: 850, y: 175 },
    { title: 'UI', x: 150, y: 385 },
    { title: 'UX', x: 800, y: 595 },
    { title: 'Development', x: 160, y: 805 },
    { title: 'SEO & Security', x: 850, y: 1020 },
    { title: 'Launch', x: 200, y: 1230 },
  ];
  private points: { x: number; y: number; progress: number }[] = [];
  private stroke?: SVGPathElement;
  private scrollStops: number[] = [];
  private labels: HTMLElement[] = [];
  private stops: number[] = [];
  private progress = 0;
  private target = 0;
  private frame = 0;
  private readonly motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  private readonly onScroll = () => {
    const map = this.map?.nativeElement;
    if (!map) return;
    const rect = map.getBoundingClientRect();
    const guide = window.innerHeight * .72;
    const fraction = Math.max(0, Math.min(1, (guide - rect.top) / Math.max(1, rect.height)));
    const index = this.scrollStops.findIndex(stop => stop >= fraction);
    if (fraction <= 0) this.target = 0;
    else if (index <= 0) this.target = 1;
    else {
      const lower = this.scrollStops[index - 1];
      const upper = this.scrollStops[index];
      const between = (fraction - lower) / Math.max(.000001, upper - lower);
      this.target = this.points[index - 1].progress + between / 900;
    }
    this.schedule();
  };
  private readonly onKey = (event: KeyboardEvent) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    this.target = event.key === 'Home' ? 0 : event.key === 'End' ? 1
      : Math.max(0, Math.min(1, this.target + (event.key === 'ArrowDown' ? .06 : -.06)));
    this.schedule();
  };

  ngAfterViewInit(): void {
    const map = this.map?.nativeElement;
    const path = map?.querySelector<SVGPathElement>('.journey-guide');
    if (!map || !path?.getTotalLength || !path.getPointAtLength) return;
    this.stroke = map.querySelector<SVGPathElement>('.journey-stroke') ?? undefined;
    const length = path.getTotalLength();
    this.points = Array.from({ length: 901 }, (_, i) => {
      const p = path.getPointAtLength(length * i / 900);
      return { x: p.x, y: p.y, progress: i / 900 };
    });
    let lowestY = 0;
    this.scrollStops = this.points.map(point => {
      lowestY = Math.max(lowestY, point.y);
      return .85 * lowestY / 1400 + .15 * point.progress;
    });
    this.labels = Array.from(map.querySelectorAll<HTMLElement>('.journey-point'));
    this.stops = this.steps.map(step => {
      let nearest = this.points[0];
      let distance = Infinity;
      for (const point of this.points) {
        const d = (point.x - step.x) ** 2 + (point.y - step.y) ** 2;
        if (d < distance) { distance = d; nearest = point; }
      }
      return nearest.progress;
    });
    map.classList.add('is-tracking');
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onScroll, { passive: true });
    map.addEventListener('keydown', this.onKey);
    this.paint();
    this.onScroll();
  }

  private schedule(): void {
    if (!this.frame) this.frame = window.requestAnimationFrame(this.tick);
  }

  private readonly tick = () => {
    this.frame = 0;
    const map = this.map?.nativeElement;
    if (!map) return;
    const difference = this.target - this.progress;
    this.progress = this.motion?.matches || Math.abs(difference) < .001
      ? this.target
      : this.progress + difference * .3;
    this.paint();
    if (this.progress !== this.target) this.schedule();
  };

  private paint(): void {
    if (this.stroke && this.points.length) {
      const position = this.progress * 900;
      const whole = Math.floor(position);
      const segment = this.points.slice(0, whole + 1);
      let d = segment.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(2) + ' ' + p.y.toFixed(2)).join(' ');
      if (whole < 900) {
        const a = this.points[whole];
        const b = this.points[whole + 1];
        const t = position - whole;
        d += ' L' + (a.x + (b.x - a.x) * t).toFixed(2) + ' ' + (a.y + (b.y - a.y) * t).toFixed(2);
      }
      this.stroke.setAttribute('d', d);
    }
    this.labels.forEach((label, i) => {
      const visibility = Math.max(0, Math.min(1, (this.progress - this.stops[i] + .005) / .005));
      label.style.opacity = String(visibility);
    });
    window.dispatchEvent(new CustomEvent('process-path-progress', { detail: this.progress }));
  }

  ngOnDestroy(): void {
    window.cancelAnimationFrame(this.frame);
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onScroll);
    this.map?.nativeElement.removeEventListener('keydown', this.onKey);
  }
}
