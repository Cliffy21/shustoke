FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY apps/storefront/package.json apps/storefront/package.json
COPY packages packages
RUN npm install --ignore-scripts
COPY apps/storefront apps/storefront
RUN npm run build --workspace=@sneaker-platform/storefront

FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/apps/storefront/.next/standalone ./
COPY --from=build /app/apps/storefront/.next/static ./apps/storefront/.next/static
COPY --from=build /app/apps/storefront/public ./apps/storefront/public
EXPOSE 3000
USER node
CMD ["node", "apps/storefront/server.js"]
