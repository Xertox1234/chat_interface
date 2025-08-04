import pool from '../config/database';
import logger from '../config/logger';

interface UserFilters {
  page: number;
  limit: number;
  role?: string;
  search?: string;
  status?: string;
}

interface CourseFilters {
  page: number;
  limit: number;
  published?: boolean;
}

interface UserUpdateData {
  role?: string;
  active?: boolean;
  firstName?: string;
  lastName?: string;
}

export class AdminService {
  async getUsers(filters: UserFilters) {
    try {
      const { page, limit, role, search, status } = filters;
      const offset = (page - 1) * limit;

      let whereConditions = [];
      let queryParams: any[] = [];
      let paramIndex = 1;

      // Build WHERE conditions
      if (role) {
        whereConditions.push(`u.role = $${paramIndex}`);
        queryParams.push(role);
        paramIndex++;
      }

      if (search) {
        whereConditions.push(`(u.email ILIKE $${paramIndex} OR u.first_name ILIKE $${paramIndex} OR u.last_name ILIKE $${paramIndex})`);
        queryParams.push(`%${search}%`);
        paramIndex++;
      }

      if (status === 'active') {
        whereConditions.push(`u.last_login > NOW() - INTERVAL '30 days'`);
      } else if (status === 'inactive') {
        whereConditions.push(`(u.last_login IS NULL OR u.last_login <= NOW() - INTERVAL '30 days')`);
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM users u
        ${whereClause}
      `;
      const countResult = await pool.query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].total);

      // Get users with enrollment stats
      const usersQuery = `
        SELECT 
          u.id,
          u.uuid,
          u.email,
          u.first_name,
          u.last_name,
          u.role,
          u.email_verified,
          u.last_login,
          u.created_at,
          COUNT(DISTINCT ce.id) as enrolled_courses,
          COUNT(DISTINCT up.id) as completed_lessons,
          COALESCE(AVG(up.score), 0) as avg_score
        FROM users u
        LEFT JOIN course_enrollments ce ON u.id = ce.user_id
        LEFT JOIN user_progress up ON u.id = up.user_id AND up.status = 'completed'
        ${whereClause}
        GROUP BY u.id, u.uuid, u.email, u.first_name, u.last_name, u.role, u.email_verified, u.last_login, u.created_at
        ORDER BY u.created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      queryParams.push(limit, offset);
      const usersResult = await pool.query(usersQuery, queryParams);

      return {
        users: usersResult.rows.map(row => ({
          id: row.id,
          uuid: row.uuid,
          email: row.email,
          firstName: row.first_name,
          lastName: row.last_name,
          role: row.role,
          emailVerified: row.email_verified,
          lastLogin: row.last_login,
          createdAt: row.created_at,
          stats: {
            enrolledCourses: parseInt(row.enrolled_courses),
            completedLessons: parseInt(row.completed_lessons),
            avgScore: parseFloat(row.avg_score) || 0
          }
        })),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      const err = error as Error;
      logger.error('AdminService: Failed to get users', { error: err.message });
      throw new Error('Failed to retrieve users');
    }
  }

  async getUserById(userId: number) {
    try {
      const userQuery = `
        SELECT 
          u.id,
          u.uuid,
          u.email,
          u.first_name,
          u.last_name,
          u.role,
          u.email_verified,
          u.last_login,
          u.created_at,
          u.updated_at,
          COUNT(DISTINCT ce.id) as enrolled_courses,
          COUNT(DISTINCT up.id) as completed_lessons,
          COALESCE(AVG(up.score), 0) as avg_score,
          COUNT(DISTINCT CASE WHEN up.status = 'completed' AND up.completed_at > NOW() - INTERVAL '7 days' THEN up.id END) as recent_completions
        FROM users u
        LEFT JOIN course_enrollments ce ON u.id = ce.user_id
        LEFT JOIN user_progress up ON u.id = up.user_id
        WHERE u.id = $1
        GROUP BY u.id, u.uuid, u.email, u.first_name, u.last_name, u.role, u.email_verified, u.last_login, u.created_at, u.updated_at
      `;

      const userResult = await pool.query(userQuery, [userId]);
      if (userResult.rows.length === 0) {
        return null;
      }

      const user = userResult.rows[0];

      // Get recent course progress
      const progressQuery = `
        SELECT 
          c.title as course_title,
          l.title as lesson_title,
          up.status,
          up.score,
          up.completed_at,
          up.updated_at
        FROM user_progress up
        JOIN lessons l ON up.lesson_id = l.id
        JOIN courses c ON l.course_id = c.id
        WHERE up.user_id = $1
        ORDER BY up.updated_at DESC
        LIMIT 10
      `;

      const progressResult = await pool.query(progressQuery, [userId]);

      return {
        id: user.id,
        uuid: user.uuid,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        emailVerified: user.email_verified,
        lastLogin: user.last_login,
        createdAt: user.created_at,
        updatedAt: user.updated_at,
        stats: {
          enrolledCourses: parseInt(user.enrolled_courses),
          completedLessons: parseInt(user.completed_lessons),
          avgScore: parseFloat(user.avg_score) || 0,
          recentCompletions: parseInt(user.recent_completions)
        },
        recentProgress: progressResult.rows.map(row => ({
          courseTitle: row.course_title,
          lessonTitle: row.lesson_title,
          status: row.status,
          score: row.score,
          completedAt: row.completed_at,
          updatedAt: row.updated_at
        }))
      };
    } catch (error) {
      const err = error as Error;
      logger.error('AdminService: Failed to get user by ID', { userId, error: err.message });
      throw new Error('Failed to retrieve user details');
    }
  }

  async updateUser(userId: number, data: UserUpdateData) {
    try {
      const updateFields = [];
      const queryParams: any[] = [];
      let paramIndex = 1;

      if (data.role !== undefined) {
        updateFields.push(`role = $${paramIndex}`);
        queryParams.push(data.role);
        paramIndex++;
      }

      if (data.firstName !== undefined) {
        updateFields.push(`first_name = $${paramIndex}`);
        queryParams.push(data.firstName);
        paramIndex++;
      }

      if (data.lastName !== undefined) {
        updateFields.push(`last_name = $${paramIndex}`);
        queryParams.push(data.lastName);
        paramIndex++;
      }

      updateFields.push(`updated_at = NOW()`);

      if (updateFields.length === 1) { // Only updated_at
        throw new Error('No valid fields to update');
      }

      const updateQuery = `
        UPDATE users 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING id, uuid, email, first_name, last_name, role, email_verified, last_login, created_at, updated_at
      `;

      queryParams.push(userId);
      const result = await pool.query(updateQuery, queryParams);

      if (result.rows.length === 0) {
        throw new Error('User not found');
      }

      const user = result.rows[0];
      return {
        id: user.id,
        uuid: user.uuid,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        emailVerified: user.email_verified,
        lastLogin: user.last_login,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      };
    } catch (error) {
      const err = error as Error;
      logger.error('AdminService: Failed to update user', { userId, error: err.message });
      throw error;
    }
  }

  async deleteUser(userId: number) {
    try {
      // Soft delete by removing personal information but keeping records for data integrity
      const deleteQuery = `
        UPDATE users 
        SET 
          email = CONCAT('deleted_', id, '@deleted.local'),
          first_name = 'Deleted',
          last_name = 'User',
          password_hash = 'deleted',
          updated_at = NOW()
        WHERE id = $1
        RETURNING id
      `;

      const result = await pool.query(deleteQuery, [userId]);
      if (result.rows.length === 0) {
        throw new Error('User not found');
      }

      return { success: true };
    } catch (error) {
      const err = error as Error;
      logger.error('AdminService: Failed to delete user', { userId, error: err.message });
      throw new Error('Failed to delete user');
    }
  }

  async getCourses(filters: CourseFilters) {
    try {
      const { page, limit, published } = filters;
      const offset = (page - 1) * limit;

      let whereConditions = [];
      let queryParams: any[] = [];
      let paramIndex = 1;

      if (published !== undefined) {
        whereConditions.push(`c.published = $${paramIndex}`);
        queryParams.push(published);
        paramIndex++;
      }

      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

      // Get total count
      const countQuery = `
        SELECT COUNT(*) as total
        FROM courses c
        ${whereClause}
      `;
      const countResult = await pool.query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].total);

      // Get courses with stats
      const coursesQuery = `
        SELECT 
          c.id,
          c.uuid,
          c.title,
          c.description,
          c.slug,
          c.published,
          c.difficulty_level,
          c.estimated_hours,
          c.created_at,
          c.updated_at,
          u.first_name || ' ' || u.last_name as creator_name,
          u.email as creator_email,
          COUNT(DISTINCT l.id) as lesson_count,
          COUNT(DISTINCT ce.id) as enrollment_count,
          COUNT(DISTINCT CASE WHEN up.status = 'completed' THEN up.user_id END) as completion_count
        FROM courses c
        LEFT JOIN users u ON c.creator_id = u.id
        LEFT JOIN lessons l ON c.id = l.course_id
        LEFT JOIN course_enrollments ce ON c.id = ce.course_id
        LEFT JOIN user_progress up ON l.id = up.lesson_id
        ${whereClause}
        GROUP BY c.id, c.uuid, c.title, c.description, c.slug, c.published, c.difficulty_level, c.estimated_hours, c.created_at, c.updated_at, u.first_name, u.last_name, u.email
        ORDER BY c.created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      queryParams.push(limit, offset);
      const coursesResult = await pool.query(coursesQuery, queryParams);

      return {
        courses: coursesResult.rows.map(row => ({
          id: row.id,
          uuid: row.uuid,
          title: row.title,
          description: row.description,
          slug: row.slug,
          published: row.published,
          difficultyLevel: row.difficulty_level,
          estimatedHours: row.estimated_hours,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          creator: {
            name: row.creator_name,
            email: row.creator_email
          },
          stats: {
            lessonCount: parseInt(row.lesson_count),
            enrollmentCount: parseInt(row.enrollment_count),
            completionCount: parseInt(row.completion_count)
          }
        })),
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      };
    } catch (error) {
      const err = error as Error;
      logger.error('AdminService: Failed to get courses', { error: err.message });
      throw new Error('Failed to retrieve courses');
    }
  }

  async updateCourseStatus(courseId: number, published: boolean) {
    try {
      const updateQuery = `
        UPDATE courses 
        SET published = $1, updated_at = NOW()
        WHERE id = $2
        RETURNING id, uuid, title, slug, published, updated_at
      `;

      const result = await pool.query(updateQuery, [published, courseId]);
      if (result.rows.length === 0) {
        throw new Error('Course not found');
      }

      const course = result.rows[0];
      return {
        id: course.id,
        uuid: course.uuid,
        title: course.title,
        slug: course.slug,
        published: course.published,
        updatedAt: course.updated_at
      };
    } catch (error) {
      const err = error as Error;
      logger.error('AdminService: Failed to update course status', { courseId, published, error: err.message });
      throw new Error('Failed to update course status');
    }
  }
}

export const adminService = new AdminService();