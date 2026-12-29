import { BadRequestException, Body, Controller, Get, Param, Patch, Query, UseGuards } from "@nestjs/common";
import type { AdminProduct, CatalogProduct } from "./catalog.service";
import { AdminApiKeyGuard } from "./security.guard";
import { CatalogService, ProductUpdate } from "./catalog.service";

@Controller("products")
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  list(@Query("search") search = ""): Promise<CatalogProduct[]> {
    if (typeof search !== "string" || search.length > 100) {
      throw new BadRequestException("Search must be 100 characters or fewer");
    }
    return this.catalogService.listPublic(search);
  }
}

@Controller("admin/products")
@UseGuards(AdminApiKeyGuard)
export class AdminCatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  list(): Promise<AdminProduct[]> {
    return this.catalogService.listAdmin();
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: unknown): Promise<AdminProduct> {
    const update = parseProductUpdate(body);
    return this.catalogService.update(id, update);
  }
}

function parseProductUpdate(body: unknown): ProductUpdate {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new BadRequestException("A product update object is required");
  }

  const record = body as Record<string, unknown>;
  const allowedFields = new Set(["stock", "priceCents", "active"]);
  if (Object.keys(record).some((key) => !allowedFields.has(key))) {
    throw new BadRequestException("Only stock, priceCents, and active may be updated");
  }
  if (Object.keys(record).length === 0) {
    throw new BadRequestException("At least one product field must be updated");
  }

  const update: ProductUpdate = {};
  if ("stock" in record) {
    if (typeof record.stock !== "number" || !Number.isSafeInteger(record.stock) || record.stock < 0 || record.stock > 1_000_000) {
      throw new BadRequestException("Stock must be a whole number between 0 and 1,000,000");
    }
    update.stock = record.stock;
  }
  if ("priceCents" in record) {
    if (typeof record.priceCents !== "number" || !Number.isSafeInteger(record.priceCents) || record.priceCents < 1 || record.priceCents > 10_000_000) {
      throw new BadRequestException("Price must be between 1 and 10,000,000 cents");
    }
    update.priceCents = record.priceCents;
  }
  if ("active" in record) {
    if (typeof record.active !== "boolean") throw new BadRequestException("Active must be a boolean");
    update.active = record.active;
  }

  return update;
}