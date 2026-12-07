FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN EXPO_PUBLIC_USE_MOCK_API=false npx expo export --platform web

FROM caddy:2.11-alpine
WORKDIR /app
COPY Caddyfile.render /etc/caddy/Caddyfile
COPY --from=build /app/dist ./dist
CMD ["sh", "-ec", ": \"${API_UPSTREAM:?Set API_UPSTREAM to the backend origin}\"; exec caddy run --config /etc/caddy/Caddyfile --adapter caddyfile"]
