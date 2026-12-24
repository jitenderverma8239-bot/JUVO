import { Component } from '@angular/core';
import { WhatsAppService } from '../../shared/services/whatsapp.service';
import { Services } from './services';

@Component({
  imports: [Services],
  selector: 'app-services-page',
  templateUrl: './services-page.html',
})
export class ServicesPage {
  constructor(readonly whatsapp: WhatsAppService) {}

  readonly services = [
    {
      number: '01',
      name: 'Business Website Development',
      description: 'A considered, custom website that builds trust, tells your story and turns the right visitors into customers.',
      price: '₹45,000',
      timeline: 'Typically 3–5 weeks',
      features: ['Custom responsive design', 'Up to 8 core pages', 'CMS setup for easy edits', 'SEO and performance foundations'],
      featured: false,
    },
    {
      number: '02',
      name: 'Ecommerce Development',
      description: 'A smooth, secure online store that makes it easy to discover products, check out and come back for more.',
      price: '₹85,000',
      timeline: 'Typically 5–8 weeks',
      features: ['Storefront and product templates', 'Payments and shipping setup', 'Inventory and order management', 'Analytics and conversion setup'],
      featured: true,
    },
    {
      number: '03',
      name: 'Landing Page Development',
      description: 'One focused, fast-loading page built around a single offer, campaign or next step.',
      price: '₹18,000',
      timeline: 'Typically 1–2 weeks',
      features: ['Conversion-focused page structure', 'Responsive custom design', 'Lead capture integration', 'Analytics and event tracking'],
      featured: false,
    },
    {
      number: '04',
      name: 'Website Redesign',
      description: 'A thoughtful refresh that improves the experience, sharpens your message and gives your brand room to grow.',
      price: '₹30,000',
      timeline: 'Typically 3–5 weeks',
      features: ['UX and content review', 'Updated visual direction', 'Mobile-first responsive rebuild', 'SEO-safe migration planning'],
      featured: false,
    },
  ];
}
