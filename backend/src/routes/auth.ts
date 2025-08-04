import express, { Request, Response } from 'express';
import { UserService } from '../services/userService';
import { AuthMiddleware } from '../middleware/auth';
import { CreateUserRequest, LoginRequest, ApiResponse } from '../types/database';
import { validatePassword } from '../utils/passwordValidation';
import { sanitizeEmail, sanitizeName } from '../utils/validation';
import { asyncHandler, createErrorResponse, createSuccessResponse, AppError } from '../utils/errorHandling';
import { authRateLimit, strictRateLimit } from '../middleware/rateLimiting';
import logger from '../config/logger';

const router = express.Router();

/**
 * Input validation middleware
 */
const validateRegistration = (req: Request, res: Response, next: express.NextFunction) => {
  try {
    const { email, password, firstName, lastName } = req.body;

    // Email validation and sanitization
    req.body.email = sanitizeEmail(email);

    // Password validation
    const passwordValidation = validatePassword(password);
    if (!passwordValidation.isValid) {
      throw new AppError('Password validation failed', 400, true, {
        details: passwordValidation.errors
      });
    }

    // Optional name validation and sanitization
    if (firstName) {
      req.body.firstName = sanitizeName(firstName, 'First name');
    }

    if (lastName) {
      req.body.lastName = sanitizeName(lastName, 'Last name');
    }

    next();
  } catch (error) {
    const response = createErrorResponse(error as Error, req.requestId);
    const statusCode = error instanceof AppError ? error.statusCode : 400;
    res.status(statusCode).json(response);
  }
};

const validateLogin = (req: Request, res: Response, next: express.NextFunction) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new AppError('Email and password must be strings', 400);
    }

    // Sanitize email for login
    req.body.email = sanitizeEmail(email);

    next();
  } catch (error) {
    const response = createErrorResponse(error as Error, req.requestId);
    const statusCode = error instanceof AppError ? error.statusCode : 400;
    res.status(statusCode).json(response);
  }
};

/**
 * POST /api/auth/register
 * Register a new user
 */
router.post('/register', authRateLimit, validateRegistration, async (req: Request, res: Response) => {
  const userData: CreateUserRequest = {
    email: req.body.email.toLowerCase().trim(),
    password: req.body.password,
    firstName: req.body.firstName?.trim(),
    lastName: req.body.lastName?.trim(),
    role: req.body.role || 'student'
  };

  try {
    const user = await UserService.createUser(userData);

    const response: ApiResponse = {
      success: true,
      data: {
        user: {
          id: user.id,
          uuid: user.uuid,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
          emailVerified: user.email_verified,
          createdAt: user.created_at
        }
      },
      message: 'User registered successfully'
    };

    res.status(201).json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Registration error:', { error: err.message, email: userData.email, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: err.message
    };

    res.status(400).json(response);
  }
});

/**
 * POST /api/auth/login
 * Authenticate user and return tokens
 */
router.post('/login', authRateLimit, validateLogin, async (req: Request, res: Response) => {
  const loginData: LoginRequest = {
    email: req.body.email.toLowerCase().trim(),
    password: req.body.password
  };

  try {
    const { user, tokens } = await UserService.authenticateUser(loginData);

    const response: ApiResponse = {
      success: true,
      data: {
        user: {
          id: user.id,
          uuid: user.uuid,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
          avatarUrl: user.avatar_url,
          emailVerified: user.email_verified,
          lastLogin: user.last_login
        },
        tokens
      },
      message: 'Login successful'
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Login error:', { error: err.message, email: loginData.email, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Invalid email or password'
    };

    res.status(401).json(response);
  }
});

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token
 */
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        error: 'Refresh token is required'
      });
    }

    const tokens = await UserService.refreshAccessToken(refreshToken);

    const response: ApiResponse = {
      success: true,
      data: { tokens },
      message: 'Token refreshed successfully'
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Token refresh error:', { error: err.message, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to refresh token'
    };

    res.status(401).json(response);
  }
});

/**
 * POST /api/auth/logout
 * Logout user and invalidate refresh token
 */
router.post('/logout', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      await UserService.logoutUser(refreshToken);
    }

    const response: ApiResponse = {
      success: true,
      message: 'Logged out successfully'
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Logout error:', { error: err.message, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Logout failed'
    };

    res.status(500).json(response);
  }
});

/**
 * GET /api/auth/me
 * Get current user profile
 */
router.get('/me', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const user = await UserService.findUserById(req.user.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    const userStats = await UserService.getUserStats(user.id);

    const response: ApiResponse = {
      success: true,
      data: {
        user: {
          id: user.id,
          uuid: user.uuid,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
          avatarUrl: user.avatar_url,
          emailVerified: user.email_verified,
          lastLogin: user.last_login,
          createdAt: user.created_at
        },
        stats: userStats
      }
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Get profile error:', { error: err.message, userId: req.user?.userId, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to get user profile'
    };

    res.status(500).json(response);
  }
});

/**
 * PUT /api/auth/profile
 * Update user profile
 */
router.put('/profile', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'User not authenticated'
    });
  }

  const updates = {
    first_name: req.body.firstName,
    last_name: req.body.lastName,
    avatar_url: req.body.avatarUrl
  };

  try {
    const updatedUser = await UserService.updateUserProfile(req.user.userId, updates);

    const response: ApiResponse = {
      success: true,
      data: {
        user: {
          id: updatedUser.id,
          uuid: updatedUser.uuid,
          email: updatedUser.email,
          firstName: updatedUser.first_name,
          lastName: updatedUser.last_name,
          role: updatedUser.role,
          avatarUrl: updatedUser.avatar_url,
          emailVerified: updatedUser.email_verified,
          lastLogin: updatedUser.last_login,
          updatedAt: updatedUser.updated_at
        }
      },
      message: 'Profile updated successfully'
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Update profile error:', { error: err.message, userId: req.user.userId, updates, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: err.message
    };

    res.status(400).json(response);
  }
});

/**
 * PUT /api/auth/password
 * Change user password
 */
router.put('/password', strictRateLimit, AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'User not authenticated'
      });
    }

    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: 'Current password and new password are required'
      });
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.isValid) {
      return res.status(400).json({
        success: false,
        error: 'New password validation failed',
        details: passwordValidation.errors
      });
    }

    await UserService.changePassword(req.user.userId, currentPassword, newPassword);

    const response: ApiResponse = {
      success: true,
      message: 'Password changed successfully'
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Change password error:', { error: err.message, userId: req.user?.userId, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: err.message
    };

    res.status(400).json(response);
  }
});

export default router;