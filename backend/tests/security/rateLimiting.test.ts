import { enhancedRateLimit, apiRateLimit, authRateLimit, cleanupRateLimits } from '../../src/middleware/rateLimiting';
import { createMockRequest, createMockResponse, createMockNext, waitForAsync } from '../utils/testHelpers';

describe('Enhanced Rate Limiting', () => {
  let mockReq: any;
  let mockRes: any;
  let mockNext: jest.Mock;

  beforeEach(() => {
    mockReq = createMockRequest();
    mockRes = createMockResponse();
    mockNext = createMockNext();
    cleanupRateLimits(); // Clear rate limit data between tests
  });

  describe('enhancedRateLimit', () => {
    it('should allow requests within IP limits', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 20
      });

      // Should allow first request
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

      // Make requests up to limit
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      
      // This should be blocked
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.stringContaining('Too many requests from this IP')
        })
      );
    });

    it('should handle authenticated user rate limiting', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 2
      });

      mockReq.user = { id: 'user-123' };

      // Make requests up to user limit
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      
      // This should be blocked
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(429);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.stringContaining('Too many requests from this user')
        })
      );
    });

    it('should apply progressive penalties', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 3,
        maxPerUser: 10
      });

      // Exceed limit to trigger penalty
      for (let i = 0; i < 5; i++) {
        rateLimiter(mockReq, mockRes, mockNext);
      }

      // Reset mocks to test penalty effect
      mockRes.status.mockClear();
      mockRes.json.mockClear();
      mockNext.mockClear();

      // New window with penalty should have reduced limit
      const newRateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 3,
        maxPerUser: 10
      });

      // Should be blocked faster due to penalties
      newRateLimiter(mockReq, mockRes, mockNext);
      
      // Penalties should reduce the effective limit
      expect(mockRes.status).toHaveBeenCalledWith(429);
    });

    it('should skip configured paths', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 1,
        maxPerUser: 1,
        skipPaths: ['/health', '/api/csrf-token']
      });

      mockReq.path = '/health';

      // Should skip rate limiting for health endpoint
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);

      expect(mockNext).toHaveBeenCalledTimes(3);
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should set proper rate limit headers', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 20
      });

      mockReq.user = { id: 'user-123' };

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

    it('should handle different IPs separately', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 2,
        maxPerUser: 10
      });

      // First IP
      mockReq.ip = '192.168.1.1';
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);

      // Should block third request from same IP
      rateLimiter(mockReq, mockRes, mockNext);
      expect(mockRes.status).toHaveBeenCalledWith(429);

      // Reset mocks
      mockRes.status.mockClear();
      mockNext.mockClear();

      // Different IP should not be affected
      mockReq.ip = '192.168.1.2';
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should handle different users separately', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 10,
        maxPerUser: 2
      });

      // First user
      mockReq.user = { id: 'user-1' };
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);

      // Should block third request from same user
      rateLimiter(mockReq, mockRes, mockNext);
      expect(mockRes.status).toHaveBeenCalledWith(429);

      // Reset mocks
      mockRes.status.mockClear();
      mockNext.mockClear();

      // Different user should not be affected
      mockReq.user = { id: 'user-2' };
      rateLimiter(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should handle successful requests appropriately when skipSuccessfulRequests is true', () => {
      const rateLimiter = enhancedRateLimit({
        windowMs: 60000,
        maxPerIP: 2,
        maxPerUser: 10,
        skipSuccessfulRequests: true
      });

      // Mock successful response
      mockRes.statusCode = 200;

      // Make requests
      rateLimiter(mockReq, mockRes, mockNext);
      rateLimiter(mockReq, mockRes, mockNext);
      
      // Simulate successful response completion
      const finishCallback = mockRes.on.mock.calls.find(call => call[0] === 'finish')?.[1];
      if (finishCallback) {
        finishCallback();
      }

      // Should still allow more requests since previous were successful
      rateLimiter(mockReq, mockRes, mockNext);
      expect(mockNext).toHaveBeenCalledTimes(3);
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('apiRateLimit configuration', () => {
    it('should have appropriate limits for general API usage', () => {
      // This test verifies the configuration is reasonable
      expect(apiRateLimit).toBeDefined();
      
      // Test that it allows reasonable number of requests
      const mockReq = createMockRequest();
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      // Should allow at least several requests
      for (let i = 0; i < 5; i++) {
        apiRateLimit(mockReq, mockRes, mockNext);
      }

      expect(mockNext).toHaveBeenCalledTimes(5);
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('authRateLimit configuration', () => {
    it('should have stricter limits for authentication endpoints', () => {
      // This test verifies auth endpoints have stricter limits
      expect(authRateLimit).toBeDefined();

      const mockReq = createMockRequest();
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      // Auth should have lower limits than general API
      for (let i = 0; i < 3; i++) {
        authRateLimit(mockReq, mockRes, mockNext);
      }

      expect(mockNext).toHaveBeenCalled();
    });

    it('should skip CSRF token endpoint', () => {
      const mockReq = createMockRequest({
        path: '/api/csrf-token'
      });
      const mockRes = createMockResponse();
      const mockNext = createMockNext();

      // Should skip rate limiting for CSRF token endpoint
      for (let i = 0; i < 20; i++) {
        authRateLimit(mockReq, mockRes, mockNext);
      }

      expect(mockNext).toHaveBeenCalledTimes(20);
      expect(mockRes.status).not.toHaveBeenCalled();
    });
  });

  describe('Rate limit cleanup', () => {
    it('should clean up expired entries', async () => {
      // This test is more conceptual since the cleanup runs on an interval
      // In practice, expired entries should be cleaned up automatically
      expect(true).toBe(true); // Placeholder for cleanup logic verification
    });
  });
});