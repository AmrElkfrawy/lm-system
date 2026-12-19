# "frontend" is the frontend/ folder, see additional_contexts in docker-compose.prod.yml
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=frontend package.json package-lock.json ./
RUN npm ci
COPY --from=frontend . .
# Shows "Continue with Google" when set, see docker-compose.prod.yml
ARG VITE_GOOGLE_CLIENT_ID
RUN npm run build

FROM nginx:1.31-alpine
COPY default.conf /etc/nginx/conf.d/
COPY locations.conf proxy.conf headers.conf /etc/nginx/site/
COPY --from=build /app/dist /srv/app
