# System Architecture

## Services

- `apps/storefront`: customer-facing Next.js application.
- `apps/admin`: administrative Next.js application.
- `apps/api`: versioned NestJS REST API.
- PostgreSQL: transactional source of truth.
- Redis: cache, throttling and queue support.
- BullMQ workers: asset processing and asynchronous notifications.
- S3-compatible storage: images and 3D assets behind a CDN.

## Initial boundaries

The storefront and admin applications communicate with the API over HTTPS and never access PostgreSQL directly. The API owns validation, authorization, pricing, inventory and payment state transitions. Shared packages contain contracts and reusable logic only.

## Phase 1 status

The foundation includes application scaffolds and local infrastructure configuration. Domain modules, database entities and commerce workflows begin in Phase 2.
