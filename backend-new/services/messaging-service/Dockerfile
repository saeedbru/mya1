FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY tsconfig.json ./tsconfig.json
COPY shared ./shared
COPY shared/package*.json ./shared/
COPY services/messaging-service/package*.json ./services/messaging-service/

RUN npm install

COPY ./services/messaging-service ./services/messaging-service

RUN npm run build --workspace shared || true; npm run build --workspace messaging-service || true

FROM node:20-alpine AS runner

WORKDIR /app

RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/services/messaging-service/dist ./dist
COPY --from=builder /app/services/messaging-service/package.json ./package.json
COPY --from=builder /app/shared/dist/. /app/shared/
COPY --from=builder /app/shared/i18n ./shared/i18n

USER nodejs

EXPOSE 3004

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3004/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

CMD ["node", "-r", "tsconfig-paths/register", "dist/src/index.js"]


