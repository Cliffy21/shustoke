export type CatalogProduct = {
  id: string;
  name: string;
  category: string;
  priceCents: number;
  badge: string;
  color: string;
  mark: string;
  inStock: boolean;
  imageUrl?: string | null;
};

export type AdminProduct = CatalogProduct & {
  sku: string;
  stock: number;
  active: boolean;
};