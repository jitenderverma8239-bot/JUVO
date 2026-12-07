import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { filter } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);

  init(): void {
    this.updatePageMetadata();
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.updatePageMetadata());
  }

  private updatePageMetadata(): void {
    let route = this.route;
    while (route.firstChild) route = route.firstChild;

    const pageTitle = route.snapshot.title ?? 'JUVO | Digital Product Studio';
    const description = route.snapshot.data['description'] ?? 'JUVO is an independent web design and development studio in India.';
    const origin = this.document.defaultView?.location.origin ?? '';
    const pathname = this.router.url.split(/[?#]/, 1)[0] || '/';
    const canonicalUrl = `${origin}${pathname}`;

    this.title.setTitle(pageTitle);
    this.meta.updateTag({ name: 'description', content: description });
    this.meta.updateTag({ property: 'og:title', content: pageTitle });
    this.meta.updateTag({ property: 'og:description', content: description });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:url', content: canonicalUrl });
    this.meta.updateTag({ property: 'og:site_name', content: 'JUVO' });
    this.meta.updateTag({ property: 'og:image', content: `${origin}/images/smart.webp` });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: pageTitle });
    this.meta.updateTag({ name: 'twitter:description', content: description });
    this.meta.updateTag({ name: 'twitter:image', content: `${origin}/images/smart.webp` });

    let canonical = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    this.updateOrganizationSchema(origin);
  }

  private updateOrganizationSchema(origin: string): void {
    let schema = this.document.getElementById('juvo-organization-schema') as HTMLScriptElement | null;
    if (!schema) {
      schema = this.document.createElement('script');
      schema.id = 'juvo-organization-schema';
      schema.type = 'application/ld+json';
      this.document.head.appendChild(schema);
    }

    schema.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'JUVO',
      url: origin,
      logo: `${origin}/icon/128x128.png`,
      description: 'Independent web design and development studio in India.',
      email: 'Jitenderverma8239@gmail.com',
    });
  }
}
