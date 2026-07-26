# syntax=docker/dockerfile:1.6

ARG NODE_IMAGE=node:22-alpine@sha256:16e22a550f3863206a3f701448c45f7912c6896a62de43add43bb9c86130c3e2

FROM ${NODE_IMAGE} AS dev
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.34.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages ./packages
COPY apps ./apps
RUN pnpm install --frozen-lockfile
RUN node --input-type=module -e "import argon2 from 'argon2'; const hash = await argon2.hash('container-smoke', { type: argon2.argon2id }); if (!(await argon2.verify(hash, 'container-smoke'))) process.exit(1); console.log('argon2-alpine-ok');"
EXPOSE 3002
CMD ["node", "./node_modules/tsx/dist/cli.mjs", "--tsconfig", "apps/medcortex-api/tsconfig.json", "apps/medcortex-api/src/main.ts"]

FROM ${NODE_IMAGE} AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.34.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages ./packages
COPY apps ./apps
RUN pnpm install --frozen-lockfile
RUN node --input-type=module -e "import argon2 from 'argon2'; const hash = await argon2.hash('container-smoke', { type: argon2.argon2id }); if (!(await argon2.verify(hash, 'container-smoke'))) process.exit(1); console.log('argon2-build-ok');"
RUN pnpm api:build

FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.34.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/cortexos-contracts/package.json ./packages/cortexos-contracts/package.json
RUN pnpm install --prod --frozen-lockfile
RUN node --input-type=module -e "import argon2 from 'argon2'; const hash = await argon2.hash('container-smoke', { type: argon2.argon2id }); if (!(await argon2.verify(hash, 'container-smoke'))) process.exit(1); console.log('argon2-runtime-ok');"
COPY --from=build /app/packages/cortexos-contracts/dist ./packages/cortexos-contracts/dist
COPY --from=build /app/apps/medcortex-api/dist ./apps/medcortex-api/dist
COPY --from=build /app/apps/medcortex-api/sql ./apps/medcortex-api/sql
EXPOSE 3002
CMD ["pnpm", "api:start"]
