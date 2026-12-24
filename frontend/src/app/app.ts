import { Component, OnDestroy, OnInit } from '@angular/core';
import { Navbar } from './shared/components/navbar/navbar';
import { Footer } from './shared/components/footer/footer';
import { RouterOutlet } from '@angular/router';
import { WhatsAppFloat } from './shared/components/whatsapp-float/whatsapp-float';
import { SeoService } from './shared/services/seo.service';
import { OpeningSequenceService } from './shared/services/opening-sequence.service';

@Component({
  selector: 'app-root',
  imports: [Navbar, Footer, RouterOutlet, WhatsAppFloat],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit, OnDestroy {
  private revealObserver?: IntersectionObserver;
  private revealTimer?: number;
  private revealTargets: Element[] = [];
  private readonly motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  private readonly handleMotionChange = () => {
    if (this.motionPreference?.matches) this.clearReveals();
    else this.onPageActivated();
  };

  onPageActivated(): void {
    window.clearTimeout(this.revealTimer);
    this.clearReveals();
    this.revealTimer = window.setTimeout(() => {
      if (!('IntersectionObserver' in window) || this.motionPreference?.matches) return;

      this.revealObserver = new IntersectionObserver((entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      }, { threshold: 0, rootMargin: '0px 0px -3% 0px' });

      const selectors = [
        '.reference-capabilities .page-shell', '.section-heading',
        '.project-card', '.work-project', '.service-row',
        '.process-step', '.about-grid > div', '.showcase-heading',
        '.showcase-stage', '.reference-faq-grid > div', '.brand-showcase-inner',
        '.contact-card', '.lead-form-card', '.information-sections > section'
      ].join(', ');

      document.querySelectorAll(selectors).forEach((element, index) => {
        // Leave content already on screen visible during navigation and restoration.
        if (element.getBoundingClientRect().top <= window.innerHeight + 24) return;
        (element as HTMLElement).style.setProperty('--reveal-delay', (index % 3) * 35 + 'ms');
        element.classList.add('scroll-reveal');
        this.revealTargets.push(element);
        this.revealObserver?.observe(element);
      });
    }, 80);
  }

  private clearReveals(): void {
    this.revealObserver?.disconnect();
    this.revealTargets.forEach(element => {
      element.classList.remove('scroll-reveal', 'is-revealed');
      (element as HTMLElement).style.removeProperty('--reveal-delay');
    });
    this.revealTargets = [];
  }

  ngOnDestroy(): void {
    window.clearTimeout(this.revealTimer);
    this.clearReveals();
    this.motionPreference?.removeEventListener('change', this.handleMotionChange);
  }

  constructor(private readonly seo: SeoService, private readonly opening: OpeningSequenceService) {}

  ngOnInit(): void {
    this.seo.init();
    this.motionPreference?.addEventListener('change', this.handleMotionChange);
    this.opening.start();
  }
}
