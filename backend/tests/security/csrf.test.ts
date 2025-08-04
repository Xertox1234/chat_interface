import { Request, Response, NextFunction } from 'express';
import { csrfProtection, csrfTokenEndpoint, generateCSRFToken, validateCSRFToken, storeCSRFToken, cleanupCSRFTokens } from '../../src/middleware/csrf';
import { createMockRequest, createMockResponse, createMockNext } from '../utils/testHelpers';

describe('CSRF Protection Middleware', () => {
  let mockReq: any;
  let mockRes: any;
  let mockNext: jest.Mock;

  beforeEach(() => {
    mockReq = createMockRequest();
    mockRes = createMockResponse();
    mockNext = createMockNext();
    cleanupCSRFTokens(); // Clear tokens between tests
  });

  describe('generateCSRFToken', () => {
    it('should generate a 64-character hex token', () => {
      const token = generateCSRFToken();
      expect(token).toMatch(/^[a-f0-9]{64}$/);
      expect(token).toHaveLength(64);
    });

    it('should generate unique tokens', () => {
      const token1 = generateCSRFToken();
      const token2 = generateCSRFToken();
      expect(token1).not.toBe(token2);
    });
  });

  describe('CSRF token validation', () => {
    it('should validate a stored token', () => {
      const token = generateCSRFToken();
      storeCSRFToken(token);
      
      const isValid = validateCSRFToken(token);
      expect(isValid).toBe(true);
    });

    it('should reject invalid tokens', () => {
      const isValid = validateCSRFToken('invalid-token');
      expect(isValid).toBe(false);
    });

    it('should reject tokens after they are used (one-time use)', () => {
      const token = generateCSRFToken();
      storeCSRFToken(token);
      
      // First use should be valid
      expect(validateCSRFToken(token)).toBe(true);
      
      // Second use should be invalid
      expect(validateCSRFToken(token)).toBe(false);
    });

    it('should validate tokens with user association', () => {
      const token = generateCSRFToken();
      const userId = 'user-123';
      storeCSRFToken(token, userId);
      
      expect(validateCSRFToken(token, userId)).toBe(true);
      expect(validateCSRFToken(token, 'different-user')).toBe(false);
    });
  });

  describe('csrfTokenEndpoint', () => {
    it('should generate and return a CSRF token', () => {
      csrfTokenEndpoint(mockReq, mockRes);
      
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          csrfToken: expect.stringMatching(/^[a-f0-9]{64}$/),
          expiresIn: expect.any(Number)
        })
      );
    });

    it('should associate token with authenticated user', () => {
      mockReq.user = { id: 'user-123' };
      csrfTokenEndpoint(mockReq, mockRes);
      
      const callArgs = mockRes.json.mock.calls[0][0];
      expect(callArgs.csrfToken).toBeDefined();
      
      // Token should be valid for the user
      expect(validateCSRFToken(callArgs.csrfToken, 'user-123')).toBe(true);
    });
  });

  describe('csrfProtection middleware', () => {
    it('should allow GET requests without CSRF token', () => {
      mockReq.method = 'GET';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow HEAD requests without CSRF token', () => {
      mockReq.method = 'HEAD';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should allow OPTIONS requests without CSRF token', () => {
      mockReq.method = 'OPTIONS';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should skip CSRF for auth login endpoint', () => {
      mockReq.method = 'POST';
      mockReq.path = '/api/auth/login';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should skip CSRF for auth register endpoint', () => {
      mockReq.method = 'POST';
      mockReq.path = '/api/auth/register';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject POST requests without CSRF token', () => {
      mockReq.method = 'POST';
      mockReq.path = '/api/test';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'CSRF token missing'
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject PUT requests without CSRF token', () => {
      mockReq.method = 'PUT';
      mockReq.path = '/api/test';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should reject DELETE requests without CSRF token', () => {
      mockReq.method = 'DELETE';
      mockReq.path = '/api/test';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should accept valid CSRF token in header', () => {
      const token = generateCSRFToken();
      storeCSRFToken(token);
      
      mockReq.method = 'POST';
      mockReq.path = '/api/test';
      mockReq.headers['x-csrf-token'] = token;
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should accept valid CSRF token in body', () => {
      const token = generateCSRFToken();
      storeCSRFToken(token);
      
      mockReq.method = 'POST';
      mockReq.path = '/api/test';
      mockReq.body = { _csrf: token };
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should accept valid CSRF token in query', () => {
      const token = generateCSRFToken();
      storeCSRFToken(token);
      
      mockReq.method = 'POST';
      mockReq.path = '/api/test';
      mockReq.query = { _csrf: token };
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject invalid CSRF token', () => {
      mockReq.method = 'POST';
      mockReq.path = '/api/test';
      mockReq.headers['x-csrf-token'] = 'invalid-token';
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Invalid CSRF token'
        })
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should validate CSRF token with user context', () => {
      const token = generateCSRFToken();
      const userId = 'user-123';
      storeCSRFToken(token, userId);
      
      mockReq.method = 'POST';
      mockReq.path = '/api/test';
      mockReq.headers['x-csrf-token'] = token;
      mockReq.user = { id: userId };
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockNext).toHaveBeenCalled();
      expect(mockRes.status).not.toHaveBeenCalled();
    });

    it('should reject CSRF token with wrong user context', () => {
      const token = generateCSRFToken();
      storeCSRFToken(token, 'user-123');
      
      mockReq.method = 'POST';
      mockReq.path = '/api/test';
      mockReq.headers['x-csrf-token'] = token;
      mockReq.user = { id: 'different-user' };
      
      csrfProtection(mockReq, mockRes, mockNext);
      
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('Token expiry', () => {
    it('should reject expired tokens', async () => {
      const token = generateCSRFToken();
      storeCSRFToken(token);
      
      // Mock date to simulate token expiry
      const originalNow = Date.now;
      Date.now = jest.fn(() => originalNow() + 3600001); // 1 hour + 1ms
      
      const isValid = validateCSRFToken(token);
      expect(isValid).toBe(false);
      
      // Restore original Date.now
      Date.now = originalNow;
    });
  });
});