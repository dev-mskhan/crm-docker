# Phase 1 dev image:  ~400MB (node + source + devDeps + ts-node-dev)
# Phase 2 prod image: ~150MB backend / ~25MB frontend
# Reduction achieved by:
#   - multi-stage build (throw away builder stage)
#   - npm ci --only=production (no devDependencies in final image)
#   - no TypeScript compiler in final image
#   - no source .ts files in final image
#   - alpine base images throughout

FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runtime
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY package*.json ./
RUN npm ci --only=production
COPY --from=builder /app/dist ./dist
RUN chown -R appuser:appgroup /app
USER appuser
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=40s \
  CMD wget -qO- http://localhost:5000/api/health || exit 1
CMD ["node", "dist/server.js"]
