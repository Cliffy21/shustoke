import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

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
  constructor(private readonly prisma?: PrismaService) {}
  private readonly products = seedProducts.map((product) => ({ ...product }));

  async listPublic(search = ""): Promise<CatalogProduct[]> {
    if (this.prisma && process.env.DATABASE_URL) {
      const records = await this.prisma.product.findMany({
        where: { active: true, ...(search.trim() ? { OR: [{ name: { contains: search.trim(), mode: "insensitive" } }, { category: { contains: search.trim(), mode: "insensitive" } }] } : {}) },
        orderBy: { createdAt: "asc" },
      });
      return records.map(({ id, name, category, priceCents, badge, color, mark, stock }) => ({ id, name, category, priceCents, badge, color, mark, inStock: stock > 0 }));
    }

    const normalizedSearch = search.trim().toLocaleLowerCase();
    return this.products
      .filter((product) => product.active)
      .filter((product) => !normalizedSearch || `${product.name} ${product.category}`.toLocaleLowerCase().includes(normalizedSearch))
      .map(({ id, name, category, priceCents, badge, color, mark, stock }) => ({ id, name, category, priceCents, badge, color, mark, inStock: stock > 0 }));
  }

  async listAdmin(): Promise<AdminProduct[]> {
    if (this.prisma && process.env.DATABASE_URL) {
      const records = await this.prisma.product.findMany({ orderBy: { createdAt: "asc" } });
      return records.map((product) => ({ ...product, inStock: product.stock > 0 }));
    }
    return this.products.map((product) => ({ ...product, inStock: product.stock > 0 }));
  }

  async update(id: string, update: ProductUpdate): Promise<AdminProduct> {
    if (this.prisma && process.env.DATABASE_URL) {
      return this.prisma.$transaction(async (transaction) => {
        const product = await transaction.product.findUnique({ where: { id } });
        if (!product) throw new NotFoundException("Product not found");
        const stock = update.stock ?? product.stock;
        const updated = await transaction.product.update({
          where: { id },
          data: { ...update, inStock: stock > 0 },
        });
        return { ...updated, inStock: updated.stock > 0 };
      }, { isolationLevel: "Serializable" });
    }

    const product = this.products.find((candidate) => candidate.id === id);
    if (!product) throw new NotFoundException("Product not found");
    Object.assign(product, update);
    product.inStock = product.stock > 0;
    return { ...product };
  }
}