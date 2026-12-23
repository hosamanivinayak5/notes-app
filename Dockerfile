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
COPY --from=build /app/web/dist web/dist

USER node
EXPOSE 8080
CMD ["npm", "run", "start", "--workspace", "@notes/api"]
