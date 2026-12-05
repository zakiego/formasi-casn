# syntax=docker/dockerfile:1
# The share server (server/index.ts), self-hosted on the Mac mini as casn-og.
# The site itself is a Cloudflare Worker and doesn't use this image.
FROM node:24-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
# No install scripts: nothing the share server needs builds at install time.
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --ignore-scripts
COPY . .
# The bundle leaves out only resvg, a native module. pnpm keeps it next to its
# platform binding behind symlinks, so copy that folder with the links resolved.
RUN pnpm share:build \
 && mkdir -p /out/node_modules \
 && cp -rL node_modules/.pnpm/@resvg+resvg-js@*/node_modules/@resvg /out/node_modules/ \
 && cp -rL node_modules/@fontsource /out/node_modules/

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
USER node
# scripts/og.ts reads the theme tokens and fonts relative to the bundle's parent folder.
COPY --from=build --chown=node:node /app/dist-server ./dist-server
COPY --from=build --chown=node:node /app/src/index.css ./src/index.css
COPY --from=build --chown=node:node /out/node_modules ./node_modules
EXPOSE 3000
CMD ["node", "dist-server/index.mjs"]
