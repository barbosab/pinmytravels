# Pin My Travels: the Node server and the migrate job. No settings are baked
# in; everything comes from environment variables (docs/configuration.md).
FROM docker.io/library/node:24-alpine AS build
WORKDIR /src
# The lockfile is written by npm 11.
RUN npm install -g npm@11.20.0
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && test -s .output/server/index.mjs && test -s .output/jobs/migrate.mjs

FROM docker.io/library/node:24-alpine
ARG VERSION=dev
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    APP_VERSION=${VERSION}
LABEL org.opencontainers.image.title="Pin My Travels" \
      org.opencontainers.image.description="Pin the places you've been and want to go." \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version=${VERSION}
WORKDIR /app
COPY --from=build /src/.output ./.output
# The image's unprivileged user (uid 1000).
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/healthz || exit 1
CMD ["node", ".output/server/index.mjs"]
