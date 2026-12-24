import { Injectable, NgZone, OnDestroy, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class OpeningSequenceService implements OnDestroy {
  readonly revealing = signal(false);
  readonly ready = signal(false);
  private splash?: HTMLElement;
  private timer = 0;
  private frame = 0;
  private motion?: MediaQueryList;
  private started = false;
  private readonly skip = () => this.finish();
  private readonly onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') this.finish();
  };
  private readonly onMotion = () => {
    if (this.motion?.matches) this.finish();
  };

  constructor(private readonly zone: NgZone) {}

  start(): void {
    if (this.started) return;
    this.started = true;
    this.splash = document.getElementById('juvo-splash') ?? undefined;
    this.motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!this.splash || this.motion?.matches) {
      this.finish();
      return;
    }
    this.zone.runOutsideAngular(() => {
      document.querySelector('app-root')?.setAttribute('inert', '');
      this.splash?.querySelector('.intro-skip')?.addEventListener('click', this.skip);
      window.addEventListener('keydown', this.onKey);
      this.motion?.addEventListener('change', this.onMotion);
      this.frame = window.requestAnimationFrame(() => {
        this.timer = window.setTimeout(() => {
          this.revealing.set(true);
          this.splash?.classList.add('is-opening');
          this.timer = window.setTimeout(() => this.finish(), 1100);
        }, 700);
      });
    });
  }

  private finish(): void {
    this.revealing.set(false);
    this.ready.set(true);
    window.clearTimeout(this.timer);
    window.cancelAnimationFrame?.(this.frame);
    this.splash?.querySelector('.intro-skip')?.removeEventListener('click', this.skip);
    window.removeEventListener('keydown', this.onKey);
    this.motion?.removeEventListener('change', this.onMotion);
    this.splash?.remove();
    this.splash = undefined;
    document.querySelector('app-root')?.removeAttribute('inert');
    document.documentElement.classList.add('intro-ready');
  }

  ngOnDestroy(): void { this.finish(); }
}
