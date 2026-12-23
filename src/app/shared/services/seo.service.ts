import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { filter } from 'rxjs';

const SITE = 'https://juvos.store';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  init(): void {
    this.updatePageMetadata();
    this.router.events.pipe(filter(event => event instanceof NavigationEnd)).subscribe(() => this.updatePageMetadata());
  }

  private updatePageMetadata(): void {
    let route = this.route;
    while (route.firstChild) route = route.firstChild;
    const pageTitle = route.snapshot.title ?? 'JUVOS | Digital Product Studio';
    const description = route.snapshot.data['description'] ?? 'JUVOS is an independent digital product studio in India.';
    const path = (this.router.url.split(/[?#]/, 1)[0] || '/').replace(/\/$/, '') || '/';
    const url = SITE + (path === '/' ? '/' : path);
    const image = SITE + '/assets/images/brand/juvo-logo.png';
    this.title.setTitle(pageTitle);
    this.meta.updateTag({ name: 'robots', content: route.snapshot.data['noindex'] ? 'noindex, follow' : 'index, follow' });
    this.meta.updateTag({ name: 'description', content: description });
    for (const [property, content] of Object.entries({
      'og:title': pageTitle, 'og:description': description, 'og:type': 'website',
      'og:url': url, 'og:site_name': 'JUVOS', 'og:image': image
    })) this.meta.updateTag({ property, content });
    for (const [name, content] of Object.entries({
      'twitter:card': 'summary_large_image', 'twitter:title': pageTitle,
      'twitter:description': description, 'twitter:image': image
    })) this.meta.updateTag({ name, content });
    let canonical = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = url;
    const orgId = SITE + '/#organization';
    const graph: object[] = [
      { '@type': 'Organization', '@id': orgId, name: 'JUVOS', url: SITE + '/',
        logo: { '@id': SITE + '/assets/images/brand/juvo-logo.png#image' }, description: 'Independent digital product studio in India.' },
      { '@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: 'JUVOS',
        alternateName: 'JUVOS Digital Product Studio', description: 'The Digital Product Studio', publisher: { '@id': orgId } },
    ];
    graph.push({ '@type': 'ImageObject', '@id': SITE + '/assets/images/brand/juvo-logo.png#image', contentUrl: SITE + '/assets/images/brand/juvo-logo.png', width: 128, height: 128, caption: 'JUVOS logo' });
    graph.push({ '@type': 'WebPage', '@id': url + '#webpage', url, name: pageTitle, description, isPartOf: { '@id': SITE + '/#website' } });
    if (path !== '/') {
      const crumbs = [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }];
      crumbs.push({ '@type': 'ListItem', position: crumbs.length + 1, name: pageTitle.split(' | ')[0], item: url });
      graph.push({ '@type': 'BreadcrumbList', itemListElement: crumbs });
    }
    let schema = this.document.getElementById('juvo-schema');
    this.document.getElementById('juvo-organization-schema')?.remove();
    if (!schema) {
      schema = this.document.createElement('script');
      schema.id = 'juvo-schema';
      schema.setAttribute('type', 'application/ld+json');
      this.document.head.appendChild(schema);
    }
    schema.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
  }
}



