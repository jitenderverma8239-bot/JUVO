import { computed, Injectable, signal } from '@angular/core';
import { CartItem, Product, ProductColor } from '../../pages/store/product.model';

@Injectable({ providedIn: 'root' })
export class CartService {
  readonly items = signal<CartItem[]>([]);
  readonly isOpen = signal(false);
  readonly count = computed(() => this.items().reduce((sum, item) => sum + item.quantity, 0));
  readonly subtotal = computed(() => this.items().reduce((sum, item) => sum + item.product.price * item.quantity, 0));

  add(product: Product, size: string, color: ProductColor): void {
    this.items.update((items) => {
      const existing = items.find((item) => item.product.id === product.id && item.size === size && item.color.name === color.name);
      if (existing) return items.map((item) => item === existing ? { ...item, quantity: item.quantity + 1 } : item);
      return [...items, { product, size, color, quantity: 1 }];
    });
    this.isOpen.set(true);
    document.body.classList.add('store-overlay-open');
  }

  updateQuantity(index: number, quantity: number): void {
    if (quantity < 1) {
      this.remove(index);
      return;
    }
    this.items.update((items) => items.map((item, itemIndex) => itemIndex === index ? { ...item, quantity } : item));
  }

  remove(index: number): void {
    this.items.update((items) => items.filter((_, itemIndex) => itemIndex !== index));
  }

  open(): void {
    this.isOpen.set(true);
    document.body.classList.add('store-overlay-open');
  }

  close(): void {
    this.isOpen.set(false);
    document.body.classList.remove('store-overlay-open');
  }
}
