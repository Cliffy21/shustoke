# Contributing

## Repository layout

- `apps/storefront` — customer-facing Next.js application.
- `apps/admin` — store administration Next.js application.
- `apps/backend` — FastAPI, PostgreSQL access and migrations, rate limiting, and shared image uploads.
- `apps/api` — legacy NestJS reference; do not run it as a second writer.
- `packages/*` — shared TypeScript contracts and utilities. Keep app-specific logic inside its owning app.

## Local setup

1. Install Node.js 20+, npm 10+, Python 3.12+, and Docker Desktop/Engine.
2. Create or update the private root `.env` using `.env.example` as a guide. Never commit `.env` or real credentials. Use local PostgreSQL for development; the backend development launcher blocks remote migrations.
3. Start local services with `docker compose up -d postgres redis`.
4. Install dependencies: `npm install`, create `.venv`, then install `apps/backend/requirements.txt` into it.
5. Run `npm run dev`. The apps listen on ports 3000 (storefront), 3001 (admin), and 4000 (API).
6. Run `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run test` before opening a PR.

## Work on a feature

Create a feature branch from an up-to-date `main`; never commit directly to `main`:

```text
git switch main
git pull --ff-only origin main
git switch -c feat/<short-scope>
```

Examples: `feat/admin-product-images`, `feat/storefront-catalog`, `feat/backend-product-search`.

Git pushes commits, not folders. To keep unrelated areas separate, stage and commit each area independently:

```text
git add apps/backend/
git commit -m "feat(backend): add product image upload"
git add apps/admin/
git commit -m "feat(admin): connect shared image library"
git push -u origin feat/admin-product-images
```

Only include shared packages when their contracts change. Review `git status` and `git diff --staged` before every commit; never stage `.env`, credentials, local uploads, or build caches.

Open a pull request from the feature branch into `main`, include a short summary and test results, and resolve CI/review feedback with follow-up commits on the same branch. Keep `main` protected with pull-request review and passing CI required. Grant new developers repository write access through the repository/team access settings; they should use their own accounts and feature branches.
