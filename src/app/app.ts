import { Component, OnInit } from '@angular/core';
import { Navbar } from './shared/components/navbar/navbar';
import { Footer } from './shared/components/footer/footer';
import { RouterOutlet } from '@angular/router';
import { WhatsAppFloat } from './shared/components/whatsapp-float/whatsapp-float';
import { SeoService } from './shared/services/seo.service';

@Component({
  selector: 'app-root',
  imports: [Navbar, Footer, RouterOutlet, WhatsAppFloat],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  constructor(private readonly seo: SeoService) {}

  ngOnInit(): void {
    this.seo.init();
    const splash = document.getElementById('juvo-splash');
    if (!splash) return;

    window.setTimeout(() => {
      splash.classList.add('is-leaving');
      window.setTimeout(() => splash.remove(), 280);
    }, 500);
  }
}
