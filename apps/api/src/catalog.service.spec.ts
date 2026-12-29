import { NotFoundException } from "@nestjs/common";
import { CatalogService } from "./catalog.service";

describe("CatalogService", () => {
  let service: CatalogService;

  beforeEach(() => {
    service = new CatalogService();
  });

  it("returns only active catalog products without exact stock counts", async () => {
    const products = await service.listPublic();

    expect(products).toHaveLength(3);
    expect(products[0]).toMatchObject({ id: "cloudrunner-02", inStock: true, priceCents: 14800 });
    expect(products[0]).not.toHaveProperty("stock");
  });

  it("applies admin inventory updates to the public catalog", async () => {
    await service.update("cloudrunner-02", { stock: 0, priceCents: 14900 });

    const publicProducts = await service.listPublic();
    const adminProducts = await service.listAdmin();
    expect(publicProducts[0]).toMatchObject({ inStock: false, priceCents: 14900 });
    expect(adminProducts[0]).toMatchObject({ stock: 0, priceCents: 14900 });
  });

  it("rejects updates for unknown products", async () => {
    await expect(service.update("missing-product", { stock: 1 })).rejects.toBeInstanceOf(NotFoundException);
  });
});
