import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ProductPreview } from '../../shared/components/product-preview/product-preview';
import { studioProjects } from './projects';

@Component({
  imports: [RouterLink, ProductPreview],
  selector: 'app-work-detail',
  templateUrl: './work-detail.html',
  styleUrl: './work-detail.css',
})
export class WorkDetail {
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  readonly project = computed(() => studioProjects.find(item => item.slug === this.params().get('slug')));
}
