# Haq Saathi: one container that serves the API and the built website (Google Cloud Run, Render, etc.)
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/package-lock.json frontend/
RUN npm ci --omit=dev && npm ci --prefix frontend
COPY . .
RUN npm --prefix frontend run build && rm -rf frontend/node_modules

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app /app
# Cloud Run sets PORT (8080); the server reads it.
EXPOSE 8080
CMD ["node", "backend/server.js"]
