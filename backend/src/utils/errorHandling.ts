import { Request, Response, NextFunction } from 'express';
import logger from '../config/logger';
import { captureError } from '../config/sentry';

/**
 * Custom application error class
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly context?: Record<string, any>;

  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true,
    context?: Record<string, any>
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.context = context;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Async error handler wrapper
 */
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Standard API response interface
 */
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  details?: string[];
  requestId?: string;
  timestamp?: string;
}

/**
 * Generate standard error response
 */
export const createErrorResponse = (
  error: Error | AppError,
  requestId?: string,
  includeStack: boolean = false
): ApiResponse => {
  const isAppError = error instanceof AppError;
  
  return {
    success: false,
    error: error.message,
    requestId,
    timestamp: new Date().toISOString(),
    ...(includeStack && { stack: error.stack }),
    ...(isAppError && error.context && { details: [JSON.stringify(error.context)] })
  };
};

/**
 * Generate standard success response
 */
export const createSuccessResponse = <T>(
  data?: T,
  message?: string,
  requestId?: string
): ApiResponse<T> => {
  return {
    success: true,
    data,
    message,
    requestId,
    timestamp: new Date().toISOString()
  };
};

/**
 * Central error handling middleware
 */
export const errorHandler = (
  error: Error | AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const isAppError = error instanceof AppError;
  const statusCode = isAppError ? error.statusCode : 500;
  const isOperational = isAppError ? error.isOperational : false;

  // Log error with context
  const logContext = {
    requestId: req.requestId,
    method: req.method,
    url: req.url,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    userId: req.user?.userId,
    error: error.message,
    stack: error.stack,
    ...(isAppError && error.context && { errorContext: error.context })
  };

  if (statusCode >= 500) {
    logger.error('Server error occurred', logContext);
  } else {
    logger.warn('Client error occurred', logContext);
  }

  // Capture error in Sentry for operational errors
  if (isOperational && statusCode >= 500) {
    captureError(error, {
      context: 'error_handler',
      requestContext: {
        method: req.method,
        url: req.url,
        userId: req.user?.userId
      }
    });
  }

  // Send error response
  const response = createErrorResponse(
    error,
    req.requestId,
    process.env.NODE_ENV === 'development'
  );

  res.status(statusCode).json(response);
};

/**
 * 404 handler for unknown routes
 */
export const notFoundHandler = (req: Request, res: Response): void => {
  const error = new AppError(
    `Route ${req.originalUrl} not found`,
    404,
    true,
    { method: req.method, url: req.originalUrl }
  );

  const response = createErrorResponse(error, req.requestId);
  res.status(404).json(response);
};

/**
 * Database error handler
 */
export const handleDatabaseError = (error: any): AppError => {
  if (error.code === '23505') { // Unique constraint violation
    return new AppError(
      'Resource already exists',
      409,
      true,
      { constraint: error.constraint, detail: error.detail }
    );
  }

  if (error.code === '23503') { // Foreign key constraint violation
    return new AppError(
      'Referenced resource does not exist',
      400,
      true,
      { constraint: error.constraint, detail: error.detail }
    );
  }

  if (error.code === '23502') { // Not null violation
    return new AppError(
      'Required field is missing',
      400,
      true,
      { column: error.column, detail: error.detail }
    );
  }

  // Generic database error
  return new AppError(
    'Database operation failed',
    500,
    true,
    { code: error.code, detail: error.detail }
  );
};

/**
 * Validation error helper
 */
export const createValidationError = (
  field: string,
  message: string,
  value?: any
): AppError => {
  return new AppError(
    `Validation failed for field '${field}': ${message}`,
    400,
    true,
    { field, value, type: 'validation' }
  );
};

/**
 * Authentication error helper
 */
export const createAuthError = (message: string = 'Authentication required'): AppError => {
  return new AppError(message, 401, true, { type: 'authentication' });
};

/**
 * Authorization error helper
 */
export const createAuthorizationError = (
  message: string = 'Insufficient permissions'
): AppError => {
  return new AppError(message, 403, true, { type: 'authorization' });
};