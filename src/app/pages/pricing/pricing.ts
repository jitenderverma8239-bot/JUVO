import { Component } from '@angular/core';
import { WhatsAppService } from '../../shared/services/whatsapp.service';

@Component({
  imports: [],
  selector: 'app-pricing',
  templateUrl: './pricing.html',
})
export class Pricing {
  constructor(readonly whatsapp: WhatsAppService) {}

  readonly plans = [
    {
      name: 'Starter',
      description: 'A confident first step for a new business or a focused idea.',
      price: '₹2,999',
      note: 'One-page website',
      features: ['Single-page responsive website', 'Your brand colors and content', 'Contact form with email delivery', 'Basic on-page SEO'],
      recommended: false,
    },
    {
      name: 'Business',
      description: 'A polished online home for a growing business ready for more.',
      price: '₹6,999',
      note: 'Up to 5 pages',
      features: ['Up to 5 custom website pages', 'Responsive design for every screen', 'Contact and enquiry forms', 'Basic on-page SEO and analytics'],
      recommended: true,
    },
    {
      name: 'Ecommerce',
      description: 'A simple, smooth storefront to help you start selling online.',
      price: '₹12,999',
      note: 'Online store setup',
      features: ['Storefront and product pages', 'Shopping cart and checkout setup', 'Payment gateway integration', 'Order and product management'],
      recommended: false,
    },
  ];

  readonly comparison = [
    { feature: 'Responsive design', starter: 'Included', business: 'Included', ecommerce: 'Included' },
    { feature: 'Pages / setup', starter: '1 page', business: 'Up to 5 pages', ecommerce: 'Storefront + product pages' },
    { feature: 'Contact or enquiry form', starter: 'Included', business: 'Included', ecommerce: 'Included' },
    { feature: 'Basic on-page SEO', starter: 'Included', business: 'Included', ecommerce: 'Included' },
    { feature: 'Analytics setup', starter: '—', business: 'Included', ecommerce: 'Included' },
    { feature: 'Cart and checkout', starter: '—', business: '—', ecommerce: 'Included' },
    { feature: 'Payment integration', starter: '—', business: '—', ecommerce: 'Included' },
  ];

  readonly faqs = [
    { question: 'What does the package price cover?', answer: 'Each package covers the features and scope listed on this page. If your project needs additional work, we’ll confirm the scope and price with you before starting.' },
    { question: 'What do I need to provide?', answer: 'Your business details, preferred content, brand assets and any examples you like are a helpful start. We can guide you through what is needed after your enquiry.' },
    { question: 'Are domain, hosting and payment gateway fees included?', answer: 'Third-party charges such as domain registration, hosting and payment provider fees are separate, because they depend on your provider and account.' },
    { question: 'Can you make a package for my requirements?', answer: 'Absolutely. If your project needs extra pages, integrations, a redesign or a different feature set, ask for a custom quotation and we’ll scope it with you.' },
  ];
}
