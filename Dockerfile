# syntax=docker/dockerfile:1

# The game and leaderboard share a pod. The world has its own gateway and region workers.

# The site is static, so it is built once on the builder's own platform and copied into each target image.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY index.html tsconfig.json vite.config.ts ./
COPY deploy/nginx deploy/nginx
# The game shares its protocol, and the Vite configuration its handler.
COPY server server
COPY scripts/assets/meshopt.mjs scripts/assets/meshopt.mjs
COPY scripts/rules.ts scripts/styles.ts scripts/world-build.mjs scripts/
COPY public public
COPY src src
ARG VITE_WORLD=0
RUN VITE_WORLD=$VITE_WORLD pnpm build

FROM build AS world-build
RUN pnpm build:world && CI=1 pnpm prune --prod

FROM node:24-alpine AS world
WORKDIR /app
COPY --from=world-build /app/node_modules ./node_modules
COPY --from=world-build /app/artifacts/world/main.mjs ./world.mjs
ENV NODE_ENV=production WORLD_HOST=0.0.0.0 WORLD_PORT=8092
USER 101:101
EXPOSE 8092
CMD ["node", "world.mjs"]

# The board server is run as it is written: Node strips the types itself, and there are no packages to install.
FROM node:24-alpine AS board
WORKDIR /app
COPY package.json ./
COPY server server
# With them it plays every run again, so they have to be those of the page beside it.
COPY --from=build /app/dist/rules.js rules.js
# Runs as uid 101, like nginx, and writes only to /data.
RUN mkdir /data && chown 101:101 /data
USER 101:101
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8081 BOARD_FILE=/data/board.sqlite RULES_FILE=/app/rules.js
EXPOSE 8081
CMD ["node", "--max-old-space-size=64", "server/main.ts"]

# Runs as uid 101 and writes only to /tmp, so the root filesystem can be read-only.
FROM nginxinc/nginx-unprivileged:1.30-alpine AS web
COPY deploy/nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY deploy/nginx/site.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
