CREATE TABLE "Product" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "priceCents" INTEGER NOT NULL,
  "stock" INTEGER NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "badge" TEXT NOT NULL,
  "color" TEXT NOT NULL,
  "mark" TEXT NOT NULL,
  "inStock" BOOLEAN NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");
CREATE INDEX "Product_active_idx" ON "Product"("active");
CREATE INDEX "Product_category_idx" ON "Product"("category");

INSERT INTO "Product" ("id", "name", "sku", "category", "priceCents", "stock", "active", "badge", "color", "mark", "inStock", "updatedAt") VALUES
  ('cloudrunner-02', 'Cloudrunner 02', 'SHS-CR02-CRM', 'Running', 14800, 128, true, 'Bestseller', 'runner', '02', true, CURRENT_TIMESTAMP),
  ('studio-high', 'Studio High', 'SHS-SH01-OLV', 'Lifestyle', 17200, 46, true, 'Just landed', 'studio', 'SH', true, CURRENT_TIMESTAMP),
  ('terrain-one', 'Terrain One', 'SHS-TR01-SND', 'Everyday', 15600, 8, true, 'Limited run', 'terrain', 'T1', true, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;
