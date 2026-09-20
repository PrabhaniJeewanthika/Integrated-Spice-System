# ── Stage 1: Build React app ─────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
# Point API at backend service (override in production via REACT_APP_API_URL)
ARG REACT_APP_API_URL=/api
ENV REACT_APP_API_URL=$REACT_APP_API_URL
ENV CI=false
ENV GENERATE_SOURCEMAP=false

RUN npm run build

# ── Stage 2: Serve with Nginx ────────────────────────────────────────────
FROM nginx:alpine

COPY --from=builder /app/build /usr/share/nginx/html

# Nginx config uses __PORT__ placeholder (not $PORT — prevents shell expansion at build time).
RUN printf 'server {\n\
  listen __PORT__;\n\
  root /usr/share/nginx/html;\n\
  index index.html;\n\
  location / { try_files $uri $uri/ /index.html; }\n\
  location /api/ {\n\
      proxy_pass http://backend:8000/api/;\n\
      proxy_set_header Host $host;\n\
      proxy_set_header X-Real-IP $remote_addr;\n\
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n\
      proxy_set_header X-Forwarded-Proto $scheme;\n\
  }\n\
  location /admin/ {\n\
      proxy_pass http://backend:8000/admin/;\n\
      proxy_set_header Host $host;\n\
  }\n\
  location /static/admin/ {\n\
      proxy_pass http://backend:8000/static/admin/;\n\
  }\n\
  location /static/rest_framework/ {\n\
      proxy_pass http://backend:8000/static/rest_framework/;\n\
  }\n\
  location /media/ {\n\
      proxy_pass http://backend:8000/media/;\n\
  }\n\
  gzip on;\n\
  gzip_types text/plain text/css application/json application/javascript;\n\
}\n' > /etc/nginx/conf.d/default.conf

# Railway provides $PORT at runtime. Replace placeholder then start nginx.
CMD ["/bin/sh", "-c", "sed -i \"s/__PORT__/${PORT:-80}/g\" /etc/nginx/conf.d/default.conf && nginx -g 'daemon off;'"]

EXPOSE 80
