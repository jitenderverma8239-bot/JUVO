import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { ServicesPage } from './pages/services/services-page';
import { Pricing } from './pages/pricing/pricing';
import { StartProject } from './pages/start-project/start-project';

export const routes: Routes = [
	{ path: '', component: Home, pathMatch: 'full', title: 'Web Design & Development Studio in India | JUVO', data: { description: 'JUVO is an independent web design and development studio in India. We build thoughtful business websites, ecommerce stores and landing pages with clear scope and pricing.' } },
	{ path: 'services', component: ServicesPage, title: 'Website Design & Development Services | JUVO', data: { description: 'Explore JUVO website services: business website development, ecommerce stores, landing pages and redesigns. Every project is scoped around your goals.' } },
	{ path: 'pricing', component: Pricing, title: 'Website Development Pricing in India | JUVO', data: { description: 'Explore JUVO website packages: Starter ₹2,999, Business ₹6,999 and Ecommerce ₹12,999. Compare features or request a custom website quotation.' } },
	{ path: 'start-a-project', component: StartProject, title: 'Start a Project | JUVO Digital Product Studio', data: { description: 'Start a website development or digital product project with JUVO. Share your goals, services, budget and timeline to receive a thoughtful project follow-up.' } },
	{ path: '**', redirectTo: '' },
];
