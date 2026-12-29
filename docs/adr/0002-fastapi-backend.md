# ADR 0002: FastAPI backend for the active storefront

## Status

Accepted for the active local and Compose integration; supersedes ADR 0001's NestJS implementation choice for this API.

## Context

The storefront needs a working PostgreSQL catalog, while product photography uploaded from the admin must be available to both applications. The existing NestJS service had a Prisma model and an in-memory fallback, but the admin image library stored blobs only in each browser. The requested backend implementation is Python.

## Decision

Use a single FastAPI service in `apps/backend` as the active API. Keep the storefront and admin in their own Next.js applications. FastAPI owns the versioned API, PostgreSQL access and validation, bearer-token checks, rate limits, and uploaded image metadata/files. PostgreSQL is the source of truth for products and inventory; uploaded files use persistent storage mounted at the API.

The `apps/api` NestJS implementation remains temporarily as a legacy reference and is not launched by the root development script or Compose. Do not run both APIs as writers against the same database. Remove the legacy app only after any required migration and deployment rollback needs are resolved.

## Consequences

- Local development requires Python, PostgreSQL, and Redis in addition to Node.js.
- Alembic migrations preserve the existing Prisma product table shape and add product image metadata.
- Compose persists PostgreSQL data and image files in named volumes.
- The current file-volume image storage is suitable for a single API instance; production horizontal scaling requires shared object storage and a CDN.
- The legacy NestJS app and its docs/scripts need eventual cleanup to avoid confusion.
