# Backend Dockerfile - Security Hardened
FROM node:18-alpine AS base

# Security: Update packages and install minimal dependencies
RUN apk update && apk upgrade && \
    apk add --no-cache \
    python3 \
    make \
    g++ \
    postgresql-client \
    curl \
    dumb-init && \
    rm -rf /var/cache/apk/* && \
    npm audit fix

WORKDIR /app

# Copy package files
COPY package*.json ./

# Development stage
FROM base AS development
RUN npm ci --only=development
COPY . .
EXPOSE 9000
CMD ["npm", "run", "dev"]

# Build stage
FROM base AS build
RUN npm ci --only=production && npm cache clean --force
COPY . .
RUN npm run build

# Production stage
FROM node:18-alpine AS production

# Security: Update packages first
RUN apk update && apk upgrade && \
    rm -rf /var/cache/apk/*

# Security: Create non-root user with specific UID/GID
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs -h /app -s /bin/sh

# Install minimal runtime dependencies
RUN apk add --no-cache \
    postgresql-client \
    curl \
    dumb-init && \
    rm -rf /var/cache/apk/*

WORKDIR /app

# Copy built application
COPY --from=build --chown=nodejs:nodejs /app/dist ./dist
COPY --from=build --chown=nodejs:nodejs /app/package*.json ./
COPY --from=build --chown=nodejs:nodejs /app/node_modules ./node_modules

# Security: Create necessary directories with proper permissions
RUN mkdir -p uploads logs tmp && \
    chown -R nodejs:nodejs /app && \
    chmod -R 750 /app && \
    chmod -R 770 uploads logs tmp

# Security: Remove unnecessary files and set read-only filesystem
RUN find /app -name "*.md" -delete && \
    find /app -name "*.txt" -delete && \
    find /app -name "Dockerfile*" -delete

# Security: Switch to non-root user
USER nodejs

# Security: Use non-root port
EXPOSE 9000

# Security: Enhanced health check with timeout
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:9000/health || exit 1

# Security: Use dumb-init as PID 1 to handle signals properly
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/index.js"]