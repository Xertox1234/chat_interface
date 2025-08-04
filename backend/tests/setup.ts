import dotenv from 'dotenv';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Mock external dependencies
jest.mock('openai', () => {
  return {
    default: jest.fn().mockImplementation(() => ({
      audio: {
        speech: {
          create: jest.fn().mockResolvedValue({
            arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(1024))
          })
        }
      }
    }))
  };
});

// Mock Sentry
jest.mock('../src/config/sentry', () => ({
  initSentry: jest.fn(),
  Sentry: {
    captureException: jest.fn(),
    captureMessage: jest.fn(),
    addBreadcrumb: jest.fn(),
    setUser: jest.fn(),
    setContext: jest.fn(),
    configureScope: jest.fn(),
  },
  captureError: jest.fn(),
  setUserContext: jest.fn(),
  addBreadcrumb: jest.fn(),
}));

// Test database configuration
export const testDbConfig = {
  host: process.env.TEST_DB_HOST || 'localhost',
  port: parseInt(process.env.TEST_DB_PORT || '5432'),
  database: process.env.TEST_DB_NAME || 'learning_platform_test',
  user: process.env.TEST_DB_USER || 'postgres',
  password: process.env.TEST_DB_PASSWORD || 'postgres',
};

let testPool: Pool;

// Database setup and teardown
export const setupTestDatabase = async (): Promise<Pool> => {
  testPool = new Pool(testDbConfig);
  
  try {
    // Test connection
    await testPool.query('SELECT 1');
    
    // Clean database
    await cleanTestDatabase();
    
    // Run schema
    const schemaPath = path.join(__dirname, '../src/database/schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schema = fs.readFileSync(schemaPath, 'utf8');
      await testPool.query(schema);
    }
    
    return testPool;
  } catch (error) {
    console.error('Failed to setup test database:', error);
    throw error;
  }
};

export const cleanTestDatabase = async (): Promise<void> => {
  if (!testPool) return;
  
  try {
    // Drop all tables in the correct order (respecting foreign keys)
    const dropTablesQuery = `
      DROP TABLE IF EXISTS user_lesson_sessions CASCADE;
      DROP TABLE IF EXISTS user_progress CASCADE;
      DROP TABLE IF EXISTS cached_audio CASCADE;
      DROP TABLE IF EXISTS lesson_steps CASCADE;
      DROP TABLE IF EXISTS lessons CASCADE;
      DROP TABLE IF EXISTS courses CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
      DROP TABLE IF EXISTS refresh_tokens CASCADE;
      
      -- Drop any existing types
      DROP TYPE IF EXISTS user_role CASCADE;
      DROP TYPE IF EXISTS lesson_status CASCADE;
      DROP TYPE IF EXISTS step_type CASCADE;
      DROP TYPE IF EXISTS lesson_step_status CASCADE;
    `;
    
    await testPool.query(dropTablesQuery);
  } catch (error) {
    console.error('Failed to clean test database:', error);
    throw error;
  }
};

export const teardownTestDatabase = async (): Promise<void> => {
  if (testPool) {
    await cleanTestDatabase();
    await testPool.end();
  }
};

// Global test setup
beforeAll(async () => {
  await setupTestDatabase();
});

// Global test teardown
afterAll(async () => {
  await teardownTestDatabase();
});

// Clean database between tests
beforeEach(async () => {
  if (testPool) {
    // Clean all data but keep schema
    await testPool.query(`
      TRUNCATE TABLE user_lesson_sessions, user_progress, cached_audio, 
                     lesson_steps, lessons, courses, users, refresh_tokens 
      RESTART IDENTITY CASCADE;
    `);
  }
});

export { testPool };