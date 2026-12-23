FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
COPY api/package.json api/package.json
COPY web/package.json web/package.json
RUN npm ci

COPY api api
COPY web web
RUN npm run build --workspace @notes/web

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY api/package.json api/package.json
COPY web/package.json web/package.json
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/api api

USER node
CMD ["npm", "run", "start", "--workspace", "@notes/api"]

FROM node:22-alpine AS web
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /app/web/dist ./dist
COPY --chown=node:node web/server.js ./server.js
USER node
CMD ["node", "server.js"]
