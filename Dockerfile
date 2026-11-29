# Stage 1: Build Vite/React bundle without downloading Electron binary
FROM node:20-alpine AS builder

WORKDIR /app

ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

COPY package*.json ./
RUN npm install

COPY . .
RUN npm run build

# Stage 2: Serve static bundle via Nginx on port 3000
FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
