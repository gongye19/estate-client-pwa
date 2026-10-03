FROM oven/bun:1.3.12 AS bun
FROM node:25.9.0-bookworm-slim AS build
WORKDIR /app
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:25.9.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 COLLECTOR_DB_PATH=/data/collector.sqlite
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/evidence ./evidence
COPY --from=build /app/src/lib ./src/lib
COPY --from=build /app/scripts ./scripts
EXPOSE 3000
CMD ["node", "--experimental-strip-types", "scripts/start-cloud.ts"]
