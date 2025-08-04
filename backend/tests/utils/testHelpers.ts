import { Pool } from 'pg';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { testPool } from '../setup';
import { env } from '../../src/config/environment';

export interface TestUser {
  id: number;
  uuid: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: 'student' | 'instructor' | 'admin';
  password?: string;
}

export interface TestTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Create a test user in the database
 */
export const createTestUser = async (
  userData: Partial<TestUser> & { email: string; password?: string }
): Promise<TestUser> => {
  const password = userData.password || 'TestPassword123!';
  const hashedPassword = await bcrypt.hash(password, 4); // Low rounds for testing
  
  const query = `
    INSERT INTO users (email, password, first_name, last_name, role, email_verified)
    VALUES ($1, $2, $3, $4, $5, true)
    RETURNING id, uuid, email, first_name as "firstName", last_name as "lastName", role
  `;
  
  const values = [
    userData.email,
    hashedPassword,
    userData.firstName || 'Test',
    userData.lastName || 'User',
    userData.role || 'student'
  ];
  
  const result = await testPool.query(query, values);
  const user = result.rows[0];
  
  return {
    ...user,
    password
  };
};

/**
 * Generate JWT tokens for a test user
 */
export const generateTestTokens = (user: TestUser): TestTokens => {
  const payload = {
    userId: user.id,
    uuid: user.uuid,
    email: user.email,
    role: user.role
  };
  
  const accessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions);
  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_EXPIRES_IN } as jwt.SignOptions);
  
  return { accessToken, refreshToken };
};

/**
 * Create authenticated test user with tokens
 */
export const createAuthenticatedTestUser = async (
  userData?: Partial<TestUser> & { email?: string }
): Promise<{ user: TestUser; tokens: TestTokens }> => {
  const user = await createTestUser({
    email: 'test@example.com',
    ...userData
  });
  
  const tokens = generateTestTokens(user);
  
  // Store refresh token in database
  await testPool.query(
    'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
    [user.id, tokens.refreshToken, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
  );
  
  return { user, tokens };
};

/**
 * Create a test course
 */
export const createTestCourse = async (courseData?: {
  title?: string;
  description?: string;
  instructorId?: number;
}) => {
  const query = `
    INSERT INTO courses (title, description, instructor_id, status)
    VALUES ($1, $2, $3, 'published')
    RETURNING id, title, description, instructor_id as "instructorId", status
  `;
  
  const values = [
    courseData?.title || 'Test Course',
    courseData?.description || 'Test Course Description',
    courseData?.instructorId || 1
  ];
  
  const result = await testPool.query(query, values);
  return result.rows[0];
};

/**
 * Create a test lesson
 */
export const createTestLesson = async (lessonData?: {
  title?: string;
  description?: string;
  courseId?: number;
}) => {
  const query = `
    INSERT INTO lessons (title, description, course_id, lesson_order, status)
    VALUES ($1, $2, $3, 1, 'published')
    RETURNING id, title, description, course_id as "courseId", lesson_order as "lessonOrder", status
  `;
  
  const values = [
    lessonData?.title || 'Test Lesson',
    lessonData?.description || 'Test Lesson Description',
    lessonData?.courseId || 1
  ];
  
  const result = await testPool.query(query, values);
  return result.rows[0];
};

/**
 * Create a test lesson step
 */
export const createTestLessonStep = async (stepData?: {
  lessonId?: number;
  stepType?: 'instruction' | 'code' | 'quiz' | 'validation' | 'explanation';
  title?: string;
  content?: string;
}) => {
  const query = `
    INSERT INTO lesson_steps (lesson_id, step_type, step_order, title, content, instructions)
    VALUES ($1, $2, 1, $3, $4, $5)
    RETURNING id, lesson_id as "lessonId", step_type as "stepType", step_order as "stepOrder", 
              title, content, instructions
  `;
  
  const values = [
    stepData?.lessonId || 1,
    stepData?.stepType || 'instruction',
    stepData?.title || 'Test Step',
    stepData?.content || 'Test step content',
    stepData?.content || 'Test step instructions'
  ];
  
  const result = await testPool.query(query, values);
  return result.rows[0];
};

/**
 * Clean specific test data
 */
export const cleanTestData = async (tables: string[] = []) => {
  const defaultTables = [
    'user_lesson_sessions',
    'user_progress', 
    'cached_audio',
    'lesson_steps',
    'lessons',
    'courses',
    'refresh_tokens',
    'users'
  ];
  
  const tablesToClean = tables.length > 0 ? tables : defaultTables;
  
  for (const table of tablesToClean) {
    await testPool.query(`TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE`);
  }
};

/**
 * Wait for async operations to complete
 */
export const waitForAsync = (ms: number = 100): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

/**
 * Create multiple test users at once
 */
export const createTestUsers = async (count: number): Promise<TestUser[]> => {
  const users: TestUser[] = [];
  
  for (let i = 0; i < count; i++) {
    const user = await createTestUser({
      email: `test${i}@example.com`,
      firstName: `Test${i}`,
      lastName: `User${i}`
    });
    users.push(user);
  }
  
  return users;
};

/**
 * Mock request object for middleware testing
 */
export const createMockRequest = (overrides: any = {}) => {
  return {
    ip: '127.0.0.1',
    path: '/test',
    method: 'GET',
    headers: {},
    params: {},
    query: {},
    body: {},
    user: null,
    requestId: 'test-request-id',
    get: jest.fn((header: string) => overrides.headers?.[header]),
    ...overrides
  };
};

/**
 * Mock response object for middleware testing
 */
export const createMockResponse = () => {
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

/**
 * Mock next function for middleware testing
 */
export const createMockNext = () => jest.fn();

export default {
  createTestUser,
  createAuthenticatedTestUser,
  generateTestTokens,
  createTestCourse,
  createTestLesson,
  createTestLessonStep,
  cleanTestData,
  waitForAsync,
  createTestUsers,
  createMockRequest,
  createMockResponse,
  createMockNext
};