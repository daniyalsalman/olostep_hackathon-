# Build from the repository root: docker build -f apps/worker/Dockerfile .
FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @avp/worker build
RUN pnpm --filter @avp/worker deploy --prod --legacy /out

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/package.json ./package.json
COPY --from=build /repo/apps/worker/dist ./dist
USER node
EXPOSE 8081
HEALTHCHECK CMD wget -qO- http://127.0.0.1:8081/health/live || exit 1
CMD ["node", "dist/main.js"]
