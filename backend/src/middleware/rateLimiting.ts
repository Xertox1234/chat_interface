import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
import { env } from '../config/environment';
import { createErrorResponse } from '../utils/errorHandling';
import logger from '../config/logger';

// In-memory store for user-based rate limiting (use Redis in production)
interface RateLimitEntry {
  count: number;
  resetTime: number;
  penalties: number; // Progressive penalty multiplier
}

const userRateLimitStore = new Map<string, RateLimitEntry>();
const ipRateLimitStore = new Map<string, RateLimitEntry>();

// Clean expired entries every 5 minutes (only in non-test environments)
let cleanupInterval: NodeJS.Timeout | undefined;

if (process.env.NODE_ENV !== 'test') {
  cleanupInterval = setInterval(() => {
    const now = Date.now();
    
    // Clean user rate limits
    for (const [key, value] of userRateLimitStore.entries()) {
      if (now > value.resetTime) {
        userRateLimitStore.delete(key);
      }
    }
    
    // Clean IP rate limits
    for (const [key, value] of ipRateLimitStore.entries()) {
      if (now > value.resetTime) {
        ipRateLimitStore.delete(key);
      }
    }
  }, 5 * 60 * 1000);
}

// Export cleanup function for testing
export const cleanupRateLimits = () => {
  userRateLimitStore.clear();
  ipRateLimitStore.clear();
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
  }
};

/**
 * Combined IP and User-based rate limiting middleware
 */
export const enhancedRateLimit = (options: {
  windowMs: number;
  maxPerIP: number;
  maxPerUser: number;
  skipSuccessfulRequests?: boolean;
  message?: string;
  skipPaths?: string[];
}) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const userId = (req as any).user?.id?.toString();
    
    // Skip certain paths if specified
    if (options.skipPaths && options.skipPaths.some(path => req.path.startsWith(path))) {
      return next();
    }
    
    // Check IP-based rate limiting
    const ipKey = `ip:${ip}`;
    let ipEntry = ipRateLimitStore.get(ipKey);
    
    if (!ipEntry || now > ipEntry.resetTime) {
      ipEntry = { count: 0, resetTime: now + options.windowMs, penalties: 0 };
      ipRateLimitStore.set(ipKey, ipEntry);
    }
    
    // Calculate effective IP limit with penalties
    const effectiveIPLimit = Math.max(1, options.maxPerIP - (ipEntry.penalties * 10));
    
    if (ipEntry.count >= effectiveIPLimit) {
      // Increase penalty for repeated violations
      ipEntry.penalties = Math.min(ipEntry.penalties + 1, 10);
      
      logger.warn('IP rate limit exceeded', {
        requestId: req.requestId,
        ip,
        count: ipEntry.count,
        limit: effectiveIPLimit,
        penalties: ipEntry.penalties,
        endpoint: req.path,
        method: req.method
      });

      const response = createErrorResponse(
        new Error(options.message || 'Too many requests from this IP, please try again later'),
        req.requestId
      );
      
      res.set({
        'Retry-After': Math.ceil((ipEntry.resetTime - now) / 1000).toString(),
        'X-RateLimit-Limit': effectiveIPLimit.toString(),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': new Date(ipEntry.resetTime).toISOString()
      });
      
      return res.status(429).json(response);
    }
    
    // Check user-based rate limiting (if authenticated)
    if (userId) {
      const userKey = `user:${userId}`;
      let userEntry = userRateLimitStore.get(userKey);
      
      if (!userEntry || now > userEntry.resetTime) {
        userEntry = { count: 0, resetTime: now + options.windowMs, penalties: 0 };
        userRateLimitStore.set(userKey, userEntry);
      }
      
      // Calculate effective user limit with penalties
      const effectiveUserLimit = Math.max(1, options.maxPerUser - (userEntry.penalties * 5));
      
      if (userEntry.count >= effectiveUserLimit) {
        // Increase penalty for repeated violations
        userEntry.penalties = Math.min(userEntry.penalties + 1, 20);
        
        logger.warn('User rate limit exceeded', {
          requestId: req.requestId,
          userId,
          ip,
          count: userEntry.count,
          limit: effectiveUserLimit,
          penalties: userEntry.penalties,
          endpoint: req.path,
          method: req.method
        });

        const response = createErrorResponse(
          new Error(options.message || 'Too many requests from this user, please try again later'),
          req.requestId
        );
        
        res.set({
          'Retry-After': Math.ceil((userEntry.resetTime - now) / 1000).toString(),
          'X-RateLimit-Limit': effectiveUserLimit.toString(),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': new Date(userEntry.resetTime).toISOString()
        });
        
        return res.status(429).json(response);
      }
      
      // Increment user counter
      userEntry.count++;
      
      // Set user rate limit headers
      res.set({
        'X-RateLimit-Limit': effectiveUserLimit.toString(),
        'X-RateLimit-Remaining': Math.max(0, effectiveUserLimit - userEntry.count).toString(),
        'X-RateLimit-Reset': new Date(userEntry.resetTime).toISOString()
      });
    }
    
    // Handle successful requests
    res.on('finish', () => {
      if (options.skipSuccessfulRequests && res.statusCode < 400) {
        return; // Don't count successful requests
      }
      
      // Increment IP counter
      ipEntry.count++;
    });
    
    // Increment IP counter immediately if not skipping successful requests
    if (!options.skipSuccessfulRequests) {
      ipEntry.count++;
    }
    
    // Set IP rate limit headers
    res.set({
      'X-RateLimit-Limit-IP': effectiveIPLimit.toString(),
      'X-RateLimit-Remaining-IP': Math.max(0, effectiveIPLimit - ipEntry.count).toString(),
      'X-RateLimit-Reset-IP': new Date(ipEntry.resetTime).toISOString()
    });
    
    next();
  };
};

/**
 * Rate limiting middleware for authentication endpoints
 */
export const authRateLimit = enhancedRateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS, // 15 minutes
  maxPerIP: Math.floor(env.RATE_LIMIT_MAX_REQUESTS / 10), // 10 requests per IP
  maxPerUser: Math.floor(env.RATE_LIMIT_MAX_REQUESTS / 20), // 5 requests per user (stricter)
  skipSuccessfulRequests: env.RATE_LIMIT_SKIP_SUCCESSFUL_REQUESTS,
  message: 'Too many authentication attempts, please try again later',
  skipPaths: ['/api/csrf-token'] // Allow CSRF token fetching
});

/**
 * General API rate limiting with enhanced user-based limits
 */
export const apiRateLimit = enhancedRateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS, // 15 minutes
  maxPerIP: env.RATE_LIMIT_MAX_REQUESTS, // 100 requests per IP
  maxPerUser: env.RATE_LIMIT_MAX_REQUESTS * 2, // 200 requests per authenticated user (more lenient)
  skipSuccessfulRequests: env.RATE_LIMIT_SKIP_SUCCESSFUL_REQUESTS,
  message: 'Too many requests, please try again later',
  skipPaths: ['/health', '/api/csrf-token'] // Allow health checks and CSRF tokens
});

/**
 * Strict rate limiting for password reset and sensitive operations
 */
export const strictRateLimit = enhancedRateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  maxPerIP: 3, // 3 requests per IP per hour
  maxPerUser: 2, // 2 requests per user per hour (even stricter)
  skipSuccessfulRequests: false, // Count all requests for sensitive operations
  message: 'Too many sensitive requests, please try again in an hour'
});

/**
 * Rate limiting for file uploads
 */
export const uploadRateLimit = enhancedRateLimit({
  windowMs: 60 * 1000, // 1 minute
  maxPerIP: 10, // 10 uploads per IP per minute
  maxPerUser: 15, // 15 uploads per authenticated user per minute (slightly more lenient)
  skipSuccessfulRequests: true,
  message: 'Too many upload requests, please try again later'
});

/**
 * Admin bypass function - allows admins to have higher rate limits
 */
export const adminBypassRateLimit = (req: Request, res: Response, next: NextFunction) => {
  const user = (req as any).user;
  
  if (user && user.role === 'admin') {
    // Set a custom header to indicate admin bypass
    res.set('X-RateLimit-Admin-Bypass', 'true');
    return next();
  }
  
  // Apply normal rate limiting for non-admin users
  return apiRateLimit(req, res, next);
};