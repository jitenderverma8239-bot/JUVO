import { AfterViewInit, Component, ElementRef, input, NgZone, OnDestroy } from '@angular/core';

export type PreviewKind = 'workspace' | 'finance' | 'learning';

@Component({
  selector: 'app-product-preview',
  templateUrl: './product-preview.html',
  styleUrl: './product-preview.css',
})
export class ProductPreview implements AfterViewInit, OnDestroy {
  readonly kind = input.required<PreviewKind>();
  readonly floating = input(false);
  readonly compact = input(false);
  readonly layers = ['left', 'right', 'center'] as const;
  private observer?: IntersectionObserver;
  private motion?: MediaQueryList;
  private frame = 0;
  private listening = false;
  private revealed = false;

  private readonly queue = () => {
    if (this.frame) return;
    this.frame = window.requestAnimationFrame(() => {
      this.frame = 0;
      if (!this.motion?.matches) this.updateParallax();
    });
  };

  private readonly motionChanged = () => this.syncMotion();

  constructor(private readonly host: ElementRef<HTMLElement>, private readonly zone: NgZone) {}

  ngAfterViewInit(): void {
    if (!('IntersectionObserver' in window)) return;
    this.motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.zone.runOutsideAngular(() => {
      this.motion?.addEventListener('change', this.motionChanged);
      this.observer = new IntersectionObserver(([entry]) => {
        if (this.motion?.matches) return;
        if (entry.isIntersecting) {
          this.revealed = true;
          this.host.nativeElement.classList.add('is-visible');
          this.start();
        } else {
          this.stop();
        }
      }, { threshold: .12, rootMargin: '0px 0px -5% 0px' });
      this.syncMotion();
      this.observer.observe(this.host.nativeElement);
    });
  }

  private syncMotion(): void {
    const element = this.host.nativeElement;
    if (this.motion?.matches) {
      this.stop();
      element.classList.remove('is-armed', 'is-visible');
      element.style.removeProperty('--preview-parallax');
    } else {
      element.classList.add('is-armed');
      if (this.revealed) element.classList.add('is-visible');
    }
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
    window.cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private updateParallax(): void {
    const rect = this.host.nativeElement.getBoundingClientRect();
    const distance = (window.innerHeight / 2 - (rect.top + rect.height / 2)) / window.innerHeight;
    const offset = Math.max(-1, Math.min(1, distance * 2)) * -8;
    this.host.nativeElement.style.setProperty('--preview-parallax', offset.toFixed(2) + 'px');
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.stop();
    this.motion?.removeEventListener('change', this.motionChanged);
  }
}
