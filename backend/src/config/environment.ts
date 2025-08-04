import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

interface EnvironmentConfig {
  // Server Configuration
  NODE_ENV: string;
  PORT: number;
  HOST: string;
  
  // Database Configuration
  DATABASE_URL: string;
  DATABASE_HOST: string;
  DATABASE_PORT: number;
  DATABASE_NAME: string;
  DATABASE_USER: string;
  DATABASE_PASSWORD: string;
  DATABASE_SSL: boolean;
  
  // JWT Configuration
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_REFRESH_SECRET: string;
  JWT_REFRESH_EXPIRES_IN: string;
  
  // Frontend Configuration
  FRONTEND_URL: string;
  ALLOWED_ORIGINS: string[];
  
  // Redis Configuration
  REDIS_URL: string;
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_PASSWORD?: string;
  
  // Email Configuration
  EMAIL_FROM: string;
  EMAIL_SERVICE: string;
  SENDGRID_API_KEY?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: number;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_SECURE?: boolean;
  
  // File Upload Configuration
  UPLOAD_MAX_SIZE: number;
  UPLOAD_ALLOWED_TYPES: string[];
  UPLOAD_DESTINATION: string;
  
  // AWS Configuration
  AWS_ACCESS_KEY_ID?: string;
  AWS_SECRET_ACCESS_KEY?: string;
  AWS_REGION?: string;
  AWS_S3_BUCKET?: string;
  
  // Code Execution Configuration
  SANDBOX_TIMEOUT: number;
  SANDBOX_MEMORY_LIMIT: string;
  SANDBOX_ENABLED: boolean;
  
  // Rate Limiting Configuration
  RATE_LIMIT_WINDOW_MS: number;
  RATE_LIMIT_MAX_REQUESTS: number;
  RATE_LIMIT_SKIP_SUCCESSFUL_REQUESTS: boolean;
  
  // Logging Configuration
  LOG_LEVEL: string;
  LOG_FILE: string;
  LOG_MAX_SIZE: string;
  LOG_MAX_FILES: number;
  
  // Monitoring Configuration
  ENABLE_PROMETHEUS: boolean;
  PROMETHEUS_PORT: number;
  HEALTH_CHECK_INTERVAL: number;
  
  // Security Configuration
  BCRYPT_ROUNDS: number;
  SESSION_SECRET: string;
  CORS_CREDENTIALS: boolean;
  HELMET_ENABLED: boolean;
  
  // External APIs
  OPENAI_API_KEY?: string;
  GOOGLE_ANALYTICS_ID?: string;
  
  // Feature Flags
  ENABLE_REGISTRATION: boolean;
  ENABLE_GUEST_ACCESS: boolean;
  ENABLE_SOCIAL_LOGIN: boolean;
  ENABLE_CODE_EXECUTION: boolean;
  ENABLE_ACHIEVEMENTS: boolean;
  
  // Development Tools
  ENABLE_GRAPHQL_PLAYGROUND: boolean;
  ENABLE_API_DOCS: boolean;
  ENABLE_DEBUG_ROUTES: boolean;
}

const getEnvVar = (key: string, defaultValue?: string): string => {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`Environment variable ${key} is required but not defined`);
  }
  return value;
};

const getEnvVarAsNumber = (key: string, defaultValue?: number): number => {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`Environment variable ${key} is required but not defined`);
  }
  const numValue = parseInt(value, 10);
  if (isNaN(numValue)) {
    throw new Error(`Environment variable ${key} must be a valid number`);
  }
  return numValue;
};

const getEnvVarAsBoolean = (key: string, defaultValue?: boolean): boolean => {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`Environment variable ${key} is required but not defined`);
  }
  return value.toLowerCase() === 'true';
};

const getEnvVarAsArray = (key: string, delimiter = ',', defaultValue?: string[]): string[] => {
  const value = process.env[key];
  if (value === undefined) {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`Environment variable ${key} is required but not defined`);
  }
  return value.split(delimiter).map(item => item.trim());
};

// Calculate Shannon entropy of a string
const calculateEntropy = (str: string): number => {
  const charFrequency: { [char: string]: number } = {};
  const len = str.length;
  
  // Count character frequencies
  for (const char of str) {
    charFrequency[char] = (charFrequency[char] || 0) + 1;
  }
  
  // Calculate entropy
  let entropy = 0;
  for (const char in charFrequency) {
    const frequency = charFrequency[char] / len;
    entropy -= frequency * Math.log2(frequency);
  }
  
  return entropy;
};

// Validate secret strength
const validateSecretStrength = (secret: string, name: string): void => {
  // Check minimum length
  if (secret.length < 32) {
    throw new Error(`${name} must be at least 32 characters long`);
  }
  
  // Check character diversity
  const hasUppercase = /[A-Z]/.test(secret);
  const hasLowercase = /[a-z]/.test(secret);
  const hasNumbers = /[0-9]/.test(secret);
  const hasSpecialChars = /[^A-Za-z0-9]/.test(secret);
  
  const characterTypes = [hasUppercase, hasLowercase, hasNumbers, hasSpecialChars].filter(Boolean).length;
  
  if (characterTypes < 3) {
    throw new Error(`${name} must contain at least 3 different character types (uppercase, lowercase, numbers, special characters)`);
  }
  
  // Check entropy (minimum 4 bits per character for good randomness)
  const entropy = calculateEntropy(secret);
  const minEntropy = 4.0;
  
  if (entropy < minEntropy) {
    throw new Error(`${name} has insufficient entropy (${entropy.toFixed(2)} bits). Use a more random secret with higher entropy (minimum ${minEntropy} bits)`);
  }
  
  // Check for common patterns
  const commonPatterns = [
    /(.)\1{3,}/,  // Same character repeated 4+ times
    /12345/,      // Sequential numbers
    /abcde/i,     // Sequential letters
    /password/i,  // Common words
    /secret/i,
    /token/i,
    /key/i,
    /test/i,
    /demo/i,
    /example/i
  ];
  
  for (const pattern of commonPatterns) {
    if (pattern.test(secret)) {
      throw new Error(`${name} contains common patterns or words. Use a cryptographically secure random string`);
    }
  }
};

// Validate required environment variables
const validateEnvironment = (): void => {
  const requiredVars = [
    'DATABASE_URL',
    'JWT_SECRET',
    'JWT_REFRESH_SECRET',
    'SESSION_SECRET'
  ];

  const missingVars = requiredVars.filter(varName => !process.env[varName]);
  
  if (missingVars.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
  }

  // Validate JWT secrets are different and secure
  if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different');
  }
  
  if (process.env.JWT_SECRET === process.env.SESSION_SECRET) {
    throw new Error('JWT_SECRET and SESSION_SECRET must be different');
  }

  // In production, enforce strong secret validation
  if (process.env.NODE_ENV === 'production') {
    validateSecretStrength(process.env.JWT_SECRET!, 'JWT_SECRET');
    validateSecretStrength(process.env.JWT_REFRESH_SECRET!, 'JWT_REFRESH_SECRET');
    validateSecretStrength(process.env.SESSION_SECRET!, 'SESSION_SECRET');
  } else {
    // In development, warn but don't fail
    try {
      validateSecretStrength(process.env.JWT_SECRET!, 'JWT_SECRET');
      validateSecretStrength(process.env.JWT_REFRESH_SECRET!, 'JWT_REFRESH_SECRET');
      validateSecretStrength(process.env.SESSION_SECRET!, 'SESSION_SECRET');
    } catch (error) {
      console.warn('⚠️  Security Warning:', (error as Error).message);
      console.warn('⚠️  This is acceptable for development, but MUST be fixed for production');
    }
  }
};

// Initialize environment configuration
export const createEnvironmentConfig = (): EnvironmentConfig => {
  validateEnvironment();

  return {
    // Server Configuration
    NODE_ENV: getEnvVar('NODE_ENV', 'development'),
    PORT: getEnvVarAsNumber('PORT', 9000),
    HOST: getEnvVar('HOST', 'localhost'),
    
    // Database Configuration
    DATABASE_URL: getEnvVar('DATABASE_URL'),
    DATABASE_HOST: getEnvVar('DATABASE_HOST', 'localhost'),
    DATABASE_PORT: getEnvVarAsNumber('DATABASE_PORT', 5432),
    DATABASE_NAME: getEnvVar('DATABASE_NAME', 'learning_platform_dev'),
    DATABASE_USER: getEnvVar('DATABASE_USER'),
    DATABASE_PASSWORD: getEnvVar('DATABASE_PASSWORD'),
    DATABASE_SSL: getEnvVarAsBoolean('DATABASE_SSL', false),
    
    // JWT Configuration
    JWT_SECRET: getEnvVar('JWT_SECRET'),
    JWT_EXPIRES_IN: getEnvVar('JWT_EXPIRES_IN', '15m'),
    JWT_REFRESH_SECRET: getEnvVar('JWT_REFRESH_SECRET'),
    JWT_REFRESH_EXPIRES_IN: getEnvVar('JWT_REFRESH_EXPIRES_IN', '7d'),
    
    // Frontend Configuration
    FRONTEND_URL: getEnvVar('FRONTEND_URL', 'http://localhost:9001'),
    ALLOWED_ORIGINS: getEnvVarAsArray('ALLOWED_ORIGINS', ',', ['http://localhost:9001']),
    
    // Redis Configuration
    REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
    REDIS_HOST: getEnvVar('REDIS_HOST', 'localhost'),
    REDIS_PORT: getEnvVarAsNumber('REDIS_PORT', 6379),
    REDIS_PASSWORD: process.env.REDIS_PASSWORD,
    
    // Email Configuration
    EMAIL_FROM: getEnvVar('EMAIL_FROM', 'noreply@learningplatform.com'),
    EMAIL_SERVICE: getEnvVar('EMAIL_SERVICE', 'sendgrid'),
    SENDGRID_API_KEY: process.env.SENDGRID_API_KEY,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : undefined,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    SMTP_SECURE: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : undefined,
    
    // File Upload Configuration
    UPLOAD_MAX_SIZE: getEnvVarAsNumber('UPLOAD_MAX_SIZE', 10485760), // 10MB
    UPLOAD_ALLOWED_TYPES: getEnvVarAsArray('UPLOAD_ALLOWED_TYPES', ',', [
      'image/jpeg', 'image/png', 'image/gif', 'video/mp4'
    ]),
    UPLOAD_DESTINATION: getEnvVar('UPLOAD_DESTINATION', 'uploads'),
    
    // AWS Configuration
    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    AWS_REGION: process.env.AWS_REGION,
    AWS_S3_BUCKET: process.env.AWS_S3_BUCKET,
    
    // Code Execution Configuration
    SANDBOX_TIMEOUT: getEnvVarAsNumber('SANDBOX_TIMEOUT', 10000),
    SANDBOX_MEMORY_LIMIT: getEnvVar('SANDBOX_MEMORY_LIMIT', '128MB'),
    SANDBOX_ENABLED: getEnvVarAsBoolean('SANDBOX_ENABLED', true),
    
    // Rate Limiting Configuration
    RATE_LIMIT_WINDOW_MS: getEnvVarAsNumber('RATE_LIMIT_WINDOW_MS', 900000), // 15 minutes
    RATE_LIMIT_MAX_REQUESTS: getEnvVarAsNumber('RATE_LIMIT_MAX_REQUESTS', 100),
    RATE_LIMIT_SKIP_SUCCESSFUL_REQUESTS: getEnvVarAsBoolean('RATE_LIMIT_SKIP_SUCCESSFUL_REQUESTS', true),
    
    // Logging Configuration
    LOG_LEVEL: getEnvVar('LOG_LEVEL', 'info'),
    LOG_FILE: getEnvVar('LOG_FILE', 'logs/app.log'),
    LOG_MAX_SIZE: getEnvVar('LOG_MAX_SIZE', '10m'),
    LOG_MAX_FILES: getEnvVarAsNumber('LOG_MAX_FILES', 5),
    
    // Monitoring Configuration
    ENABLE_PROMETHEUS: getEnvVarAsBoolean('ENABLE_PROMETHEUS', false),
    PROMETHEUS_PORT: getEnvVarAsNumber('PROMETHEUS_PORT', 9090),
    HEALTH_CHECK_INTERVAL: getEnvVarAsNumber('HEALTH_CHECK_INTERVAL', 30000),
    
    // Security Configuration
    BCRYPT_ROUNDS: getEnvVarAsNumber('BCRYPT_ROUNDS', 12),
    SESSION_SECRET: getEnvVar('SESSION_SECRET'),
    CORS_CREDENTIALS: getEnvVarAsBoolean('CORS_CREDENTIALS', true),
    HELMET_ENABLED: getEnvVarAsBoolean('HELMET_ENABLED', true),
    
    // External APIs
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    GOOGLE_ANALYTICS_ID: process.env.GOOGLE_ANALYTICS_ID,
    
    // Feature Flags
    ENABLE_REGISTRATION: getEnvVarAsBoolean('ENABLE_REGISTRATION', true),
    ENABLE_GUEST_ACCESS: getEnvVarAsBoolean('ENABLE_GUEST_ACCESS', false),
    ENABLE_SOCIAL_LOGIN: getEnvVarAsBoolean('ENABLE_SOCIAL_LOGIN', false),
    ENABLE_CODE_EXECUTION: getEnvVarAsBoolean('ENABLE_CODE_EXECUTION', true),
    ENABLE_ACHIEVEMENTS: getEnvVarAsBoolean('ENABLE_ACHIEVEMENTS', true),
    
    // Development Tools
    ENABLE_GRAPHQL_PLAYGROUND: getEnvVarAsBoolean('ENABLE_GRAPHQL_PLAYGROUND', true),
    ENABLE_API_DOCS: getEnvVarAsBoolean('ENABLE_API_DOCS', true),
    ENABLE_DEBUG_ROUTES: getEnvVarAsBoolean('ENABLE_DEBUG_ROUTES', false)
  };
};

// Export singleton instance
export const env = createEnvironmentConfig();

// Environment utility functions
export const isProduction = (): boolean => env.NODE_ENV === 'production';
export const isDevelopment = (): boolean => env.NODE_ENV === 'development';
export const isTest = (): boolean => env.NODE_ENV === 'test';

// Configuration validation functions
export const validateDatabaseConfig = (): void => {
  if (!env.DATABASE_URL && (!env.DATABASE_HOST || !env.DATABASE_USER || !env.DATABASE_PASSWORD)) {
    throw new Error('Either DATABASE_URL or DATABASE_HOST, DATABASE_USER, and DATABASE_PASSWORD must be provided');
  }
};

export const validateEmailConfig = (): void => {
  if (env.EMAIL_SERVICE === 'sendgrid' && !env.SENDGRID_API_KEY) {
    throw new Error('SENDGRID_API_KEY is required when EMAIL_SERVICE is sendgrid');
  }
  
  if (env.EMAIL_SERVICE === 'smtp' && (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS)) {
    throw new Error('SMTP_HOST, SMTP_USER, and SMTP_PASS are required when EMAIL_SERVICE is smtp');
  }
};

export const validateAWSConfig = (): void => {
  const awsVars = [env.AWS_ACCESS_KEY_ID, env.AWS_SECRET_ACCESS_KEY, env.AWS_REGION, env.AWS_S3_BUCKET];
  const hasAnyAWSVar = awsVars.some(v => v !== undefined);
  const hasAllAWSVars = awsVars.every(v => v !== undefined);
  
  if (hasAnyAWSVar && !hasAllAWSVars) {
    throw new Error('All AWS configuration variables must be provided when using AWS services');
  }
};

// Run all validations
export const validateAllConfigurations = (): void => {
  validateDatabaseConfig();
  validateEmailConfig();
  validateAWSConfig();
};

// Generate cryptographically secure random secret
export const generateSecureSecret = (length: number = 64): string => {
  const crypto = require('crypto');
  return crypto.randomBytes(length).toString('base64').slice(0, length);
};

// Log example secure secrets in development
if (isDevelopment() && process.env.GENERATE_SECRETS === 'true') {
  console.log('\n🔐 Example secure secrets for .env file:');
  console.log(`JWT_SECRET=${generateSecureSecret()}`);
  console.log(`JWT_REFRESH_SECRET=${generateSecureSecret()}`);
  console.log(`SESSION_SECRET=${generateSecureSecret()}`);
  console.log('\n');
}

export default env;