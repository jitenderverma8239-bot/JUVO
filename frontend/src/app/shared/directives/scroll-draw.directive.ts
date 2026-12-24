import { AfterViewInit, Directive, ElementRef, input, OnDestroy } from '@angular/core';

@Directive({
  selector: '[scrollDraw]',
  standalone: true
})
export class ScrollDrawDirective implements AfterViewInit, OnDestroy {
  readonly drawFullHeight = input(false);
  private observer?: IntersectionObserver;
  private frame = 0;
  private active = false;
  private path?: SVGPathElement;
  private marker?: SVGCircleElement;
  private length = 0;
  private labels: HTMLElement[] = [];
  private readonly labelStops = new Map<HTMLElement, number>();
  private readonly mobile = window.matchMedia?.('(max-width: 680px)');
  private readonly motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  private readonly queue = () => {
    if (!this.frame) this.frame = window.requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  };
  private readonly motionChanged = () => {
    if (this.motion?.matches) this.reset();
    else this.queue();
  };

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
    const element = this.host.nativeElement;
    this.labels = Array.from(element.querySelectorAll<HTMLElement>('[data-stop]'));
    this.selectPath();
    if (!this.path || !('IntersectionObserver' in window)) return;
    this.motion?.addEventListener('change', this.motionChanged);
    this.observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) this.start();
      else {
        this.update();
        this.stop();
      }
    }, { rootMargin: '100% 0px' });
    this.observer.observe(element);
    this.update();
  }

  private selectPath(): void {
    const element = this.host.nativeElement;
    const variant = this.mobile?.matches ? '.journey-mobile .journey-stroke' : '.journey-desktop .journey-stroke';
    const path = element.querySelector<SVGPathElement>(variant)
      ?? element.querySelector<SVGPathElement>('.journey-stroke')
      ?? undefined;
    if (path === this.path) return;
    this.path = path;
    this.marker = path?.ownerSVGElement?.querySelector<SVGCircleElement>('.journey-marker') ?? undefined;
    this.length = path?.getTotalLength?.() ?? 0;
    this.labelStops.clear();
    if (!path || !this.length) return;
    for (const label of this.labels) {
      const x = Number(this.mobile?.matches ? label.dataset['mobileX'] : label.dataset['x']);
      const y = Number(this.mobile?.matches ? label.dataset['mobileY'] : label.dataset['y']);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      let closest = 0;
      let distance = Infinity;
      const squaredDistance = (length: number) => {
        const point = path.getPointAtLength(length);
        return (point.x - x) ** 2 + (point.y - y) ** 2;
      };
      for (let i = 0; i <= 240; i++) {
        const length = this.length * i / 240;
        const candidate = squaredDistance(length);
        if (candidate < distance) { distance = candidate; closest = length; }
      }
      let low = Math.max(0, closest - this.length / 240);
      let high = Math.min(this.length, closest + this.length / 240);
      for (let i = 0; i < 12; i++) {
        const a = low + (high - low) / 3;
        const b = high - (high - low) / 3;
        if (squaredDistance(a) < squaredDistance(b)) high = b;
        else low = a;
      }
      this.labelStops.set(label, (low + high) / (2 * this.length));
    }
  }

  private start(): void {
    if (this.active) return;
    this.active = true;
    window.addEventListener('scroll', this.queue, { passive: true });
    window.addEventListener('resize', this.queue, { passive: true });
    this.queue();
  }

  private stop(): void {
    this.active = false;
    window.removeEventListener('scroll', this.queue);
    window.removeEventListener('resize', this.queue);
  }

  private update(): void {
    this.selectPath();
    if (!this.path || !this.length) return;
    if (this.motion?.matches) { this.reset(); return; }
    const element = this.host.nativeElement;
    const rect = element.getBoundingClientRect();
    const viewport = window.innerHeight;
    const rawProgress = this.drawFullHeight()
      ? (viewport - rect.top) / Math.max(1, rect.height)
      : (viewport * .85 - rect.top) / (rect.height + viewport * .15);
    const progress = Math.max(0, Math.min(1, rawProgress));
    element.style.setProperty('--draw-offset', String(1 - progress));
    if (this.marker) {
      const point = this.path.getPointAtLength(this.length * progress);
      this.marker.setAttribute('cx', String(point.x));
      this.marker.setAttribute('cy', String(point.y));
      this.marker.style.opacity = progress > 0 && progress < 1 ? '1' : '0';
    }
    this.labels.forEach(label => {
      const pointStop = this.labelStops.get(label);
      if (pointStop !== undefined) {
        label.style.opacity = String(Math.max(0, Math.min(1, (progress - pointStop) / .035)));
        return;
      }
      const stop = Number((!this.mobile?.matches && label.dataset['stopDesktop']) || label.dataset['stop']);
      label.style.opacity = String(Math.max(0, Math.min(1, (progress - stop + .07) / .12)));
    });
  }

  private reset(): void {
    const element = this.host.nativeElement;
    element.style.removeProperty('--draw-offset');
    this.marker?.style.setProperty('opacity', '0');
    this.labels.forEach(label => label.style.removeProperty('opacity'));
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.stop();
    window.cancelAnimationFrame(this.frame);
    this.motion?.removeEventListener('change', this.motionChanged);
  }
}
