import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { testPool } from '../setup';
import { createTestUser, createAuthenticatedTestUser, cleanTestData } from '../utils/testHelpers';
import { env } from '../../src/config/environment';

// We'll test the auth logic by importing and testing the individual functions
// that would be used in routes and services

describe('Authentication System', () => {
  beforeEach(async () => {
    await cleanTestData();
  });

  describe('Password Security', () => {
    it('should hash passwords with bcrypt', async () => {
      const password = 'TestPassword123!';
      const hashedPassword = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
      
      expect(hashedPassword).not.toBe(password);
      expect(hashedPassword.length).toBeGreaterThan(50);
      expect(hashedPassword).toMatch(/^\$2[aby]?\$/);
    });

    it('should verify correct passwords', async () => {
      const password = 'TestPassword123!';
      const hashedPassword = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
      
      const isValid = await bcrypt.compare(password, hashedPassword);
      expect(isValid).toBe(true);
    });

    it('should reject incorrect passwords', async () => {
      const password = 'TestPassword123!';
      const wrongPassword = 'WrongPassword123!';
      const hashedPassword = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
      
      const isValid = await bcrypt.compare(wrongPassword, hashedPassword);
      expect(isValid).toBe(false);
    });

    it('should handle empty passwords securely', async () => {
      const password = '';
      const hashedPassword = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
      
      expect(hashedPassword).not.toBe('');
      expect(hashedPassword.length).toBeGreaterThan(50);
    });
  });

  describe('JWT Token Management', () => {
    it('should generate valid JWT access tokens', () => {
      const payload = {
        userId: 1,
        uuid: 'test-uuid',
        email: 'test@example.com',
        role: 'student'
      };

      const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });

    it('should generate valid JWT refresh tokens', () => {
      const payload = {
        userId: 1,
        uuid: 'test-uuid',
        email: 'test@example.com',
        role: 'student'
      };

      const token = jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRES_IN });
      
      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3);
    });

    it('should verify valid JWT tokens', () => {
      const payload = {
        userId: 1,
        uuid: 'test-uuid',
        email: 'test@example.com',
        role: 'student'
      };

      const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '1h' });
      const decoded = jwt.verify(token, env.JWT_SECRET) as any;
      
      expect(decoded.userId).toBe(payload.userId);
      expect(decoded.uuid).toBe(payload.uuid);
      expect(decoded.email).toBe(payload.email);
      expect(decoded.role).toBe(payload.role);
    });

    it('should reject invalid JWT tokens', () => {
      const invalidToken = 'invalid.jwt.token';
      
      expect(() => {
        jwt.verify(invalidToken, env.JWT_SECRET);
      }).toThrow();
    });

    it('should reject tokens with wrong secret', () => {
      const payload = { userId: 1, email: 'test@example.com' };
      const token = jwt.sign(payload, 'wrong-secret', { expiresIn: '1h' });
      
      expect(() => {
        jwt.verify(token, env.JWT_SECRET);
      }).toThrow();
    });

    it('should reject expired tokens', () => {
      const payload = { userId: 1, email: 'test@example.com' };
      const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '-1s' }); // Already expired
      
      expect(() => {
        jwt.verify(token, env.JWT_SECRET);
      }).toThrow('jwt expired');
    });

    it('should handle different token types with different secrets', () => {
      const payload = { userId: 1, email: 'test@example.com' };
      
      const accessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '15m' });
      const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
      
      // Access token should verify with JWT_SECRET
      expect(() => jwt.verify(accessToken, env.JWT_SECRET)).not.toThrow();
      expect(() => jwt.verify(accessToken, env.JWT_REFRESH_SECRET)).toThrow();
      
      // Refresh token should verify with JWT_REFRESH_SECRET
      expect(() => jwt.verify(refreshToken, env.JWT_REFRESH_SECRET)).not.toThrow();
      expect(() => jwt.verify(refreshToken, env.JWT_SECRET)).toThrow();
    });
  });

  describe('User Registration Security', () => {
    it('should create user with hashed password', async () => {
      const userData = {
        email: 'newuser@example.com',
        password: 'SecurePassword123!'
      };

      const user = await createTestUser(userData);
      
      expect(user.id).toBeDefined();
      expect(user.email).toBe(userData.email);
      
      // Verify password was hashed
      const dbResult = await testPool.query('SELECT password FROM users WHERE id = $1', [user.id]);
      const hashedPassword = dbResult.rows[0].password;
      
      expect(hashedPassword).not.toBe(userData.password);
      expect(hashedPassword).toMatch(/^\$2[aby]?\$/);
      
      // Verify password can be validated
      const isValid = await bcrypt.compare(userData.password, hashedPassword);
      expect(isValid).toBe(true);
    });

    it('should prevent duplicate email registration', async () => {
      const email = 'duplicate@example.com';
      
      await createTestUser({ email, password: 'Password1!' });
      
      // Attempt to create another user with same email
      await expect(createTestUser({ email, password: 'Password2!' }))
        .rejects.toThrow();
    });

    it('should generate unique UUIDs for each user', async () => {
      const user1 = await createTestUser({ email: 'user1@example.com' });
      const user2 = await createTestUser({ email: 'user2@example.com' });
      
      expect(user1.uuid).toBeDefined();
      expect(user2.uuid).toBeDefined();
      expect(user1.uuid).not.toBe(user2.uuid);
      expect(user1.uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    });

    it('should set default role to student', async () => {
      const user = await createTestUser({ email: 'student@example.com' });
      expect(user.role).toBe('student');
    });

    it('should allow creating users with different roles', async () => {
      const instructor = await createTestUser({ 
        email: 'instructor@example.com', 
        role: 'instructor' 
      });
      const admin = await createTestUser({ 
        email: 'admin@example.com', 
        role: 'admin' 
      });
      
      expect(instructor.role).toBe('instructor');
      expect(admin.role).toBe('admin');
    });
  });

  describe('Authentication Flow', () => {
    it('should authenticate valid user credentials', async () => {
      const password = 'TestPassword123!';
      const user = await createTestUser({ 
        email: 'auth@example.com',
        password 
      });

      // Get user from database to verify password
      const dbResult = await testPool.query(
        'SELECT id, uuid, email, password, role FROM users WHERE email = $1',
        [user.email]
      );
      
      expect(dbResult.rows).toHaveLength(1);
      const dbUser = dbResult.rows[0];
      
      const isValidPassword = await bcrypt.compare(password, dbUser.password);
      expect(isValidPassword).toBe(true);
    });

    it('should reject invalid user credentials', async () => {
      const user = await createTestUser({ 
        email: 'auth2@example.com',
        password: 'CorrectPassword123!' 
      });

      const dbResult = await testPool.query(
        'SELECT password FROM users WHERE email = $1',
        [user.email]
      );
      
      const dbUser = dbResult.rows[0];
      const isValidPassword = await bcrypt.compare('WrongPassword123!', dbUser.password);
      expect(isValidPassword).toBe(false);
    });

    it('should handle non-existent user login attempts', async () => {
      const dbResult = await testPool.query(
        'SELECT * FROM users WHERE email = $1',
        ['nonexistent@example.com']
      );
      
      expect(dbResult.rows).toHaveLength(0);
    });
  });

  describe('Refresh Token Management', () => {
    it('should store refresh tokens in database', async () => {
      const { user, tokens } = await createAuthenticatedTestUser();
      
      const dbResult = await testPool.query(
        'SELECT * FROM refresh_tokens WHERE user_id = $1',
        [user.id]
      );
      
      expect(dbResult.rows).toHaveLength(1);
      expect(dbResult.rows[0].token).toBe(tokens.refreshToken);
      expect(dbResult.rows[0].user_id).toBe(user.id);
    });

    it('should set expiration time for refresh tokens', async () => {
      const { user } = await createAuthenticatedTestUser();
      
      const dbResult = await testPool.query(
        'SELECT expires_at FROM refresh_tokens WHERE user_id = $1',
        [user.id]
      );
      
      const expiresAt = new Date(dbResult.rows[0].expires_at);
      const now = new Date();
      const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      
      // Should expire within a reasonable timeframe (6-8 days from now)
      expect(expiresAt.getTime()).toBeGreaterThan(now.getTime() + 6 * 24 * 60 * 60 * 1000);
      expect(expiresAt.getTime()).toBeLessThan(sevenDaysFromNow.getTime() + 24 * 60 * 60 * 1000);
    });

    it('should allow multiple refresh tokens per user', async () => {
      const user = await createTestUser({ email: 'multitoken@example.com' });
      
      // Create multiple refresh tokens
      const token1 = jwt.sign({ userId: user.id }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
      const token2 = jwt.sign({ userId: user.id }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
      
      await testPool.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
        [user.id, token1, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
      );
      
      await testPool.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
        [user.id, token2, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
      );
      
      const dbResult = await testPool.query(
        'SELECT * FROM refresh_tokens WHERE user_id = $1',
        [user.id]
      );
      
      expect(dbResult.rows).toHaveLength(2);
    });
  });

  describe('Authorization Roles', () => {
    it('should support student role', async () => {
      const student = await createTestUser({ 
        email: 'student@example.com',
        role: 'student'
      });
      
      expect(student.role).toBe('student');
    });

    it('should support instructor role', async () => {
      const instructor = await createTestUser({ 
        email: 'instructor@example.com',
        role: 'instructor'
      });
      
      expect(instructor.role).toBe('instructor');
    });

    it('should support admin role', async () => {
      const admin = await createTestUser({ 
        email: 'admin@example.com',
        role: 'admin'
      });
      
      expect(admin.role).toBe('admin');
    });

    it('should include role in JWT tokens', () => {
      const roles = ['student', 'instructor', 'admin'];
      
      roles.forEach(role => {
        const payload = {
          userId: 1,
          uuid: 'test-uuid',
          email: 'test@example.com',
          role
        };

        const token = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '1h' });
        const decoded = jwt.verify(token, env.JWT_SECRET) as any;
        
        expect(decoded.role).toBe(role);
      });
    });
  });
});