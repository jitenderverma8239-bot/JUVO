import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-footer',
  templateUrl: './footer.html',
  styleUrl: './footer.css',
})
export class Footer {
  readonly socials = [
    { name: 'Instagram', url: 'https://www.instagram.com/juvos.store/' },
    { name: 'YouTube', url: null },
    { name: 'LinkedIn', url: null },
  ];

}
