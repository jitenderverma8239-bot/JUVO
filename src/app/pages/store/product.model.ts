export interface ProductColor {
  name: string;
  hex: string;
}

export interface Product {
  id: number;
  name: string;
  category: 'Ethnic' | 'Western';
  subtitle: string;
  price: number;
  originalPrice?: number;
  image: string;
  badge?: string;
  colors: ProductColor[];
  sizes: string[];
  description: string;
}

export interface CartItem {
  product: Product;
  size: string;
  color: ProductColor;
  quantity: number;
}
