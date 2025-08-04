# Logging and Error Tracking Setup

This document outlines the comprehensive logging and error tracking system implemented in the Learning Platform.

## Overview

The platform now includes:
- **Backend**: Winston structured logging with file rotation and Sentry error tracking
- **Frontend**: Sentry error tracking with user context and performance monitoring
- **Request correlation**: UUID-based request tracking across the entire stack
- **Performance monitoring**: API call timing and render performance tracking

## Backend Logging (Winston + Sentry)

### Configuration

The backend uses Winston for structured logging with the following features:

- **Log Levels**: error, warn, info, debug
- **File Rotation**: Daily log files with automatic compression and cleanup
- **Console Output**: Colored and formatted logs in development
- **Structured JSON**: Machine-readable logs in production

### Log Files

Logs are stored in the `logs/` directory:
- `error-YYYY-MM-DD.log` - Error-level logs only
- `combined-YYYY-MM-DD.log` - All log levels
- `requests-YYYY-MM-DD.log` - HTTP request logs

### Environment Variables

```env
# Logging Configuration
LOG_LEVEL=info
LOG_DIR=logs
LOG_MAX_SIZE=20m
LOG_MAX_FILES=14d

# Sentry Configuration
SENTRY_DSN=your-sentry-dsn-url-here
SENTRY_TRACES_SAMPLE_RATE=0.1
SENTRY_PROFILES_SAMPLE_RATE=0.1
```

### Usage Examples

```typescript
import logger from '../config/logger';
import { captureError } from '../config/sentry';

// Structured logging
logger.info('User logged in', {
  userId: user.id,
  email: user.email,
  requestId: req.requestId
});

logger.error('Database error', {
  error: error.message,
  stack: error.stack,
  query: 'SELECT * FROM users'
});

// Sentry error tracking
captureError(error, {
  context: 'user_login',
  userId: user.id
}, {
  id: user.uuid,
  email: user.email
});
```

## Frontend Error Tracking (Sentry)

### Configuration

The frontend uses Sentry for:
- **Error tracking**: Automatic error capture with context
- **Performance monitoring**: API call timing and render performance
- **User sessions**: Session replay for debugging
- **Breadcrumbs**: User action tracking

### Environment Variables

```env
# Sentry Configuration
VITE_SENTRY_DSN=your-sentry-dsn
VITE_SENTRY_TRACES_SAMPLE_RATE=1.0
VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE=0.1
VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE=1.0

# Feature Flags
VITE_ENABLE_PERFORMANCE_MONITORING=true
VITE_ENABLE_ERROR_TRACKING=true
```

### Usage Examples

```typescript
import { captureError, addBreadcrumb, setUserContext } from '../config/sentry';
import { usePerformanceMonitoring } from '../hooks/usePerformanceMonitoring';

// Error tracking with context
captureError(error, {
  component: 'LoginForm',
  action: 'submit'
}, {
  id: user.uuid,
  email: user.email
});

// User action breadcrumbs
addBreadcrumb('User clicked login button', 'user-action', {
  email: formData.email
});

// Performance monitoring
const { measureApiCall } = usePerformanceMonitoring();

const result = await measureApiCall('auth/login', async () => {
  return await fetch('/api/auth/login', options);
}, { email });
```

## Request Correlation

### Request ID Middleware

Every request gets a unique UUID that's tracked across:
- HTTP headers (`X-Request-ID`)
- Backend logs
- Error reports
- Database operations

### Usage

```typescript
// Backend - automatically added to all requests
logger.info('Processing request', {
  requestId: req.requestId,
  userId: req.user?.id,
  endpoint: req.path
});

// Frontend - included in API calls
const headers = {
  'X-Request-ID': generateUUID(),
  'Content-Type': 'application/json'
};
```

## Performance Monitoring

### Backend Performance

- **HTTP request timing**: Morgan middleware logs request duration
- **Database query timing**: Custom logging in services
- **Slow operation detection**: Automatic alerts for operations > 1s

### Frontend Performance

- **API call timing**: Automatic measurement of all API calls
- **Render performance**: Component render time tracking
- **Page load metrics**: First Contentful Paint and load complete timing
- **Slow operation alerts**: Warnings for operations > 1s

### Usage

```typescript
// Frontend performance monitoring
const { measureApiCall, measureRender } = usePerformanceMonitoring();

// Measure API calls
const data = await measureApiCall('courses/list', fetchCourses);

// Measure render time
useEffect(() => {
  const renderStart = performance.now();
  // ... render logic
  const renderTime = performance.now() - renderStart;
  measureRender('CourseList', renderTime);
}, []);
```

## Error Context and User Tracking

### User Context

Both backend and frontend automatically include user context in error reports:

```typescript
// Automatically included in all errors
{
  user: {
    id: user.uuid,
    email: user.email,
    role: user.role,
    username: user.firstName + ' ' + user.lastName
  }
}
```

### Request Context

Backend errors include full request context:

```typescript
{
  requestId: req.requestId,
  method: req.method,
  url: req.url,
  ip: req.ip,
  userAgent: req.headers['user-agent'],
  userId: req.user?.id
}
```

## Log Analysis and Monitoring

### Production Monitoring

1. **Sentry Dashboard**: Real-time error tracking and performance monitoring
2. **Log Files**: Searchable structured logs for debugging
3. **Request Tracing**: Follow requests across the entire stack using request IDs

### Development Debugging

1. **Console Logs**: Formatted and colored logs in development
2. **Sentry Development**: Detailed error context and replay sessions
3. **Performance Warnings**: Automatic alerts for slow operations

### Log Queries

Since logs are structured JSON, you can easily query them:

```bash
# Find all errors for a specific user
grep '"userId":"user-123"' logs/error-*.log

# Find slow API calls
grep '"duration":[0-9][0-9][0-9][0-9]' logs/requests-*.log

# Find all requests for a specific endpoint
grep '"url":"/api/courses"' logs/requests-*.log
```

## Security Considerations

### Data Sanitization

- **Passwords**: Never logged or sent to Sentry
- **JWT Tokens**: Masked in logs and error reports
- **Personal Data**: Limited to necessary fields only
- **Request Bodies**: Logged size only, not content (for privacy)

### Sensitive Information

```typescript
// Safe logging
logger.info('User authentication', {
  userId: user.id,
  email: user.email,
  hasPassword: !!password, // Don't log actual password
  tokenPresent: !!token    // Don't log actual token
});
```

## Setup Instructions

### Backend Setup

1. Install dependencies (already done):
   ```bash
   npm install winston winston-daily-rotate-file @sentry/node @sentry/profiling-node uuid @types/uuid
   ```

2. Configure environment variables in `.env`:
   ```env
   SENTRY_DSN=your-sentry-dsn
   LOG_LEVEL=info
   LOG_DIR=logs
   ```

3. Create logs directory:
   ```bash
   mkdir -p logs
   ```

### Frontend Setup

1. Install dependencies (already done):
   ```bash
   npm install @sentry/react @sentry/browser
   ```

2. Configure environment variables in `.env`:
   ```env
   VITE_SENTRY_DSN=your-sentry-dsn
   VITE_ENABLE_SENTRY=true
   VITE_ENABLE_PERFORMANCE_MONITORING=true
   ```

### Sentry Account Setup

1. Create a Sentry account at https://sentry.io
2. Create two projects: one for backend (Node.js) and one for frontend (React)
3. Copy the DSN URLs to your environment variables
4. Configure alert rules and team notifications

## Troubleshooting

### Common Issues

1. **Logs not appearing**: Check `LOG_LEVEL` and file permissions on logs directory
2. **Sentry not working**: Verify DSN configuration and network connectivity
3. **Performance data missing**: Ensure sample rates are set appropriately
4. **Request IDs missing**: Check middleware order in Express app

### Debug Commands

```bash
# Check log files
ls -la logs/
tail -f logs/combined-$(date +%Y-%m-%d).log

# Test Sentry configuration
node -e "require('./src/config/sentry').initSentry(); console.log('Sentry configured')"

# Check Winston configuration
node -e "const logger = require('./src/config/logger').default; logger.info('Test log'); console.log('Winston configured')"
```

This logging system provides comprehensive visibility into application behavior, performance, and errors for both development and production environments.