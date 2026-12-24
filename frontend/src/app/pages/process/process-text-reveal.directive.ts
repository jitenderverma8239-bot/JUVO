import { AfterViewInit, Directive, ElementRef, NgZone, OnDestroy } from '@angular/core';

@Directive({ selector: '[processTextReveal]', standalone: true })
export class ProcessTextRevealDirective implements AfterViewInit, OnDestroy {
  private observer?: IntersectionObserver;
  private motion?: MediaQueryList;
  private steps: HTMLElement[] = [];
  private frame = 0;
  private listening = false;

  private readonly queue = () => {
    if (this.frame) return;
    this.frame = window.requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  };

  private readonly motionChanged = () => {
    if (this.motion?.matches) {
      this.stop();
      this.reset();
    } else {
      this.update();
      if (this.nearViewport()) this.start();
    }
  };

  constructor(private readonly host: ElementRef<HTMLElement>, private readonly zone: NgZone) {}

  ngAfterViewInit(): void {
    if (!('IntersectionObserver' in window)) return;
    this.steps = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>('.journey-stop'));
    this.motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.zone.runOutsideAngular(() => {
      this.motion?.addEventListener('change', this.motionChanged);
      this.update();
      this.observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !this.motion?.matches) this.start();
        else {
          this.update();
          this.stop();
        }
      }, { rootMargin: '100% 0px' });
      this.observer.observe(this.host.nativeElement);
    });
  }

  private nearViewport(): boolean {
    const rect = this.host.nativeElement.getBoundingClientRect();
    return rect.bottom > -window.innerHeight && rect.top < window.innerHeight * 2;
  }

  private start(): void {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener('scroll', this.queue, { passive: true });
    window.addEventListener('resize', this.queue, { passive: true });
    this.queue();
  }

  private stop(): void {
    this.listening = false;
    window.removeEventListener('scroll', this.queue);
    window.removeEventListener('resize', this.queue);
  }

  private update(): void {
    if (this.motion?.matches) {
      this.reset();
      return;
    }
    const viewport = window.innerHeight;
    const distance = Math.min(140, viewport * .18);
    const sectionTop = this.host.nativeElement.parentElement?.getBoundingClientRect().top ?? 0;
    const positions = this.steps.map(step => step.getBoundingClientRect().top);
    this.host.nativeElement.classList.add('is-scroll-linked');
    this.steps.forEach((step, index) => {
      const enteringStep = (viewport * .78 - positions[index]) / distance;
      const enteringSequence = (viewport * (.76 - index * .15) - sectionTop) / (viewport * .12);
      const raw = Math.max(0, Math.min(1, enteringStep, enteringSequence));
      const progress = raw * raw * (3 - 2 * raw);
      step.style.setProperty('--step-progress', String(progress));
      step.style.setProperty('--step-offset', (1 - progress) * 12 + 'px');
    });
  }

  private reset(): void {
    this.host.nativeElement.classList.remove('is-scroll-linked');
    this.steps.forEach(step => {
      step.style.removeProperty('--step-progress');
      step.style.removeProperty('--step-offset');
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.stop();
    window.cancelAnimationFrame(this.frame);
    this.motion?.removeEventListener('change', this.motionChanged);
    this.reset();
  }
}
