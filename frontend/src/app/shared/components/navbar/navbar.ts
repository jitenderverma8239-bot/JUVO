import { AfterViewInit, ChangeDetectorRef, Component, HostListener, OnDestroy, inject } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { WhatsAppService } from '../../services/whatsapp.service';

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-navbar',
  templateUrl: './navbar.html',
})
export class Navbar implements AfterViewInit, OnDestroy {
  private readonly changeDetector = inject(ChangeDetectorRef);
  private observer?: IntersectionObserver;
  private subscription?: Subscription;
  private bindTimer?: number;
  private navigationTimeout?: number;
  private navigationTarget: string | null = null;
  private readonly visible = new Set<Element>();

  constructor(readonly router: Router, readonly whatsapp: WhatsAppService) {}

  active = 'home';
  menuOpen = false;

  get isHomePage(): boolean {
    return this.router.url.split('#')[0] === '/';
  }

  ngAfterViewInit(): void {
    this.subscription = this.router.events.pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => this.scheduleObservation());
    this.scheduleObservation();
  }

  private scheduleObservation(): void {
    window.clearTimeout(this.bindTimer);
    this.bindTimer = window.setTimeout(() => {
      this.observer?.disconnect();
      this.visible.clear();
      if (!this.isHomePage || !('IntersectionObserver' in window)) return;
      this.observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) this.visible.add(entry.target);
          else this.visible.delete(entry.target);
        }
        const sections = [...this.visible].sort((a, b) =>
          a.getBoundingClientRect().top - b.getBoundingClientRect().top);
        const current = sections[0]?.id;
        if (!current) return;
        if (this.navigationTarget && current !== this.navigationTarget) return;
        this.navigationTarget = null;
        this.active = current;
        this.changeDetector.markForCheck();
      }, { rootMargin: '-15% 0px -65% 0px', threshold: 0 });
      for (const id of ['home', 'work', 'services', 'process', 'about', 'contact']) {
        const section = document.getElementById(id);
        if (section) this.observer.observe(section);
      }
    }, 60);
  }

  navigateTo(id: string): void {
    this.active = id;
    this.menuOpen = false;
    this.navigationTarget = id;
    window.clearTimeout(this.navigationTimeout);
    this.navigationTimeout = window.setTimeout(() => { this.navigationTarget = null; }, 1800);
  }

  closeMenu(): void { this.menuOpen = false; }

  @HostListener('window:scrollend')
  finishNavigation(): void {
    this.navigationTarget = null;
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.subscription?.unsubscribe();
    window.clearTimeout(this.bindTimer);
    window.clearTimeout(this.navigationTimeout);
  }
}
