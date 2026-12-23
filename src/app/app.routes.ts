import { Admin } from './pages/admin/admin';
import { Information, informationPages } from './pages/information/information';
import { NotFound } from './pages/not-found/not-found';
import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { ServicesPage } from './pages/services/services-page';
import { Pricing } from './pages/pricing/pricing';
import { StartProject } from './pages/start-project/start-project';
import { WorkPage } from './pages/work/work-page';
import { WorkDetail } from './pages/work/work-detail';
import { studioProjects } from './pages/work/projects';

export const routes: Routes = [
  { path: 'work', component: WorkPage, title: 'Selected Work | JUVOS', data: { description: 'Explore JUVOS studio web design, product design and learning experience concepts.' } },
  { path: 'work/:slug', component: WorkDetail, title: route => (studioProjects.find(project => project.slug === route.paramMap.get('slug'))?.title ?? 'Project not found') + ' | JUVOS', data: { description: 'Explore a JUVOS studio design concept and its approach.' } },
  { path: 'admin', component: Admin, title: 'Admin | JUVOS', data: { noindex: true, description: 'Private administration dashboard.' } },
  { path: 'about/founder', redirectTo: 'about', pathMatch: 'full' },
  ...Object.entries(informationPages).map(([path, page]) => ({ path, component: Information, title: page.title, data: { description: page.description, page: path } })),
	{ path: '', component: Home, pathMatch: 'full', title: 'JUVOS | The Digital Product Studio in India', data: { description: 'JUVOS is the Digital Product Studio in India for website development, UI/UX design and digital products. Explore our services and start a project.' } },
	{ path: 'services', component: ServicesPage, title: 'Website Design & Development Services | JUVOS', data: { description: 'Explore JUVOS website services: business website development, ecommerce stores, landing pages and redesigns. Every project is scoped around your goals.' } },
	{ path: 'pricing', component: Pricing, title: 'Website Development Pricing in India | JUVOS', data: { description: 'Explore JUVOS website packages: Starter ₹2,999, Business ₹6,999 and Ecommerce ₹12,999. Compare features or request a custom website quotation.' } },
	{ path: 'start-a-project', component: StartProject, title: 'Start a Project | JUVOS Digital Product Studio', data: { description: 'Start a website development or digital product project with JUVOS. Share your goals, services, budget and timeline to receive a thoughtful project follow-up.' } },
	{ path: '**', component: NotFound, title: 'Page not found | JUVOS', data: { noindex: true, description: 'This JUVOS page could not be found.' } },
];

