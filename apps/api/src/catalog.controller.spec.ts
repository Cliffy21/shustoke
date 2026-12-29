import { BadRequestException, NotFoundException } from "@nestjs/common";
import { CatalogController, AdminCatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";

describe("CatalogController", () => {
  it("rejects searches longer than 100 characters", () => {
    const controller = new CatalogController(new CatalogService());

    expect(() => controller.list("x".repeat(101))).toThrow(BadRequestException);
  });

  it("returns public products through the controller", async () => {
    const controller = new CatalogController(new CatalogService());

    await expect(controller.list()).resolves.toHaveLength(3);
  });
});

describe("AdminCatalogController", () => {
  it("rejects unknown fields", () => {
    const controller = new AdminCatalogController(new CatalogService());

    expect(() => controller.update("cloudrunner-02", { unknown: true })).toThrow(BadRequestException);
  });

  it("rejects unknown product ids", async () => {
    const controller = new AdminCatalogController(new CatalogService());

    await expect(controller.update("missing-product", { stock: 1 })).rejects.toBeInstanceOf(NotFoundException);
  });
});
