import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: '<main class="information-page page-shell"><p class="eyebrow">JUVOS</p><h1>Page not found</h1><p>That page is unavailable.</p><a class="text-link" routerLink="/">Return home</a></main>'
})
export class NotFound {}
