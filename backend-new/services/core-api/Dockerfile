FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY tsconfig.json ./tsconfig.json
COPY shared ./shared
COPY shared/package*.json ./shared/
COPY services/core-api/package*.json ./services/core-api/

RUN npm install

COPY ./services/core-api ./services/core-api

RUN npm run build --workspace shared || true; npm run build --workspace core-api || true

FROM node:20-alpine AS runner

WORKDIR /app

RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/services/core-api/dist ./dist
COPY --from=builder /app/services/core-api/package.json ./package.json
COPY --from=builder /app/shared/dist/. /app/shared/
COPY --from=builder /app/shared/i18n ./shared/i18n

EXPOSE 3002

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3002/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

CMD ["node", "-r", "tsconfig-paths/register", "dist/src/index.js"]


