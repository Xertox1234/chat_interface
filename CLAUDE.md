# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an **AI-Guided Learning Platform** that provides interactive coding lessons with step-by-step progression, AI-generated instructions, and TTS narration. The platform features a split-screen interface with AI guidance on the left and an interactive code editor on the right.

### Stack
- **Frontend**: React 19 + TypeScript 5.8 + Vite 7 + TailwindCSS 4.1 + CodeMirror 6 + Sentry
- **Backend**: Node.js + Express + TypeScript + PostgreSQL 15 + OpenAI API + Winston + Sentry  
- **Database**: PostgreSQL with step-based lesson system and progress tracking
- **AI Services**: OpenAI GPT-4 for instruction generation + TTS Nova voice for narration
- **Infrastructure**: Docker Compose with Redis, pgAdmin, Nginx, Prometheus + Grafana
- **Security**: CSRF protection, rate limiting, JWT with entropy validation, container hardening
- **Testing**: Jest 30 + Supertest with security-focused test suites and CI/CD pipeline
- **Logging**: Winston (backend) + Sentry (frontend/backend) with request correlation

## Development Commands

### Backend (from `/backend/`)
```bash
npm run dev          # Start development server with nodemon
npm run build        # Compile TypeScript to dist/
npm run start        # Run production build from dist/
npm run test         # Run all tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage report
npm run test:security # Run security-specific tests only
npm run test:unit    # Run unit tests only  
npm run test:integration # Run integration tests only
NODE_ENV=test jest tests/unit/auth.test.ts  # Run single test file
NODE_ENV=test jest --testNamePattern="should validate JWT tokens"  # Run specific test
npm run db:init      # Initialize database schema
npm run db:create    # Create database and tables
npm run db:seed      # Seed database with sample data
npm run db:reset     # Drop, create, and seed database
npm run db:drop      # Drop all database objects
npm run db:test:setup # Setup test database
```

### Frontend (from `/frontend/`)
```bash
npm run dev          # Start Vite development server
npm run build        # Build for production (TypeScript + Vite)
npm run lint         # Run ESLint
npm run preview      # Preview production build
```

### Docker Development
```bash
docker-compose up -d                              # Start all services
docker-compose --profile dev up -d                # Include pgAdmin + Redis Commander
docker-compose --profile production up            # Production with Nginx
docker-compose -f docker-compose.yml -f docker-compose.production.yml up  # Production with monitoring
docker-compose down                               # Stop all services
```

## Architecture Overview

### AI-Guided Learning System
- **Step-based lesson progression** with `lesson_steps` table linking to main lessons
- **StepContext** (`frontend/src/contexts/StepContext.tsx`) manages lesson state and AI interactions
- **AI Agent Service** (`backend/src/services/aiAgentService.ts`) generates contextual instructions using OpenAI GPT-4
- **TTS Service** (`backend/src/services/ttsService.ts`) creates narration audio with caching
- **Code Validation Service** pattern matching and rule-based validation for user code
- **Split-screen UI**: LeftColumn (AI guidance) + RightColumn (interactive code editor)

### Authentication & Authorization
- **JWT-based authentication** with access/refresh token pattern
- **Role-based access control**: student, instructor, admin
- **AuthContext** (`src/contexts/AuthContext.tsx`) provides auth state management
- **ProtectedRoute** component handles route-level authorization
- **Middleware** (`backend/src/middleware/auth.ts`) validates JWT tokens with `optionalAuth` for demo mode

### Database Architecture
- **Connection pooling** via `pg` with configurable pool settings  
- **Migration system** with TypeScript migrations in `src/database/migrate.ts`
- **Extended lesson system**: `lesson_steps` table with step types (instruction, code, quiz, validation, explanation)
- **Progress tracking**: `user_lesson_sessions` and `user_progress` tables track step completion
- **Audio caching**: `cached_audio` table stores TTS audio files by content hash
- **Service layer** abstracts database operations (UserService, CourseService, LessonService)

### Request Flow & Logging
1. **Request ID generation** via UUID middleware on every request
2. **Request logging** middleware captures HTTP details 
3. **Winston structured logging** with daily file rotation in `logs/` directory
4. **Sentry error tracking** with user context and request correlation
5. **Performance monitoring** tracks API response times and slow operations

### Frontend State Management
- **StepContext** manages lesson progression, AI interactions, and user code
- **React Context** for global state (Auth, Gamification) 
- **Custom hooks** for reusable logic (useAsync, useErrorHandling, usePerformanceMonitoring)
- **Error boundaries** with Sentry integration for crash reporting
- **Performance monitoring** tracks render times and API calls

### Code Editor Integration  
- **CodeMirror 6** with syntax highlighting for JavaScript/Python via InteractiveCodeEditor
- **Real-time validation** through API endpoints with pattern matching
- **Line highlighting** for AI-guided code explanations
- **Theme support** (dark mode via `@codemirror/theme-one-dark`)

### AI Services Integration
- **OpenAI GPT-4** generates contextual step instructions based on lesson progress
- **OpenAI TTS** creates narration audio with Nova voice, cached by content hash
- **Mock responses** when OpenAI API key not configured for development
- **Fallback instructions** ensure lessons work without AI dependency

### TTS (Text-to-Speech) System
- **Content-based caching** using SHA-256 hashes in `cached_audio` table
- **Audio file storage** in `uploads/audio/` directory with organized structure
- **Path traversal protection** with comprehensive filename validation
- **AudioPlayer component** for seamless playback integration with StepContext
- **Nova voice model** from OpenAI TTS API for high-quality narration

### Admin System
- **Complete admin dashboard** with user management, analytics, and course oversight
- **Role-based admin access** via `/api/admin` routes with JWT role validation
- **User management** with CRUD operations, role assignment, and activity tracking
- **Real-time analytics** showing platform statistics, user engagement, and course performance
- **Admin services** (`adminService.ts`, `analyticsService.ts`) for comprehensive platform management
- **AI content generation and review** workflow for course creation and quality control

## Environment Configuration

### Backend `.env` Variables
```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=learning_platform_dev
DB_USER=postgres
DB_PASSWORD=postgres

# JWT
JWT_SECRET=your-jwt-secret
JWT_REFRESH_SECRET=your-refresh-secret
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# OpenAI (for AI instruction generation and TTS)
OPENAI_API_KEY=your-openai-api-key

# Server
NODE_ENV=development
PORT=9000
FRONTEND_URL=http://localhost:9001

# Security
BCRYPT_ROUNDS=10
SESSION_SECRET=your-session-secret
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100

# Audio Service
AUDIO_CACHE_DIR=./audio_cache
TTS_VOICE=nova

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_DIR=./uploads

# Production services (docker-compose.production.yml)
REDIS_PASSWORD=your-redis-password
GRAFANA_ADMIN_PASSWORD=your-grafana-password

# Logging (optional)
SENTRY_DSN=your-sentry-dsn
```

### Frontend `.env` Variables
```env
# API Configuration (handled by Vite proxy in vite.config.ts)
VITE_API_BASE_URL=http://localhost:9000

# Monitoring (optional)
VITE_SENTRY_DSN=your-sentry-dsn
VITE_ENABLE_SENTRY=true
VITE_ENABLE_PERFORMANCE_MONITORING=true
```

### Vite Proxy Configuration
The frontend uses Vite's proxy to route `/api/*` requests to the backend:
```typescript
// vite.config.ts
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:9000',
      changeOrigin: true
    }
  }
}
```

## Key Patterns & Conventions

### Lesson Development Workflow
1. **Create lesson steps** in `lesson_steps` table with appropriate `step_type`
2. **Use `optionalAuth` middleware** for demo-friendly endpoints  
3. **Provide fallback content** in StepContext for when AI generation fails
4. **Keep AI instructions short** (2-3 sentences) for TTS narration
5. **Test both authenticated and demo modes** for lesson endpoints

### Error Handling
- **Backend**: Use `logger.error()` with structured context, not `console.error`
- **Frontend**: Use `captureError()` from Sentry config with user context
- **Always include request ID** in error logs for correlation
- **Type errors properly** as `Error` before accessing properties

### Database Operations
- **Always use connection pool** (`import pool from '../config/database'`)
- **Use parameterized queries** to prevent SQL injection
- **Handle connection errors gracefully** with proper logging
- **Include user context** in service operations for audit trails

### API Route Structure
- **Use `optionalAuth` for lesson/demo endpoints** to support unauthenticated users
- **Admin routes** (`/api/admin/*`) require admin role authentication via `AuthMiddleware.authenticate`
- **Consistent error responses** with status codes and messages
- **Request validation** before processing  
- **Default to demo user ID (5)** when no authentication provided
- **Structured logging** with request context (user ID, request ID)

### Frontend Component Patterns
- **StepContext integration** for lesson-related components
- **Error boundaries** wrap major component trees
- **Loading states** for async operations with `isLoading` from StepContext
- **AudioPlayer component** for TTS narration integration
- **Split-screen layout** with LeftColumn/RightColumn pattern
- **Admin components** (`AdminDashboard`, `UserManagement`) use tab-based navigation
- **Modal patterns** for user details, editing, and confirmations

## Logging & Monitoring

### Winston Logging (Backend)
- **Structured JSON logs** in production
- **Daily file rotation** with compression
- **Log levels**: error, warn, info, debug
- **Request correlation** via UUID middleware

### Sentry Integration (Frontend/Backend)
- **Error tracking** with full stack traces and context
- **Performance monitoring** for API calls and renders
- **User session replay** for debugging
- **Custom breadcrumbs** for user action tracking

### Database Connection
- **Health checks** on startup and periodic intervals
- **Graceful shutdown** handling with connection cleanup
- **Connection pooling** with configurable limits

## Testing & Quality

### Test Infrastructure
- **Jest 30** testing framework with TypeScript support via ts-jest
- **Supertest** for API integration testing with full request/response validation
- **Security-focused testing** with dedicated configuration (`jest.security.config.js`)
- **Coverage reporting** with lcov and HTML output for CI/CD integration
- **Separate test database** setup for integration tests (`learning_platform_test`)
- **Sequential test execution** (`maxWorkers: 1`) to prevent database conflicts
- **CI/CD pipeline** with multi-stage security scanning (Trivy, Semgrep, npm audit)
- **Test isolation** with proper setup/teardown and database cleanup

### Test File Organization
```
tests/
├── unit/           # Unit tests for services and utilities
├── integration/    # API endpoint integration tests
├── security/       # Security middleware focused tests
└── utils/          # Shared test utilities and helpers
```

### Code Quality
- **TypeScript strict mode** with proper error typing (cast to `Error` before property access)
- **ESLint** with React and TypeScript rules
- **Security middleware testing** for CSRF, rate limiting, and path traversal protection
- **Docker security scanning** in CI pipeline
- **Type-only imports** when `verbatimModuleSyntax` is enabled

## Admin Access & Demo Credentials

### Admin Login
- **Email**: `admin@learningplatform.com`
- **Password**: `admin123`
- **Access**: Full admin dashboard with user management, analytics, and system oversight

### Demo User
- **User ID**: 5 (default for unauthenticated lesson access)
- **Email**: `demo@example.com`
- **Role**: student (for testing lesson functionality)

## Authentication Flow

### JWT Token Structure
- **Access Token**: 15-minute expiration, contains `userId`, `email`, `role`
- **Refresh Token**: 7-day expiration for seamless session renewal
- **Role-based routing**: Admin users see `AdminDashboard`, others see `SplitLayout`

### AuthMiddleware Usage
- `AuthMiddleware.authenticate` - Required authentication, fails without valid token
- `AuthMiddleware.optionalAuth` - Optional authentication, continues without token
- `AuthMiddleware.requireAdmin` - Admin role required, used for `/api/admin/*` routes

## Security Infrastructure

### Container Security
- **Non-root execution** for all containers with dedicated users (nginxapp, appuser)
- **Resource limits** and security constraints in docker-compose configurations
- **Read-only filesystems** where possible with tmpfs for temporary storage
- **Security scanning** with Trivy for container vulnerabilities

### Security Middleware
- **CSRF protection** with one-time token usage and user association
- **Enhanced rate limiting** with dual IP/user tracking and progressive penalties
- **Path traversal protection** in TTS service with filename validation
- **JWT secret validation** with entropy checking and pattern detection
- **Security headers** (CSP, X-Frame-Options, X-XSS-Protection) in nginx configuration

### CI/CD Security Gates
- **Multi-stage security scanning** prevents deployment of vulnerable code
- **Docker image scanning** before production deployment  
- **Security policy enforcement** fails pipeline on high/critical vulnerabilities
- **Integration testing** with security verification in staging environment

When working with this codebase, always maintain the established patterns for logging, error handling, request correlation, and security middleware to ensure production observability and security compliance.