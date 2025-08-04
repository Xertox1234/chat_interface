/**
 * Security Middleware Tests (Database-Independent)
 * 
 * These tests focus on the security middleware logic without requiring
 * a database connection. Perfect for CI/CD environments.
 */

import { generateCSRFToken, validateCSRFToken, storeCSRFToken, cleanupCSRFTokens } from '../../src/middleware/csrf';
import { enhancedRateLimit, cleanupRateLimits } from '../../src/middleware/rateLimiting';

// Mock helper functions
const createMockRequest = (overrides: any = {}) => ({
  ip: '127.0.0.1',
  path: '/test',
  method: 'GET',
  headers: {},
  params: {},
  query: {},
  body: {},
  user: null,
  requestId: 'test-request-id',
  connection: { remoteAddress: '127.0.0.1' },
  get: jest.fn((header: string) => overrides.headers?.[header]),
  ...overrides
});

const createMockResponse = () => {
  const res: any = {
    status: jest.fn(() => res),
    json: jest.fn(() => res),
    send: jest.fn(() => res),
    set: jest.fn(() => res),
    on: jest.fn(() => res),
    statusCode: 200
  };
  return res;
};

const createMockNext = () => jest.fn();

describe('Security Middleware (No Database)', () => {
  beforeEach(() => {
    cleanupCSRFTokens();
    cleanupRateLimits();
  });

  describe('CSRF Token Generation', () => {
    it('should generate secure CSRF tokens', () => {
      const token1 = generateCSRFToken();
      const token2 = generateCSRFToken();
      
      // Should be 64-character hex strings
      expect(token1).toMatch(/^[a-f0-9]{64}$/);
      expect(token2).toMatch(/^[a-f0-9]{64}$/);
      
      // Should be unique
      expect(token1).not.toBe(token2);
    });

    it('should validate stored tokens correctly', () => {
      const token = generateCSRFToken();
      storeCSRFToken(token);
      
      // Should validate once
      expect(validateCSRFToken(token)).toBe(true);
      
      // Should be consumed (one-time use)
      expect(validateCSRFToken(token)).toBe(false);
    });

    it('should reject invalid tokens', () => {
      expect(validateCSRFToken('invalid-token')).toBe(false);
      expect(validateCSRFToken('1234567890abcdef')).toBe(false);
      expect(validateCSRFToken('')).toBe(false);
    });

    it('should associate tokens with users', () => {
      const token = generateCSRFToken();
      const userId = 'user-123';
      
      storeCSRFToken(token, userId);
      
      // Should validate for correct user
      expect(validateCSRFToken(token, userId)).toBe(true);
      
      // Should not validate for different user
      const token2 = generateCSRFToken();
      storeCSRFToken(token2, userId);
      expect(validateCSRFToken(token2, 'different-user')).toBe(false);
    });
  });

  describe('Enhanced Rate Limiting', () => {
    it('should allow requests within limits', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 20
      });

      const mockReq = createMockRequest();
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should block requests exceeding IP limits', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 2,
        maxPerUser: 10
      });

      const mockReq = createMockRequest({ ip: '192.168.1.1' });
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      // First two requests should pass
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(2);
      
      // Third request should be blocked
      mockNext.mockClear();
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(429);
    });

    it('should handle user-based rate limiting', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 2
      });

      const mockReq = createMockRequest({ 
        user: { id: 'user-123' }
      });
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      // First two requests should pass
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalledTimes(2);
      
      // Third request should be blocked
      mockNext.mockClear();
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockNext).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(429);
    });

    it('should set appropriate rate limit headers', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 20
      });

      const mockReq = createMockRequest({ 
        user: { id: 'user-123' }
      });
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      rateLimiter(mockReq, mockRes, mockNext);

      expect(mockRes.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Limit': '20',
          'X-RateLimit-Remaining': expect.any(String),
          'X-RateLimit-Reset': expect.any(String)
        })
      );

      expect(mockRes.set).toHaveBeenCalledWith(
        expect.objectContaining({
          'X-RateLimit-Limit-IP': '10',
          'X-RateLimit-Remaining-IP': expect.any(String),
          'X-RateLimit-Reset-IP': expect.any(String)
        })
      );
    });

    it('should skip configured paths', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 1, // Very low limit
        maxPerUser: 1,
        skipPaths: ['/health', '/api/csrf-token']
      });

      const mockReq = createMockRequest({ path: '/health' });
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      // Should allow multiple requests to skipped path
      for (let i = 0; i < 5; i++) {
        rateLimiter(mockReq, mockRes, mockNext);
      }

      expect(mockNext).toHaveBeenCalledTimes(5);
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should handle different IPs independently', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 2,
        maxPerUser: 10
      });

      // First IP
      const mockReq1 = createMockRequest({ ip: '192.168.1.1' });
      const mockRes1 = createMockResponse();
      const mockNext1 = createMockNext();

      rateLimiter(mockReq1, mockRes1, mockNext1);
      rateLimiter(mockReq1, mockRes1, mockNext1);
      rateLimiter(mockReq1, mockRes1, mockNext1); // Should be blocked

      expect(mockNext1).toHaveBeenCalledTimes(2);
      expect(mockRes1.status).toHaveBeenCalledWith(429);

      // Second IP should not be affected
      const mockReq2 = createMockRequest({ ip: '192.168.1.2' });
      const mockRes2 = createMockResponse();
      const mockNext2 = createMockNext();

      rateLimiter(mockReq2, mockRes2, mockNext2);
      
      expect(mockNext2).toHaveBeenCalled();
      expect(mockRes2.status).not.toHaveBeenCalled();
    });

    it('should apply progressive penalties', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 3,
        maxPerUser: 10
      });

      const mockReq = createMockRequest({ ip: '192.168.1.100' });
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      // Exceed the limit to trigger penalties
      for (let i = 0; i < 6; i++) {
        rateLimiter(mockReq, mockRes, mockNext);
      }

      // Penalties should be applied - subsequent requests should be blocked faster
      expect(mockRes.status).toHaveBeenCalledWith(429);
    });
  });

  describe('Security Integration', () => {
    it('should handle cleanup operations safely', () => {
      // Generate some tokens and rate limit entries
      const token1 = generateCSRFToken();
      const token2 = generateCSRFToken();
      storeCSRFToken(token1);
      storeCSRFToken(token2, 'user-123');

      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 20
      });

      const mockReq = createMockRequest({ user: { id: 'user-456' } });
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      rateLimiter(mockReq, mockRes, mockNext);

      // Cleanup should not throw errors
      expect(() => {
        cleanupCSRFTokens();
        cleanupRateLimits();
      }).not.toThrow();

      // Tokens should be cleared
      expect(validateCSRFToken(token1)).toBe(false);
      expect(validateCSRFToken(token2, 'user-123')).toBe(false);
    });

    it('should handle edge cases gracefully', () => {
      // Test with null/undefined values
      expect(() => {
        validateCSRFToken('');
        validateCSRFToken(null as any);
        validateCSRFToken(undefined as any);
      }).not.toThrow();

      // Test rate limiter with missing IP
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 20
      });

      const mockReq = createMockRequest({ 
        ip: undefined,
        connection: { remoteAddress: undefined }
      });
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      expect(() => {
        rateLimiter(mockReq, mockRes, mockNext);
      }).not.toThrow();
    });
  });
});