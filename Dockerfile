# syntax=docker/dockerfile:1

# The site is static, so it is built once on the builder's own platform and copied into each target image.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY index.html tsconfig.json vite.config.ts ./
COPY deploy/nginx deploy/nginx
COPY public public
COPY src src
RUN pnpm build

# Runs as uid 101 and writes only to /tmp, so the root filesystem can be read-only.
FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY deploy/nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY deploy/nginx/site.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
