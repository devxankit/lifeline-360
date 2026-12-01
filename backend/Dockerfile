# Lifeline 360 API (Express + Socket.IO). Build: docker build -t lifeline360-api backend
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts

FROM node:22-alpine
ENV NODE_ENV=production PORT=5000
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
# Run as the unprivileged "node" user that the image provides.
USER node
EXPOSE 5000
# Readiness = process up AND database reachable.
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/api/health/ready >/dev/null || exit 1
CMD ["node", "src/server.js"]
