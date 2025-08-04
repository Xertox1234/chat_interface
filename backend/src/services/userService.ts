import bcrypt from 'bcrypt';
import { pool } from '../config/database';
import { User, CreateUserRequest, LoginRequest, UserRole, AuthTokens, JWTPayload } from '../types/database';
import { TokenService } from '../middleware/auth';
import logger from '../config/logger';

export class UserService {
  private static saltRounds = parseInt(process.env.BCRYPT_ROUNDS || '10');

  /**
   * Create a new user
   */
  static async createUser(userData: CreateUserRequest): Promise<User> {
    const { email, password, firstName, lastName, role = 'student' } = userData;

    // Check if user already exists
    const existingUser = await UserService.findUserByEmail(email);
    if (existingUser) {
      throw new Error('User with this email already exists');
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, UserService.saltRounds);

    // Insert user into database
    const query = `
      INSERT INTO users (email, password_hash, first_name, last_name, role)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, uuid, email, first_name, last_name, role, email_verified, created_at, updated_at
    `;

    const values = [email, passwordHash, firstName, lastName, role];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error: any) {
      if (error.code === '23505') { // Unique violation
        throw new Error('User with this email already exists');
      }
      throw new Error('Failed to create user: ' + error.message);
    }
  }

  /**
   * Find user by email
   */
  static async findUserByEmail(email: string): Promise<User | null> {
    const query = 'SELECT * FROM users WHERE email = $1';
    
    try {
      const result = await pool.query(query, [email]);
      return result.rows[0] || null;
    } catch (error) {
      throw new Error('Failed to find user by email');
    }
  }

  /**
   * Find user by ID
   */
  static async findUserById(id: number): Promise<User | null> {
    const query = `
      SELECT id, uuid, email, first_name, last_name, role, avatar_url, 
             email_verified, last_login, created_at, updated_at
      FROM users WHERE id = $1
    `;
    
    try {
      const result = await pool.query(query, [id]);
      return result.rows[0] || null;
    } catch (error) {
      throw new Error('Failed to find user by ID');
    }
  }

  /**
   * Authenticate user and return tokens
   */
  static async authenticateUser(loginData: LoginRequest): Promise<{ user: Omit<User, 'password_hash'>, tokens: AuthTokens }> {
    const { email, password } = loginData;

    // Find user by email
    const user = await UserService.findUserByEmail(email);
    if (!user) {
      throw new Error('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      throw new Error('Invalid email or password');
    }

    // Update last login
    await UserService.updateLastLogin(user.id);

    // Generate tokens
    const tokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role
    };

    const tokens = TokenService.generateTokenPair(tokenPayload);

    // Store refresh token in database
    await UserService.storeRefreshToken(user.id, tokens.refreshToken);

    // Return user without password hash
    const { password_hash, ...userWithoutPassword } = user;

    return {
      user: userWithoutPassword,
      tokens
    };
  }

  /**
   * Update user's last login timestamp
   */
  static async updateLastLogin(userId: number): Promise<void> {
    const query = 'UPDATE users SET last_login = NOW() WHERE id = $1';
    
    try {
      await pool.query(query, [userId]);
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to update last login:', { error: err.message, userId, stack: err.stack });
    }
  }

  /**
   * Store refresh token in database
   */
  static async storeRefreshToken(userId: number, refreshToken: string, userAgent?: string): Promise<void> {
    const expiresAt = TokenService.getTokenExpiry(refreshToken);
    
    const query = `
      INSERT INTO user_sessions (user_id, refresh_token, expires_at, user_agent)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (refresh_token) DO UPDATE SET
        expires_at = EXCLUDED.expires_at,
        last_used = NOW(),
        user_agent = EXCLUDED.user_agent
    `;

    try {
      await pool.query(query, [userId, refreshToken, expiresAt, userAgent]);
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to store refresh token:', { error: err.message, userId, stack: err.stack });
    }
  }

  /**
   * Refresh access token using refresh token
   */
  static async refreshAccessToken(refreshToken: string): Promise<AuthTokens> {
    try {
      // Verify refresh token
      const decoded = TokenService.verifyRefreshToken(refreshToken);

      // Check if refresh token exists in database
      const query = `
        SELECT us.*, u.email, u.role
        FROM user_sessions us
        JOIN users u ON us.user_id = u.id
        WHERE us.refresh_token = $1 AND us.expires_at > NOW()
      `;

      const result = await pool.query(query, [refreshToken]);
      
      if (result.rows.length === 0) {
        throw new Error('Invalid or expired refresh token');
      }

      const session = result.rows[0];

      // Generate new token pair
      const tokenPayload = {
        userId: session.user_id,
        email: session.email,
        role: session.role
      };

      const newTokens = TokenService.generateTokenPair(tokenPayload);

      // Update refresh token in database
      await UserService.storeRefreshToken(session.user_id, newTokens.refreshToken);

      return newTokens;
    } catch (error) {
      throw new Error('Failed to refresh token: ' + (error as Error).message);
    }
  }

  /**
   * Logout user (invalidate refresh token)
   */
  static async logoutUser(refreshToken: string): Promise<void> {
    const query = 'DELETE FROM user_sessions WHERE refresh_token = $1';
    
    try {
      await pool.query(query, [refreshToken]);
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to logout user:', { error: err.message, stack: err.stack });
    }
  }

  /**
   * Update user profile
   */
  static async updateUserProfile(userId: number, updates: Partial<Pick<User, 'first_name' | 'last_name' | 'avatar_url'>>): Promise<User> {
    const allowedFields = ['first_name', 'last_name', 'avatar_url'];
    const updateFields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    // Build dynamic update query
    Object.entries(updates).forEach(([key, value]) => {
      if (allowedFields.includes(key) && value !== undefined) {
        updateFields.push(`${key} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    });

    if (updateFields.length === 0) {
      throw new Error('No valid fields to update');
    }

    values.push(userId); // Add userId for WHERE clause

    const query = `
      UPDATE users 
      SET ${updateFields.join(', ')}, updated_at = NOW()
      WHERE id = $${paramIndex}
      RETURNING id, uuid, email, first_name, last_name, role, avatar_url, 
                email_verified, last_login, created_at, updated_at
    `;

    try {
      const result = await pool.query(query, values);
      
      if (result.rows.length === 0) {
        throw new Error('User not found');
      }

      return result.rows[0];
    } catch (error) {
      throw new Error('Failed to update user profile: ' + (error as Error).message);
    }
  }

  /**
   * Change user password
   */
  static async changePassword(userId: number, currentPassword: string, newPassword: string): Promise<void> {
    // Get current password hash
    const userQuery = 'SELECT password_hash FROM users WHERE id = $1';
    const userResult = await pool.query(userQuery, [userId]);
    
    if (userResult.rows.length === 0) {
      throw new Error('User not found');
    }

    // Verify current password
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, userResult.rows[0].password_hash);
    if (!isCurrentPasswordValid) {
      throw new Error('Current password is incorrect');
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, UserService.saltRounds);

    // Update password
    const updateQuery = 'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2';
    
    try {
      await pool.query(updateQuery, [newPasswordHash, userId]);
    } catch (error) {
      throw new Error('Failed to change password');
    }
  }

  /**
   * Get user statistics
   */
  static async getUserStats(userId: number) {
    const query = `
      SELECT 
        COUNT(DISTINCT ce.course_id) as enrolled_courses,
        COUNT(DISTINCT CASE WHEN up.status = 'completed' THEN up.lesson_id END) as completed_lessons,
        COALESCE(SUM(up.time_spent_minutes), 0) as total_time_spent,
        COUNT(DISTINCT ua.achievement_id) as earned_achievements
      FROM users u
      LEFT JOIN course_enrollments ce ON u.id = ce.user_id
      LEFT JOIN user_progress up ON u.id = up.user_id
      LEFT JOIN user_achievements ua ON u.id = ua.user_id
      WHERE u.id = $1
      GROUP BY u.id
    `;

    try {
      const result = await pool.query(query, [userId]);
      return result.rows[0] || {
        enrolled_courses: 0,
        completed_lessons: 0,
        total_time_spent: 0,
        earned_achievements: 0
      };
    } catch (error) {
      throw new Error('Failed to get user statistics');
    }
  }
}