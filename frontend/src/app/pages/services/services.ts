import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-services',
  templateUrl: './services.html',
})
export class Services {
  readonly services = [
    { name: 'UX & Brand', caption: 'Experience design', description: 'Research-led experiences and distinctive identities shaped around your audience.', tags: 'Research · UX/UI · Identity' },
    { name: 'UI & Development', caption: 'Digital products', description: 'Responsive websites and product interfaces built for real use.', tags: 'Web design · Development · E-commerce' },
    { name: 'SEO', caption: 'Discoverability', description: 'Search foundations that help people find and understand your website.', tags: 'Technical SEO · Content · Metadata' },
    { name: 'Strategy', caption: 'Product direction', description: 'A clear plan connecting business goals to a practical delivery roadmap.', tags: 'Discovery · Planning · Scope' },
    { name: 'Launch & Care', caption: 'Ongoing support', description: 'Careful releases and ongoing support to keep your product running well.', tags: 'Testing · Launch · Maintenance' }
  ];
}
