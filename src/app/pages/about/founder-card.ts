import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';

@Component({
  selector: 'app-founder-card',
  templateUrl: './founder-card.html',
  styleUrl: './founder-card.css',
})
export class FounderCard implements AfterViewInit, OnDestroy {
  @ViewChild('anchor') private anchor?: ElementRef<HTMLElement>;
  @ViewChild('pendulum') private pendulum?: ElementRef<HTMLElement>;
  private observer?: IntersectionObserver;
  private frame = 0;
  private angle = 0;
  private velocity = 0;
  private pull = 0;
  private dragging = false;
  private pointerId = -1;
  private startDirection = 0;
  private startDistance = 0;
  private startAngle = 0;
  private lastTime = 0;
  private lastAngle = 0;
  private readonly reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  constructor(private readonly zone: NgZone) {}

  ngAfterViewInit(): void {
    if (!this.anchor || this.reduced?.matches) return;
    this.zone.runOutsideAngular(() => {
      if (!('IntersectionObserver' in window)) return;
      this.observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          this.observer?.disconnect();
          if (!this.dragging) {
            this.angle = 12;
            this.velocity = -12;
            this.animate();
          }
        }
      }, { threshold: .35 });
      this.observer.observe(this.anchor!.nativeElement);
    });
  }

  private direction(x: number, y: number): { angle: number; distance: number } {
    const rect = this.anchor!.nativeElement.getBoundingClientRect();
    const dx = x - (rect.left + rect.width / 2);
    const dy = Math.max(15, y - rect.top);
    return { angle: Math.atan2(-dx, dy) * 180 / Math.PI, distance: Math.hypot(dx, dy) };
  }

  grab(event: PointerEvent): void {
    if (event.button !== 0 || !this.anchor) return;
    const direction = this.direction(event.clientX, event.clientY);
    this.dragging = true;
    this.pointerId = event.pointerId;
    this.startDirection = direction.angle;
    this.startDistance = direction.distance;
    this.startAngle = this.angle;
    this.lastAngle = this.angle;
    this.lastTime = event.timeStamp;
    this.velocity = 0;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.anchor.nativeElement.classList.add('is-dragging');
    window.cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  move(event: PointerEvent): void {
    if (!this.dragging || event.pointerId !== this.pointerId) return;
    const direction = this.direction(event.clientX, event.clientY);
    this.angle = Math.max(-55, Math.min(55, this.startAngle + direction.angle - this.startDirection));
    const dt = Math.max(12, event.timeStamp - this.lastTime) / 1000;
    this.velocity = Math.max(-180, Math.min(180, (this.angle - this.lastAngle) / dt));
    this.lastAngle = this.angle;
    this.lastTime = event.timeStamp;
    this.pull = Math.max(0, Math.min(65, (direction.distance - this.startDistance) * .55));
    this.paint();
  }

  release(event: PointerEvent): void {
    if (!this.dragging || event.pointerId !== this.pointerId) return;
    this.dragging = false;
    this.anchor?.nativeElement.classList.remove('is-dragging');
    if (event.timeStamp - this.lastTime > 100) this.velocity = 0;
    if (Math.abs(this.angle) < 2 && this.pull < 3) this.velocity = -65;
    this.animate();
  }

  keyboardClick(event: MouseEvent): void {
    if (event.detail !== 0 || this.dragging) return;
    this.velocity = -65;
    this.animate();
  }

  private paint(): void {
    const element = this.pendulum?.nativeElement;
    element?.style.setProperty('--swing-angle', this.angle.toFixed(3) + 'deg');
    element?.style.setProperty('--pull', this.pull.toFixed(2) + 'px');
  }

  private animate(): void {
    if (this.frame) return;
    if (this.reduced?.matches) {
      this.angle = this.pull = this.velocity = 0;
      this.paint();
      return;
    }
    this.zone.runOutsideAngular(() => {
      let previous = 0;
      const tick = (time: number) => {
        const dt = previous ? Math.min(.032, (time - previous) / 1000) : 1 / 60;
        previous = time;
        this.velocity += (-24 * this.angle - 5.2 * this.velocity) * dt;
        this.angle += this.velocity * dt;
        this.pull *= Math.exp(-12 * dt);
        this.paint();
        if (Math.abs(this.angle) < .08 && Math.abs(this.velocity) < .25 && this.pull < .1) {
          this.angle = this.velocity = this.pull = 0;
          this.paint();
          this.frame = 0;
        } else this.frame = window.requestAnimationFrame(tick);
      };
      this.frame = window.requestAnimationFrame(tick);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    window.cancelAnimationFrame(this.frame);
  }
}
