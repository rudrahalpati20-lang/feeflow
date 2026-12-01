# =============================================================
# Multi-Stage Dockerfile for FeeFlow (CampusPay Academic ERP)
# Powered by Bun + React + Express + Prisma + Better Auth
# =============================================================

# ── Stage 1: Build Frontend (Client) ─────────────────────────
FROM oven/bun:1 AS client-builder
WORKDIR /app/client

COPY client/package.json client/bun.lock ./
RUN bun install --frozen-lockfile

COPY client/ ./
RUN bun run build

# ── Stage 2: Build Backend (Server) ──────────────────────────
FROM oven/bun:1 AS server-builder
WORKDIR /app/server

RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*

COPY server/package.json server/bun.lock ./
RUN bun install --frozen-lockfile

COPY server/ ./
RUN bunx prisma generate
RUN bun run build

# ── Stage 3: Production Runner ────────────────────────────────
FROM oven/bun:1 AS runner
WORKDIR /app/server

RUN apt-get update -y && apt-get install -y openssl dumb-init && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=5001
ENV DATABASE_URL="file:./prisma/dev.db"

# Copy server dependencies, source, generated Prisma client, and compiled dist
COPY --from=server-builder /app/server/package.json ./
COPY --from=server-builder /app/server/node_modules ./node_modules
COPY --from=server-builder /app/server/src ./src
COPY --from=server-builder /app/server/dist ./dist
COPY --from=server-builder /app/server/prisma ./prisma

# Copy pre-seeded dev.db if available
COPY server/prisma/dev.db* ./prisma/

# Copy compiled frontend assets so Express can serve the SPA directly
COPY --from=client-builder /app/client/dist /app/client/dist

EXPOSE 5001

# Bootstraps schema if needed and starts FeeFlow server with Bun + Gmail IMAP listener
ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["sh", "-c", "if [ ! -f /app/server/prisma/dev.db ]; then bunx prisma db push --skip-generate && bun run src/seed.ts; else bunx prisma db push --skip-generate; fi && bun run src/index.ts"]
