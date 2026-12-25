import { Injectable, NotFoundException } from "@nestjs/common";

export type CatalogProduct = {
  id: string;
  name: string;
  category: string;
  priceCents: number;
  badge: string;
  color: string;
  mark: string;
  inStock: boolean;
};

export type AdminProduct = CatalogProduct & { sku: string; stock: number; active: boolean };

export type ProductUpdate = Partial<Pick<AdminProduct, "priceCents" | "stock" | "active">>;

const seedProducts: AdminProduct[] = [
  {
    id: "cloudrunner-02",
    name: "Cloudrunner 02",
    sku: "SHS-CR02-CRM",
    category: "Running",
    priceCents: 14800,
    stock: 128,
    active: true,
    inStock: true,
    badge: "Bestseller",
    color: "runner",
    mark: "02",
  },
  {
    id: "studio-high",
    name: "Studio High",
    sku: "SHS-SH01-OLV",
    category: "Lifestyle",
    priceCents: 17200,
    stock: 46,
    active: true,
    inStock: true,
    badge: "Just landed",
    color: "studio",
    mark: "SH",
  },
  {
    id: "terrain-one",
    name: "Terrain One",
    sku: "SHS-TR01-SND",
    category: "Everyday",
    priceCents: 15600,
    stock: 8,
    active: true,
    inStock: true,
    badge: "Limited run",
    color: "terrain",
    mark: "T1",
  },
];

@Injectable()
export class CatalogService {
  private readonly products = seedProducts.map((product) => ({ ...product }));

  listPublic(search = ""): CatalogProduct[] {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return this.products
      .filter((product) => product.active)
      .filter((product) => !normalizedSearch || `${product.name} ${product.category}`.toLocaleLowerCase().includes(normalizedSearch))
      .map(({ id, name, category, priceCents, badge, color, mark, stock }) => ({
        id,
        name,
        category,
        priceCents,
        badge,
        color,
        mark,
        inStock: stock > 0,
      }));
  }

  listAdmin(): AdminProduct[] {
    return this.products.map((product) => ({ ...product, inStock: product.stock > 0 }));
  }

  update(id: string, update: ProductUpdate): AdminProduct {
    const product = this.products.find((candidate) => candidate.id === id);
    if (!product) throw new NotFoundException("Product not found");

    Object.assign(product, update);
    product.inStock = product.stock > 0;
    return { ...product };
  }
}