import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { env } from '../config/environment';
import logger from '../config/logger';

interface CSRFToken {
  token: string;
  createdAt: number;
  userId?: string;
}

// In-memory token store (use Redis in production)
const tokenStore = new Map<string, CSRFToken>();

// Token expiry time (1 hour)
const TOKEN_EXPIRY = 60 * 60 * 1000;

// Clean expired tokens every 10 minutes (only in non-test environments)
let cleanupInterval: NodeJS.Timeout | undefined;

if (process.env.NODE_ENV !== 'test') {
  cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const [key, value] of tokenStore.entries()) {
      if (now - value.createdAt > TOKEN_EXPIRY) {
        tokenStore.delete(key);
      }
    }
  }, 10 * 60 * 1000);
}

// Export cleanup function for testing
export const cleanupCSRFTokens = () => {
  tokenStore.clear();
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
  }
};

/**
 * Generate a secure CSRF token
 */
export const generateCSRFToken = (): string => {
  return crypto.randomBytes(32).toString('hex');
};

/**
 * Store CSRF token with user association
 */
export const storeCSRFToken = (token: string, userId?: string): void => {
  tokenStore.set(token, {
    token,
    createdAt: Date.now(),
    userId
  });
};

/**
 * Validate CSRF token
 */
export const validateCSRFToken = (token: string, userId?: string): boolean => {
  const storedToken = tokenStore.get(token);
  
  if (!storedToken) {
    return false;
  }
  
  // Check if token is expired
  if (Date.now() - storedToken.createdAt > TOKEN_EXPIRY) {
    tokenStore.delete(token);
    return false;
  }
  
  // If userId is provided, check it matches
  if (userId && storedToken.userId && storedToken.userId !== userId) {
    return false;
  }
  
  // Token is valid, delete it (one-time use)
  tokenStore.delete(token);
  return true;
};

/**
 * CSRF protection middleware
 */
export const csrfProtection = (req: Request, res: Response, next: NextFunction): void => {
  // Skip CSRF for safe methods
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  
  // Skip CSRF for API endpoints that use JWT authentication
  if (req.path.startsWith('/api/auth/login') || 
      req.path.startsWith('/api/auth/register') ||
      req.path.startsWith('/api/auth/refresh')) {
    return next();
  }
  
  // Get CSRF token from header or body
  const token = req.headers['x-csrf-token'] as string || 
                req.body._csrf || 
                req.query._csrf as string;
  
  if (!token) {
    logger.warn('CSRF token missing', { 
      path: req.path, 
      method: req.method,
      ip: req.ip 
    });
    res.status(403).json({ 
      error: 'CSRF token missing',
      message: 'Request requires CSRF token'
    });
    return;
  }
  
  // Get user ID from authenticated request
  const userId = (req as any).user?.id;
  
  if (!validateCSRFToken(token, userId)) {
    logger.warn('Invalid CSRF token', { 
      path: req.path, 
      method: req.method,
      ip: req.ip,
      userId 
    });
    res.status(403).json({ 
      error: 'Invalid CSRF token',
      message: 'CSRF token is invalid or expired'
    });
    return;
  }
  
  next();
};

/**
 * CSRF token endpoint middleware
 */
export const csrfTokenEndpoint = (req: Request, res: Response): void => {
  const token = generateCSRFToken();
  const userId = (req as any).user?.id;
  
  storeCSRFToken(token, userId);
  
  res.json({ 
    csrfToken: token,
    expiresIn: TOKEN_EXPIRY 
  });
};

/**
 * Optional CSRF protection for specific routes
 */
export const optionalCSRFProtection = (req: Request, res: Response, next: NextFunction): void => {
  // If token is provided, validate it
  const token = req.headers['x-csrf-token'] as string || 
                req.body._csrf || 
                req.query._csrf as string;
  
  if (token) {
    const userId = (req as any).user?.id;
    if (!validateCSRFToken(token, userId)) {
      logger.warn('Invalid CSRF token (optional)', { 
        path: req.path, 
        method: req.method,
        ip: req.ip 
      });
      res.status(403).json({ 
        error: 'Invalid CSRF token',
        message: 'CSRF token is invalid or expired'
      });
      return;
    }
  }
  
  next();
};

// Export middleware functions
export default {
  csrfProtection,
  csrfTokenEndpoint,
  optionalCSRFProtection,
  generateCSRFToken,
  storeCSRFToken,
  validateCSRFToken
};