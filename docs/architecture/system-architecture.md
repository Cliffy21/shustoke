# System Architecture

## Services

- `apps/storefront`: customer-facing Next.js application.
- `apps/admin`: administrative Next.js application.
- `apps/backend`: active versioned FastAPI service.
- `apps/api`: legacy NestJS REST API retained temporarily; do not run it alongside the active API as a writer.
- PostgreSQL: transactional source of truth.
- Redis: distributed API rate limiting.
- `product_uploads` volume: persistent product-image files for local/Compose use.
- BullMQ workers: asset processing and asynchronous notifications.
- S3-compatible storage: images and 3D assets behind a CDN.

## Initial boundaries

The storefront and admin applications communicate with the API over HTTP in local development and HTTPS in deployment; neither accesses PostgreSQL directly. The API owns validation, authorization, catalog, inventory and image metadata. PostgreSQL stores the catalog and image records, while the API stores image files in its persistent volume. Shared packages contain contracts and reusable logic only.

## Phase 1 status

The storefront, admin, FastAPI service, PostgreSQL catalog migration and shared product-image upload flow are implemented. Orders, payments, shipping, S3/CDN image delivery and production authentication remain future work.
