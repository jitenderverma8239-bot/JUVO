import { Component, HostListener } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { WhatsAppService } from '../../services/whatsapp.service';

@Component({
  imports: [RouterLink, RouterLinkActive],
  selector: 'app-navbar',
  templateUrl: './navbar.html',
})
export class Navbar {
  constructor(readonly router: Router, readonly whatsapp: WhatsAppService) {}

  active = 'home';
  menuOpen = false;
  private scrollFrame = 0;
  private navigationTarget: string | null = null;
  private navigationTimeout = 0;

  get isHomePage(): boolean {
    return this.router.url.split('#')[0] === '/';
  }

  @HostListener('window:scroll')
  updateActiveSection(): void {
    if (this.navigationTarget) this.scheduleNavigationEnd();
    if (this.scrollFrame) return;
    this.scrollFrame = window.requestAnimationFrame(() => {
      this.scrollFrame = 0;
      const marker = 120;
      let currentSection: string | null = null;
      for (const id of ['home', 'services', 'work', 'about', 'process', 'contact']) {
        const section = document.getElementById(id);
        const bounds = section?.getBoundingClientRect();
        if (bounds && bounds.top <= marker && bounds.bottom > marker) {
          currentSection = id;
          break;
        }
      }
      if (!this.navigationTarget) {
        this.active = currentSection ?? (window.scrollY < 100 ? 'home' : this.active);
      } else if (currentSection === this.navigationTarget) {
        this.clearNavigationTarget();
      }
    });
  }

  navigateTo(id: string): void {
    this.active = id;
    this.menuOpen = false;
    this.navigationTarget = id;
    this.scheduleNavigationEnd();
  }

  closeMenu(): void { this.menuOpen = false; }

  @HostListener('window:scrollend')
  finishNavigation(): void {
    if (!this.navigationTarget) return;
    this.clearNavigationTarget();
    this.updateActiveSection();
  }

  private scheduleNavigationEnd(): void {
    window.clearTimeout(this.navigationTimeout);
    if (Reflect.has(window, 'onscrollend')) return;
    this.navigationTimeout = window.setTimeout(() => {
      this.clearNavigationTarget();
      this.updateActiveSection();
    }, 1000);
  }

  private clearNavigationTarget(): void {
    this.navigationTarget = null;
    window.clearTimeout(this.navigationTimeout);
  }
}
