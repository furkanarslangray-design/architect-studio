# Same runtime as .nvmrc (major pinned here, exact patch in .nvmrc/devEngines).
FROM node:24.22.1-alpine AS build

RUN corepack enable
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json tsconfig.base.json vitest.config.ts nx.json ./
COPY packages ./packages
COPY scripts ./scripts

RUN pnpm install --frozen-lockfile
# Minified bundle, no source maps (scripts/build-release.mjs).
RUN pnpm build:release

# Prod-only dependency tree. Workspace manifests are copied without their
# sources so pnpm can resolve the importers and skip devDependencies.
RUN mkdir -p /prod \
 && cp package.json pnpm-lock.yaml pnpm-workspace.yaml /prod/ \
 && find packages -name package.json -exec sh -c 'mkdir -p /prod/$(dirname "$1") && cp "$1" /prod/"$1"' _ {} \; \
 && cd /prod && pnpm install --prod --frozen-lockfile --ignore-scripts

FROM node:24.22.1-alpine AS runtime

ENV NODE_ENV=production
ENV PORT=3000
# The API is unauthenticated. The image must be reachable through its published
# port, so it binds wide, but reverse engineering is limited to the mounted
# workspace instead of the whole container filesystem.
ENV HOST=0.0.0.0
ENV REVERSE_ROOTS=/workspace

WORKDIR /app
COPY --from=build /prod/package.json ./package.json
COPY --from=build /prod/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Migrations run at boot as the owner, then the app connects as architect_app.
COPY --from=build /app/packages/db/drizzle ./migrations
COPY --from=build /app/scripts/predeploy.mjs ./predeploy.mjs
COPY --from=build /app/scripts/entrypoint.sh ./entrypoint.sh
RUN chmod +x ./entrypoint.sh

RUN mkdir -p /workspace && chown node:node /workspace

EXPOSE 3000
USER node

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# No tsx, no TypeScript sources, no devDependencies: just the bundle and the
# production dependency tree. The entrypoint applies migrations with the owner
# connection, then serves with the app role.
CMD ["sh", "./entrypoint.sh"]
