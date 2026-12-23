# Vercel deployment

This repository is an npm-workspaces monorepo. Deploy each Next.js app as a separate Vercel project:

| Vercel project | Root Directory | Install Command | Build Command |
| --- | --- | --- |
| Storefront | `apps/storefront` | Set in `apps/storefront/vercel.json`; runs `cd ../.. && npm install --workspace=@sneaker-platform/storefront` | Set in `apps/storefront/vercel.json`; builds only `@sneaker-platform/storefront` |
| Admin | `apps/admin` | Set in `apps/admin/vercel.json`; runs `cd ../.. && npm install --workspace=@sneaker-platform/admin` | Set in `apps/admin/vercel.json`; builds only `@sneaker-platform/admin` |

Use the Next.js framework preset. The explicit build commands prevent Vercel's monorepo detection from invoking the root build script, which builds both apps even though only the selected app's dependencies are installed. Keep **Include files outside the root directory in the Build Step** enabled so each app can use the root lockfile and npm workspace metadata.

The install commands intentionally run npm from the repository root and select only the target workspace. Do not replace them with `npm install --prefix=../..`; using `--prefix` from the nested Vercel project root can trigger npm's `Tracker "idealTree" already exists` error.

The Next.js configs retain standalone output for Docker builds and automatically use Vercel's managed output when `VERCEL` is set.
