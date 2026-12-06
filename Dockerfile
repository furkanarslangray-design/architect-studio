# Same runtime as .nvmrc (major pinned here, exact patch in .nvmrc/devEngines).
FROM node:24.22.1-alpine

# pnpm comes from package.json's `packageManager`, so the image and CI agree.
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json vitest.config.ts ./
COPY packages ./packages
COPY examples ./examples

RUN pnpm install --frozen-lockfile

ENV NODE_ENV=production
ENV PORT=3000
# The API is unauthenticated. The image must be reachable through its published
# port, so it binds wide, but reverse engineering is limited to the mounted
# workspace instead of the whole container filesystem.
ENV HOST=0.0.0.0
ENV REVERSE_ROOTS=/workspace
RUN mkdir -p /workspace && chown node:node /workspace
EXPOSE 3000

USER node

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["pnpm", "start"]
