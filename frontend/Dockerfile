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
# Accept build-time env so Vite can bake the API URL into the bundle
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM node:20-alpine AS production
WORKDIR /app
COPY --from=builder /app/dist ./dist

FROM nginx:alpine AS runtime
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=production /app/dist /usr/share/nginx/html
COPY nginx.frontend.conf /etc/nginx/conf.d/default.conf
RUN chown -R appuser:appgroup /usr/share/nginx/html && \
    chown -R appuser:appgroup /var/cache/nginx && \
    touch /var/run/nginx.pid && \
    chown appuser:appgroup /var/run/nginx.pid
USER appuser
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=10s --retries=3 --start-period=20s \
  CMD wget -qO- http://127.0.0.1:80 || exit 1
CMD ["nginx", "-g", "daemon off;"]
