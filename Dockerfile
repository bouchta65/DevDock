FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build && npm prune --omit=dev --ignore-scripts
FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY shared ./shared
COPY server/web ./server/web
COPY server/services/integrations.ts ./server/services/integrations.ts
RUN mkdir data && chown node:node data
USER node
EXPOSE 8080
CMD ["node","server/web/start.ts"]
