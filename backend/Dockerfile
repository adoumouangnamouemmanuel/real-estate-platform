FROM node:24-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/package*.json ./backend/
COPY database/full-database-design/package*.json ./database/full-database-design/
RUN npm ci --prefix backend && npm ci --prefix database/full-database-design
COPY database/full-database-design/schema.prisma ./database/full-database-design/
COPY database/full-database-design/migrations ./database/full-database-design/migrations
COPY database/full-database-design/seeds ./database/full-database-design/seeds
COPY database/full-database-design/tsconfig.json ./database/full-database-design/
COPY backend/tsconfig.json ./backend/
COPY backend/src ./backend/src
ENV DATABASE_URL=postgresql://unused:unused@localhost:5432/unused DIRECT_URL=postgresql://unused:unused@localhost:5432/unused
RUN npm run db:generate --prefix backend && npm run build --prefix backend
WORKDIR /app/backend

FROM build AS dependencies
RUN npm prune --omit=dev --prefix /app/backend

FROM node:24-bookworm-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY --from=dependencies /app/backend/node_modules ./node_modules
COPY --from=build /app/backend/dist ./dist
COPY backend/package.json ./package.json
RUN mkdir -p /data/uploads && chown node:node /data/uploads
ENV NODE_ENV=production PORT=4000 UPLOAD_DIR=/data/uploads
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:4000/api/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","dist/server.js"]
