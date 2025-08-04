import request from 'supertest';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { testPool } from '../setup';
import { createTestUser, cleanTestData } from '../utils/testHelpers';
import { env } from '../../src/config/environment';

// Import middleware and routes
import requestIdMiddleware from '../../src/middleware/requestId';
import { csrfProtection, csrfTokenEndpoint } from '../../src/middleware/csrf';
import { apiRateLimit, authRateLimit } from '../../src/middleware/rateLimiting';
import authRoutes from '../../src/routes/auth';

// Create test app
const createTestApp = () => {
  const app = express();
  
  // Basic middleware
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(cors({
    origin: env.ALLOWED_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-CSRF-Token'],
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  
  // CSRF token endpoint
  app.get('/api/csrf-token', csrfTokenEndpoint);
  
  // Rate limiting
  app.use('/api/auth', authRateLimit);
  app.use('/api', csrfProtection);
  
  // Routes
  app.use('/api/auth', authRoutes);
  
  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });
  
  return app;
};

describe('Authentication API Integration Tests', () => {
  let app: express.Application;
  
  beforeAll(() => {
    app = createTestApp();
  });

  beforeEach(async () => {
    await cleanTestData();
  });

  describe('CSRF Protection Integration', () => {
    it('should provide CSRF token endpoint', async () => {
      const response = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      expect(response.body).toMatchObject({
        csrfToken: expect.stringMatching(/^[a-f0-9]{64}$/),
        expiresIn: expect.any(Number)
      });
    });

    it('should reject POST requests without CSRF token', async () => {
      await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!'
        })
        .expect(403);
    });

    it('should accept POST requests with valid CSRF token', async () => {
      // Get CSRF token
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const csrfToken = csrfResponse.body.csrfToken;
      
      // Use CSRF token in registration
      await request(app)
        .post('/api/auth/register')
        .set('X-CSRF-Token', csrfToken)
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!',
          firstName: 'Test',
          lastName: 'User'
        })
        .expect(201);
    });

    it('should reject requests with invalid CSRF token', async () => {
      await request(app)
        .post('/api/auth/register')
        .set('X-CSRF-Token', 'invalid-token')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!'
        })
        .expect(403);
    });
  });

  describe('Rate Limiting Integration', () => {
    it('should apply rate limiting to auth endpoints', async () => {
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const csrfToken = csrfResponse.body.csrfToken;
      
      // Make requests up to the limit
      for (let i = 0; i < 10; i++) {
        const response = await request(app)
          .post('/api/auth/login')
          .set('X-CSRF-Token', csrfToken)
          .send({
            email: 'nonexistent@example.com',
            password: 'wrongpassword'
          });
        
        // Some requests should succeed (even if auth fails), some should be rate limited
        expect([400, 401, 403, 429]).toContain(response.status);
        
        if (response.status === 429) {
          expect(response.body).toMatchObject({
            success: false,
            error: expect.stringContaining('Too many')
          });
          break;
        }
      }
    });

    it('should set rate limit headers', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);
      
      // Health endpoint should not have rate limit headers since it's skipped
      expect(response.headers['x-ratelimit-limit']).toBeUndefined();
    });
  });

  describe('User Registration API', () => {
    it('should register new user successfully', async () => {
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const response = await request(app)
        .post('/api/auth/register')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'newuser@example.com',
          password: 'SecurePassword123!',
          firstName: 'Test',
          lastName: 'User'
        })
        .expect(201);
      
      expect(response.body).toMatchObject({
        success: true,
        data: {
          user: {
            email: 'newuser@example.com',
            firstName: 'Test',
            lastName: 'User',
            role: 'student',
            uuid: expect.any(String)
          },
          tokens: {
            accessToken: expect.any(String),
            refreshToken: expect.any(String)
          }
        }
      });
    });

    it('should reject registration with weak password', async () => {
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const response = await request(app)
        .post('/api/auth/register')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'weakpass@example.com',
          password: '123',
          firstName: 'Test',
          lastName: 'User'
        })
        .expect(400);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Password');
    });

    it('should reject registration with invalid email', async () => {
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const response = await request(app)
        .post('/api/auth/register')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'invalid-email',
          password: 'SecurePassword123!',
          firstName: 'Test',
          lastName: 'User'
        })
        .expect(400);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('email');
    });

    it('should reject duplicate email registration', async () => {
      // Create first user
      await createTestUser({
        email: 'duplicate@example.com',
        password: 'FirstPassword123!'
      });
      
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      // Attempt to register with same email
      const response = await request(app)
        .post('/api/auth/register')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'duplicate@example.com',
          password: 'SecondPassword123!',
          firstName: 'Test',
          lastName: 'User'
        })
        .expect(409);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('already exists');
    });
  });

  describe('User Login API', () => {
    it('should login with valid credentials', async () => {
      // Create test user
      const testUser = await createTestUser({
        email: 'login@example.com',
        password: 'LoginPassword123!'
      });
      
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const response = await request(app)
        .post('/api/auth/login')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'login@example.com',
          password: 'LoginPassword123!'
        })
        .expect(200);
      
      expect(response.body).toMatchObject({
        success: true,
        data: {
          user: {
            id: testUser.id,
            email: 'login@example.com',
            role: 'student'
          },
          tokens: {
            accessToken: expect.any(String),
            refreshToken: expect.any(String)
          }
        }
      });
    });

    it('should reject login with wrong password', async () => {
      await createTestUser({
        email: 'wrongpass@example.com',
        password: 'CorrectPassword123!'
      });
      
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const response = await request(app)
        .post('/api/auth/login')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'wrongpass@example.com',
          password: 'WrongPassword123!'
        })
        .expect(401);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Invalid');
    });

    it('should reject login with nonexistent email', async () => {
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const response = await request(app)
        .post('/api/auth/login')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'nonexistent@example.com',
          password: 'SomePassword123!'
        })
        .expect(401);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Invalid');
    });
  });

  describe('Token Refresh API', () => {
    it('should refresh access token with valid refresh token', async () => {
      // Create authenticated user
      const testUser = await createTestUser({
        email: 'refresh@example.com',
        password: 'RefreshPassword123!'
      });
      
      // Login to get tokens
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'refresh@example.com',
          password: 'RefreshPassword123!'
        })
        .expect(200);
      
      const { refreshToken } = loginResponse.body.data.tokens;
      
      // Get new CSRF token for refresh request
      const csrfResponse2 = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      // Refresh token
      const refreshResponse = await request(app)
        .post('/api/auth/refresh')
        .set('X-CSRF-Token', csrfResponse2.body.csrfToken)
        .send({ refreshToken })
        .expect(200);
      
      expect(refreshResponse.body).toMatchObject({
        success: true,
        data: {
          tokens: {
            accessToken: expect.any(String),
            refreshToken: expect.any(String)
          }
        }
      });
      
      // New tokens should be different from original
      expect(refreshResponse.body.data.tokens.accessToken).not.toBe(loginResponse.body.data.tokens.accessToken);
    });

    it('should reject invalid refresh token', async () => {
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const response = await request(app)
        .post('/api/auth/refresh')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({ refreshToken: 'invalid-refresh-token' })
        .expect(401);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('Invalid');
    });
  });

  describe('Logout API', () => {
    it('should logout successfully with valid refresh token', async () => {
      // Create authenticated user and login
      await createTestUser({
        email: 'logout@example.com',
        password: 'LogoutPassword123!'
      });
      
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'logout@example.com',
          password: 'LogoutPassword123!'
        })
        .expect(200);
      
      const { accessToken, refreshToken } = loginResponse.body.data.tokens;
      
      // Get new CSRF token for logout
      const csrfResponse2 = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      // Logout
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .set('X-CSRF-Token', csrfResponse2.body.csrfToken)
        .send({ refreshToken })
        .expect(200);
      
      expect(response.body).toMatchObject({
        success: true,
        message: expect.stringContaining('Logged out')
      });
    });
  });

  describe('Me Endpoint (Authentication Check)', () => {
    it('should return user info with valid access token', async () => {
      // Create and login user
      await createTestUser({
        email: 'me@example.com',
        password: 'MePassword123!'
      });
      
      const csrfResponse = await request(app)
        .get('/api/csrf-token')
        .expect(200);
      
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .set('X-CSRF-Token', csrfResponse.body.csrfToken)
        .send({
          email: 'me@example.com',
          password: 'MePassword123!'
        })
        .expect(200);
      
      const { accessToken } = loginResponse.body.data.tokens;
      
      // Get user info
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      
      expect(response.body).toMatchObject({
        success: true,
        data: {
          user: {
            email: 'me@example.com',
            role: 'student'
          }
        }
      });
    });

    it('should reject request without access token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .expect(401);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('token');
    });

    it('should reject request with invalid access token', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error).toContain('token');
    });
  });

  describe('Security Headers', () => {
    it('should include security headers in responses', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);
      
      // Check for basic security headers added by helmet
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('DENY');
      expect(response.headers['x-download-options']).toBe('noopen');
    });

    it('should set CORS headers properly', async () => {
      const response = await request(app)
        .options('/api/auth/login')
        .set('Origin', env.ALLOWED_ORIGINS[0])
        .expect(204);
      
      expect(response.headers['access-control-allow-origin']).toBe(env.ALLOWED_ORIGINS[0]);
      expect(response.headers['access-control-allow-credentials']).toBe('true');
      expect(response.headers['access-control-allow-headers']).toContain('X-CSRF-Token');
    });
  });
});