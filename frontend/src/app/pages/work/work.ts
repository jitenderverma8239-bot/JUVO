import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProductPreview } from '../../shared/components/product-preview/product-preview';
import { ScrollDrawDirective } from '../../shared/directives/scroll-draw.directive';
import { studioProjects } from './projects';

@Component({
  imports: [ProductPreview, RouterLink, ScrollDrawDirective],
  selector: 'app-work',
  templateUrl: './work.html',
  styleUrls: ['./work.css', './work-home.css'],
})
export class Work {
  readonly page = input(false);
  readonly projects = studioProjects;
}
