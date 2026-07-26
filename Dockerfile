# syntax=docker/dockerfile:1.6

ARG NODE_IMAGE=node:22-alpine@sha256:16e22a550f3863206a3f701448c45f7912c6896a62de43add43bb9c86130c3e2

# --- Dev image (optional) ----------------------------------------------------
FROM ${NODE_IMAGE} AS dev
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.34.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages ./packages
COPY apps ./apps
RUN pnpm install --frozen-lockfile
COPY . .
EXPOSE 3000
CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "3000"]

# --- Build (production) ------------------------------------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.34.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages ./packages
COPY apps ./apps
RUN pnpm install --frozen-lockfile

COPY . .

# Vite replaces env vars at build time. Pass them in as build args.
ARG VITE_APP_ENV
ARG VITE_PUBLIC_LANDING_ORIGIN
ARG VITE_PUBLIC_APP_ORIGIN
ARG VITE_INTERNAL_SERVICE_ORIGIN
ENV VITE_APP_ENV=$VITE_APP_ENV
ENV VITE_PUBLIC_LANDING_ORIGIN=$VITE_PUBLIC_LANDING_ORIGIN
ENV VITE_PUBLIC_APP_ORIGIN=$VITE_PUBLIC_APP_ORIGIN
ENV VITE_INTERNAL_SERVICE_ORIGIN=$VITE_INTERNAL_SERVICE_ORIGIN

RUN pnpm build

# --- Runtime (nginx) ---------------------------------------------------------
FROM nginx:1.27-alpine AS runtime
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY docker/api-security-headers.conf /etc/nginx/snippets/api-security-headers.conf
COPY --from=build /app/apps/medcortex-web/dist/public /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
