# =============================================================
# Production Dockerfile for Render.com + Neon PostgreSQL
# Powered by Bun + React + Express + Prisma + Better Auth
# =============================================================

# ── Stage 1: Build Frontend (Client) ─────────────────────────
FROM oven/bun:1 AS client-builder
WORKDIR /app/client

COPY client/package.json client/bun.lock ./
RUN bun install --frozen-lockfile

COPY client/ ./
RUN bun run build

# ── Stage 2: Build Backend (Server with PostgreSQL Prisma) ───
FROM oven/bun:1 AS server-builder
WORKDIR /app/server

RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY server/package.json server/bun.lock ./
RUN bun install --frozen-lockfile

COPY server/ ./

# Switch Prisma datasource provider to PostgreSQL for Neon DB
RUN sed -i 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma
RUN bunx prisma generate
RUN bun run build

# ── Stage 3: Production Runner ────────────────────────────────
FROM oven/bun:1 AS runner
WORKDIR /app/server

RUN apt-get update -y && apt-get install -y openssl dumb-init && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=5001

# Copy server dependencies, source, generated PostgreSQL Prisma client, and compiled dist
COPY --from=server-builder /app/server/package.json ./
COPY --from=server-builder /app/server/node_modules ./node_modules
COPY --from=server-builder /app/server/src ./src
COPY --from=server-builder /app/server/dist ./dist
COPY --from=server-builder /app/server/prisma ./prisma

# Copy compiled frontend assets so Express can serve the SPA directly
COPY --from=client-builder /app/client/dist /app/client/dist

EXPOSE 5001

# Sync schema to Neon PostgreSQL, auto-seed on first boot, and start FeeFlow
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["sh", "-c", "bunx prisma db push --skip-generate --accept-data-loss && bun run src/seedIfEmpty.ts && bun run src/index.ts"]
