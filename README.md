# Sneaker Platform

A production-oriented monorepo for a premium sneaker commerce experience. This document describes the features that are implemented and usable locally today, plus the areas that remain previews or placeholders.

## What can it do locally?

### Storefront — `http://localhost:3000`

- Browse a premium, responsive sneaker storefront.
- Load active products, availability, and uploaded product photos from the Python API.
- Search the collection by shoe name or category.
- Add in-stock products to a shopping bag.
- Increase or decrease bag quantities, remove items, and view bag subtotals.
- Preserve the bag across browser visits with `localStorage`.
- Open a search dialog, bag drawer, delivery-details form, and checkout preview confirmation.
- See loading, empty, sold-out, unavailable-catalog, and retry/error states.
- Complete a local checkout preview form with HTML and browser validation.

The bag and checkout are browser-side demonstrations. Checkout does not create an order, reserve stock, calculate taxes or shipping, or collect payment.

### Administration — `http://localhost:3001`

- View a responsive dashboard with overview metrics, charts, activity, best sellers, orders, inventory, images, and settings sections.
- Connect to the protected inventory API using a bearer token.
- Search the live inventory by product name, SKU, category, or stock status.
- View stock status as **In stock**, **Low stock**, or **Sold out**.
- Increase or decrease stock for live catalog products.
- Change stock with server-side bounds and receive API feedback.
- Keep the admin token for the current browser tab in `sessionStorage`.
- Disconnect to clear the tab's API credential and inventory state.
- Upload PNG, JPEG, or WebP images to the API, associated with a catalog product.
- Drag and drop images or select multiple files.
- Filter and remove images in the shared backend image library.
- Open notifications, search, activity menus, charts, and inventory details.

The sales, revenue, order activity, recent orders, chart values, and best-seller rankings are example data. They are not calculated from real transactions. The settings controls are previews and are not persisted. Uploaded product photos are stored by the backend on a persistent volume and the latest photo for each product is shown in the storefront.

### API — `http://localhost:4000`

- `GET /api/v1/health` — public health check.
- `GET /api/v1/products?search=<text>` — public active catalog and product search.
- `GET /api/v1/admin/products` — protected inventory list.
- `PATCH /api/v1/admin/products/:id` — protected updates for `stock`, `priceCents`, or `active`.
- `GET /api/v1/admin/assets` — protected shared image library.
- `POST /api/v1/admin/products/:id/images` — protected multipart image upload.
- `DELETE /api/v1/admin/assets/:id` — protected image deletion.
- `GET /media/:filename` — serves a validated uploaded image.
- `GET /docs` — FastAPI documentation in development only.

The public catalog excludes inactive products and marks products as in stock when stock is greater than zero.

### API protection and validation

- Admin routes require `Authorization: Bearer <ADMIN_API_TOKEN>`.
- The API rejects admin requests until `ADMIN_API_TOKEN` contains at least 32 characters.
- Tokens are compared using a length check and timing-safe comparison.
- Search is limited to 100 characters.
- Stock must be a safe integer from `0` to `1,000,000`.
- Price must be an integer number of cents from `1` to `10,000,000`.
- Updates are restricted to `stock`, `priceCents`, and `active`.
- Images are validated as actual JPEG, PNG, or WebP files and limited to 10 MB.
- CORS uses exact allowed origins.
- Redis-backed rate limits protect API requests; production fails closed when Redis is unavailable.
- API docs are disabled and restrictive security headers are enabled in production.

## Seed catalog

The PostgreSQL migration ensures the three starter products exist:

| Product | SKU | Category | Price | Initial stock |
|---|---|---|---:|---:|
| Cloudrunner 02 | `SHS-CR02-CRM` | Running | $148.00 | 128 |
| Studio High | `SHS-SH01-OLV` | Lifestyle | $172.00 | 46 |
| Terrain One | `SHS-TR01-SND` | Everyday | $156.00 | 8 |

Prices are stored and exchanged as integer cents. PostgreSQL persists catalog, inventory, and image metadata across restarts. Uploaded image files are stored in the `product_uploads` Docker volume when using Compose, or `apps/backend/uploads` during host development.

## Run locally

### Prerequisites

- Node.js 20 or newer
- npm 10 or newer
- Python 3.12 or newer
- Docker Desktop or Docker Engine for local PostgreSQL and Redis

### Install and start

Review `.env.example` and configure the private root `.env` for local PostgreSQL, Redis, and an admin token. If `.env` does not exist, copy the example first; do not overwrite an existing `.env`. Keep it private. Start PostgreSQL and Redis, then install the Python dependencies and start the apps:

```text
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up -d postgres redis
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r apps/backend/requirements.txt
npm install
npm run dev
```

This starts the storefront on `http://localhost:3000`, admin on `http://localhost:3001`, and API on `http://localhost:4000`.

The Python API runs migrations only against a local PostgreSQL URL before listening; the development launcher refuses to migrate a remote database. Open the admin app and paste the configured token into **Admin API token**. It remains in `sessionStorage` for the current browser tab until disconnected or the session ends. On Windows, the Python Launcher (`py`) must be available.

The API reads the root `.env` file. Do not commit credentials. The tracked `.env.example` files contain placeholders only. The previous tracked `apps/api/.env.example` contained a database credential; rotate that credential before using or deploying this project.

## Local infrastructure with Docker

```text
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose up --build
```

Compose runs the storefront, admin, Python API, PostgreSQL, and Redis. PostgreSQL and uploaded image files use persistent Docker volumes; the API applies its Alembic migration on startup.

## Quality commands

```powershell
npm run typecheck
npm run lint
npm run build
npm run test
npm run check-format
```

Individual npm application commands are available in `apps/storefront` and `apps/admin`. Python API dependencies and migrations are managed under `apps/backend`.
See [CONTRIBUTING.md](CONTRIBUTING.md) for developer onboarding, folder ownership, feature branches, selective staging, and pull requests.

## Repository structure

- `apps/storefront` — Next.js 16 customer storefront
- `apps/admin` — Next.js 16 administration dashboard
- `apps/backend` — FastAPI service, SQLAlchemy PostgreSQL models, Alembic migrations, and persistent image uploads
- `apps/api` — previous NestJS API retained as a legacy reference; the development script and Compose use `apps/backend`
- `packages/types` — shared catalog and administration TypeScript contracts
- `packages/ui` — shared React UI primitives
- `packages/validation` — shared validation package
- `packages/config` — shared configuration package
- `packages/utilities` — shared utilities
- `docs/architecture` — architecture and deployment documentation
- `docs/adr` — architectural decision records

## Current limitations

- No real authentication, staff accounts, or RBAC; the admin API uses a shared bearer token.
- No order records or order lifecycle management.
- No payment gateway or payment processing.
- No tax, shipping, stock reservation, or checkout calculation engine.
- Uploaded image files currently use a persistent local/Docker volume; object storage/CDN is a future deployment improvement.
- No email notifications or low-stock alert delivery.
- Admin analytics and sales data are sample/preview data.
- Sales and order management remain preview-only; they are not yet backed by database records.

## Architecture documentation

- `docs/architecture/system-architecture.md`
- `docs/architecture/roadmap.md`
- `docs/architecture/vercel-deployment.md`
- `docs/adr/0001-modular-monolith.md`