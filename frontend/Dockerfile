# Frontend Dockerfile - Security Hardened
FROM node:18-alpine AS base

# Security: Update packages and install minimal dependencies
RUN apk update && apk upgrade && \
    apk add --no-cache curl && \
    rm -rf /var/cache/apk/* && \
    npm audit fix

WORKDIR /app

# Copy package files
COPY package*.json ./

# Development stage
FROM base AS development
RUN npm ci
COPY . .
EXPOSE 9001
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "9001"]

# Build stage
FROM base AS build
RUN npm ci
COPY . .
RUN npm run build

# Production stage
FROM nginx:alpine AS production

# Security: Update packages and install minimal dependencies
RUN apk update && apk upgrade && \
    apk add --no-cache curl dumb-init && \
    rm -rf /var/cache/apk/*

# Security: Remove default nginx content and configs
RUN rm -rf /usr/share/nginx/html/* && \
    rm -rf /etc/nginx/conf.d/default.conf

# Copy built application with proper ownership
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html

# Copy nginx configuration
COPY --chown=nginx:nginx nginx.conf /etc/nginx/conf.d/default.conf

# Security: Create non-root nginx user with specific permissions
RUN addgroup -g 1001 -S nginxapp && \
    adduser -S nginxapp -u 1001 -G nginxapp -h /var/cache/nginx -s /sbin/nologin

# Security: Set proper file permissions
RUN chown -R nginxapp:nginxapp /usr/share/nginx/html && \
    chown -R nginxapp:nginxapp /var/cache/nginx && \
    chown -R nginxapp:nginxapp /var/log/nginx && \
    chown -R nginxapp:nginxapp /etc/nginx/conf.d && \
    touch /var/run/nginx.pid && \
    chown nginxapp:nginxapp /var/run/nginx.pid && \
    chmod -R 755 /usr/share/nginx/html && \
    chmod -R 750 /etc/nginx/conf.d

# Security: Remove unnecessary packages and files
RUN apk del --purge && \
    rm -rf /var/cache/apk/* && \
    find /usr/share/nginx/html -name "*.map" -delete

# Security: Switch to non-root user  
USER nginxapp

# Security: Use non-privileged port
EXPOSE 8080

# Security: Enhanced health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:8080/health || exit 1

# Security: Use dumb-init and configure nginx for non-root
ENTRYPOINT ["dumb-init", "--"]
CMD ["nginx", "-g", "daemon off; pid /var/run/nginx.pid;"]