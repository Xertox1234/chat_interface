import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWTPayload, UserRole } from '../types/database';
import logger from '../config/logger';

// Extend Express Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}

export class AuthMiddleware {
  private static jwtSecret: string;

  static {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    AuthMiddleware.jwtSecret = process.env.JWT_SECRET;
  }

  /**
   * Verify JWT token and attach user to request
   */
  static authenticate = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: 'Access token required'
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    try {
      const decoded = jwt.verify(token, AuthMiddleware.jwtSecret as jwt.Secret) as JWTPayload;
      req.user = decoded;
      next();
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        res.status(401).json({
          success: false,
          error: 'Token expired'
        });
      } else if (error instanceof jwt.JsonWebTokenError) {
        res.status(401).json({
          success: false,
          error: 'Invalid token'
        });
      } else {
        res.status(500).json({
          success: false,
          error: 'Authentication error'
        });
      }
    }
  };

  /**
   * Optional authentication - doesn't fail if no token provided
   */
  static optionalAuth = (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }

    const token = authHeader.substring(7);

    try {
      const decoded = jwt.verify(token, AuthMiddleware.jwtSecret as jwt.Secret) as JWTPayload;
      req.user = decoded;
    } catch (error) {
      logger.warn('Optional auth token validation failed', {
        requestId: req.requestId,
        error: (error as Error).message,
        tokenPresent: true
      });
    }

    next();
  };

  /**
   * Require specific role(s)
   */
  static requireRole = (roles: UserRole | UserRole[]) => {
    return (req: Request, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      const allowedRoles = Array.isArray(roles) ? roles : [roles];

      if (!allowedRoles.includes(req.user.role)) {
        res.status(403).json({
          success: false,
          error: `Access denied. Required role: ${allowedRoles.join(' or ')}`
        });
        return;
      }

      next();
    };
  };

  /**
   * Require admin role
   */
  static requireAdmin = AuthMiddleware.requireRole('admin');

  /**
   * Require instructor or admin role
   */
  static requireInstructor = AuthMiddleware.requireRole(['instructor', 'admin']);

  /**
   * Check if user owns resource or is admin
   */
  static requireOwnershipOrAdmin = (userIdField = 'userId') => {
    return (req: Request, res: Response, next: NextFunction): void => {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      const resourceUserId = req.params[userIdField] || req.body[userIdField];
      const isOwner = req.user.userId.toString() === resourceUserId?.toString();
      const isAdmin = req.user.role === 'admin';

      if (!isOwner && !isAdmin) {
        res.status(403).json({
          success: false,
          error: 'Access denied. You can only access your own resources.'
        });
        return;
      }

      next();
    };
  };
}

/**
 * JWT Token utility class
 */
export class TokenService {
  private static jwtSecret: string;
  private static refreshSecret: string;
  private static jwtExpiresIn: string;
  private static refreshExpiresIn: string;

  static {
    if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
      throw new Error('JWT_SECRET and JWT_REFRESH_SECRET environment variables are required');
    }
    if (process.env.JWT_SECRET === process.env.JWT_REFRESH_SECRET) {
      throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different');
    }
    if (process.env.JWT_SECRET.length < 32) {
      throw new Error('JWT_SECRET should be at least 32 characters long');
    }
    
    TokenService.jwtSecret = process.env.JWT_SECRET;
    TokenService.refreshSecret = process.env.JWT_REFRESH_SECRET;
    TokenService.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '15m';
    TokenService.refreshExpiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
  }

  /**
   * Generate access token
   */
  static generateAccessToken(payload: { userId: number; email: string; role: string }): string {
    return jwt.sign(
      payload, 
      TokenService.jwtSecret, 
      { expiresIn: TokenService.jwtExpiresIn } as jwt.SignOptions
    );
  }

  /**
   * Generate refresh token
   */
  static generateRefreshToken(payload: { userId: number; email: string; role: string }): string {
    return jwt.sign(
      payload, 
      TokenService.refreshSecret, 
      { expiresIn: TokenService.refreshExpiresIn } as jwt.SignOptions
    );
  }

  /**
   * Verify access token
   */
  static verifyAccessToken(token: string): JWTPayload {
    return jwt.verify(token, TokenService.jwtSecret as jwt.Secret) as JWTPayload;
  }

  /**
   * Verify refresh token
   */
  static verifyRefreshToken(token: string): JWTPayload {
    return jwt.verify(token, TokenService.refreshSecret as jwt.Secret) as JWTPayload;
  }

  /**
   * Generate both access and refresh tokens
   */
  static generateTokenPair(payload: { userId: number; email: string; role: string }) {
    return {
      accessToken: TokenService.generateAccessToken(payload),
      refreshToken: TokenService.generateRefreshToken(payload)
    };
  }

  /**
   * Get token expiry date
   */
  static getTokenExpiry(token: string): Date {
    const decoded = jwt.decode(token) as any;
    return new Date(decoded.exp * 1000);
  }

  /**
   * Check if token is expired
   */
  static isTokenExpired(token: string): boolean {
    try {
      const decoded = jwt.decode(token) as any;
      const now = Math.floor(Date.now() / 1000);
      return decoded.exp < now;
    } catch {
      return true;
    }
  }
}

export default AuthMiddleware;