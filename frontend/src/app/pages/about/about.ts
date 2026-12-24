import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FounderCard } from './founder-card';

@Component({
  imports: [RouterLink, FounderCard],
  selector: 'app-about',
  templateUrl: './about.html',
  styleUrl: './about.css',
})
export class About implements AfterViewInit, OnDestroy {
  @ViewChild('section') private section?: ElementRef<HTMLElement>;
  @ViewChild('connector') private connector?: ElementRef<SVGSVGElement>;
  private resize?: ResizeObserver;
  private processProgress = 0;
  private cardRevealed = false;

  private readonly updateReveal = () => {
    const section = this.section?.nativeElement;
    const svg = this.connector?.nativeElement;
    if (!section || !svg) return;
    const top = section.getBoundingClientRect().top;
    const progress = this.processProgress < 1 ? 0
      : Math.max(0, Math.min(1, (window.innerHeight * .72 - top) / Math.max(1, window.innerHeight * .45)));
    svg.style.setProperty('--connector-offset', String(1 - progress));
    svg.style.opacity = progress > 0 ? '1' : '0';
    const revealed = progress >= 1;
    if (revealed !== this.cardRevealed) {
      this.cardRevealed = revealed;
      section.classList.toggle('is-card-revealed', revealed);
      if (revealed) section.dispatchEvent(new Event('founder-card-reveal'));
    }
  };

  private readonly onProcessProgress = (event: Event) => {
    this.processProgress = (event as CustomEvent<number>).detail;
    this.updateReveal();
  };

  constructor(private readonly zone: NgZone) {}

  private readonly connect = () => {
    const section = this.section?.nativeElement;
    const svg = this.connector?.nativeElement;
    const anchor = section?.querySelector<HTMLElement>('.hanger-anchor');
    if (!section || !svg || !anchor) return;
    const bounds = section.getBoundingClientRect();
    const pivot = anchor.getBoundingClientRect();
    if (!bounds.width || !pivot.width) return;
    const previous = document.querySelector('#process .journey-map')?.getBoundingClientRect();
    const start = previous ? previous.left + previous.width / 2 - bounds.left : pivot.left + pivot.width / 2 - bounds.left;
    const end = pivot.left + pivot.width / 2 - bounds.left;
    const height = Math.max(1, pivot.top - bounds.top);
    const bend = Math.min(135, bounds.width * .09);
    svg.setAttribute('viewBox', '0 0 ' + bounds.width + ' ' + height);
    svg.style.height = height + 'px';
    svg.querySelector('#studio-ribbon-path')?.setAttribute('d',
      'M ' + start + ' 0 C ' + start + ' ' + height * .18 + ' ' + (start + bend) + ' ' + height * .15 + ' ' + (start + bend) + ' ' + height * .38 +
      ' C ' + (start + bend) + ' ' + height * .58 + ' ' + (end - bend) + ' ' + height * .43 + ' ' + (end - bend) + ' ' + height * .67 +
      ' C ' + (end - bend) + ' ' + height * .85 + ' ' + end + ' ' + height * .8 + ' ' + end + ' ' + height);
    this.updateReveal();
  };

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      this.processProgress = document.querySelector('#process .journey-map') ? 0 : 1;
      window.addEventListener('process-path-progress', this.onProcessProgress);
      window.addEventListener('scroll', this.updateReveal, { passive: true });
      this.connect();
      if ('ResizeObserver' in window && this.section) {
        this.resize = new ResizeObserver(this.connect);
        this.resize.observe(this.section.nativeElement);
        const anchor = this.section.nativeElement.querySelector('.hanger-anchor');
        if (anchor) this.resize.observe(anchor);
      }
      window.addEventListener('resize', this.connect, { passive: true });
    });
  }

  ngOnDestroy(): void {
    this.resize?.disconnect();
    window.removeEventListener('process-path-progress', this.onProcessProgress);
    window.removeEventListener('scroll', this.updateReveal);
    window.removeEventListener('resize', this.connect);
  }
}
