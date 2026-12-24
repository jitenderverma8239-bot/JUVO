import { Component, HostListener } from '@angular/core';
import { CartService } from '../../shared/services/cart.service';
import { WhatsAppService } from '../../shared/services/whatsapp.service';
import { Product, ProductColor } from './product.model';

@Component({
  imports: [],
  selector: 'app-store',
  templateUrl: './store.html',
})
export class Store {
  constructor(readonly cart: CartService, readonly whatsapp: WhatsAppService) {}

  readonly products: Product[] = [
    {
      id: 1, name: 'Gulabi Zari Anarkali', category: 'Ethnic', subtitle: 'Festive edit · Hand-finished', price: 4890, originalPrice: 5490,
      image: '/images/pehnawa/anarkali-rose.webp', badge: 'Bestseller', sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colors: [{ name: 'Rose', hex: '#b96c72' }, { name: 'Ivory', hex: '#e8dec9' }],
      description: 'A softly flared anarkali with delicate hand-finished embroidery, a fluid drape and a little celebration in every detail.',
    },
    {
      id: 2, name: 'Noor Chikankari Set', category: 'Ethnic', subtitle: 'Everyday heirloom · 3-piece set', price: 3650,
      image: '/images/pehnawa/chikankari-ivory.webp', badge: 'Just arrived', sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colors: [{ name: 'Ivory', hex: '#eee8db' }, { name: 'Sage', hex: '#a5ad8e' }],
      description: 'Breezy cotton with tonal chikankari-inspired details. An easy three-piece set made for slow mornings and long lunches.',
    },
    {
      id: 3, name: 'Mehfil Silk Saree', category: 'Ethnic', subtitle: 'Occasion wear · Soft silk', price: 6250,
      image: '/images/pehnawa/silk-saree.webp', badge: 'Limited edit', sizes: ['Free size'],
      colors: [{ name: 'Deep wine', hex: '#6e293b' }, { name: 'Midnight', hex: '#273c52' }],
      description: 'A luminous soft-silk saree with a fine woven border and a graceful, easy fall for evenings worth remembering.',
    },
    {
      id: 4, name: 'Aara Linen Co-ord', category: 'Western', subtitle: 'The modern wardrobe · Linen blend', price: 3890,
      image: '/images/pehnawa/linen-coord.webp', sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: [{ name: 'Oat', hex: '#d3c4a6' }, { name: 'Olive', hex: '#77805b' }],
      description: 'A relaxed shirt and wide-leg trouser pairing in a breathable linen blend. Made to wear together or on their own.',
    },
    {
      id: 5, name: 'Mira Draped Dress', category: 'Western', subtitle: 'After hours · Satin touch', price: 4490, originalPrice: 4990,
      image: '/images/pehnawa/draped-dress.webp', badge: 'A JUVOS edit', sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: [{ name: 'Rosewood', hex: '#a65e63' }, { name: 'Black', hex: '#282526' }],
      description: 'Clean lines, a gently gathered waist and a fluid satin-touch finish bring an effortless polish to your evening edit.',
    },
    {
      id: 6, name: 'Sable Evening Set', category: 'Western', subtitle: 'Two-piece set · Tailored ease', price: 5290,
      image: '/images/pehnawa/evening-set.webp', sizes: ['XS', 'S', 'M', 'L', 'XL'],
      colors: [{ name: 'Cocoa', hex: '#775847' }, { name: 'Ink', hex: '#253042' }],
      description: 'A sculpted sleeveless top and fluid trousers with thoughtful tailoring that moves comfortably from desk to dinner.',
    },
  ];

  category = 'All';
  activeProduct: Product | null = null;
  selectedSize = '';
  selectedColor: ProductColor | null = null;
  mobileMenuOpen = false;
  wishlisted = new Set<number>();

  get visibleProducts(): Product[] {
    return this.category === 'All' ? this.products : this.products.filter((product) => product.category === this.category);
  }

  setCategory(category: string): void {
    this.category = category;
    this.mobileMenuOpen = false;
    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
  }

  openProduct(product: Product): void {
    this.activeProduct = product;
    this.selectedSize = product.sizes[0];
    this.selectedColor = product.colors[0];
    document.body.classList.add('store-overlay-open');
  }

  closeProduct(): void {
    this.activeProduct = null;
    if (!this.cart.isOpen()) document.body.classList.remove('store-overlay-open');
  }

  @HostListener('window:keydown.escape')
  closeActiveOverlay(): void {
    if (this.activeProduct) this.closeProduct();
    else if (this.cart.isOpen()) this.cart.close();
  }

  chooseColor(color: ProductColor): void { this.selectedColor = color; }

  addActiveProduct(): void {
    if (!this.activeProduct || !this.selectedColor || !this.selectedSize) return;
    this.cart.add(this.activeProduct, this.selectedSize, this.selectedColor);
    this.closeProduct();
  }

  toggleWishlist(productId: number): void {
    const next = new Set(this.wishlisted);
    next.has(productId) ? next.delete(productId) : next.add(productId);
    this.wishlisted = next;
  }

  formatPrice(amount: number): string {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
  }

  cartEnquiryMessage(): string {
    const lines = this.cart.items().map((item) => `${item.product.name} — ${item.color.name}, size ${item.size}, qty ${item.quantity}`);
    return `Namaste PEHNAWA, I’d like to enquire about my bag:\n${lines.join('\n')}\nEstimated total: ${this.formatPrice(this.cart.subtotal())}`;
  }
}
