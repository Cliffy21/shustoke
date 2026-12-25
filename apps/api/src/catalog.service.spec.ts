import { NotFoundException } from "@nestjs/common";
import { CatalogService } from "./catalog.service";

describe("CatalogService", () => {
  let service: CatalogService;

  beforeEach(() => {
    service = new CatalogService();
  });

  it("returns only active catalog products without exact stock counts", () => {
    const products = service.listPublic();

    expect(products).toHaveLength(3);
    expect(products[0]).toMatchObject({ id: "cloudrunner-02", inStock: true, priceCents: 14800 });
    expect(products[0]).not.toHaveProperty("stock");
  });

  it("applies admin inventory updates to the public catalog", () => {
    service.update("cloudrunner-02", { stock: 0, priceCents: 14900 });

    expect(service.listPublic()[0]).toMatchObject({ inStock: false, priceCents: 14900 });
    expect(service.listAdmin()[0]).toMatchObject({ stock: 0, priceCents: 14900 });
  });

  it("rejects updates for unknown products", () => {
    expect(() => service.update("missing-product", { stock: 1 })).toThrow(NotFoundException);
  });
});
