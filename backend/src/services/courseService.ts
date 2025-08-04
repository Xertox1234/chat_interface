import { pool } from '../config/database';
import { Course, CreateCourseRequest, CourseEnrollment } from '../types/database';

export class CourseService {
  
  /**
   * Get all published courses with enrollment info
   */
  static async getPublishedCourses(userId?: number): Promise<(Course & { enrollmentInfo?: CourseEnrollment; lessonCount?: number })[]> {
    let query = `
      SELECT 
        c.*,
        u.first_name || ' ' || u.last_name as instructor_name,
        COUNT(l.id) as lesson_count
        ${userId ? ', ce.enrolled_at, ce.progress_percentage, ce.completed_at' : ''}
      FROM courses c
      LEFT JOIN users u ON c.creator_id = u.id
      LEFT JOIN lessons l ON c.id = l.course_id
      ${userId ? 'LEFT JOIN course_enrollments ce ON c.id = ce.course_id AND ce.user_id = $1' : ''}
      WHERE c.published = true
      GROUP BY c.id, u.first_name, u.last_name ${userId ? ', ce.enrolled_at, ce.progress_percentage, ce.completed_at' : ''}
      ORDER BY c.created_at DESC
    `;

    try {
      const values = userId ? [userId] : [];
      const result = await pool.query(query, values);
      
      return result.rows.map(row => ({
        ...row,
        lesson_count: parseInt(row.lesson_count),
        enrollmentInfo: userId && row.enrolled_at ? {
          id: row.enrollment_id,
          user_id: userId,
          course_id: row.id,
          enrolled_at: row.enrolled_at,
          completed_at: row.completed_at,
          progress_percentage: parseFloat(row.progress_percentage) || 0
        } : undefined
      }));
    } catch (error) {
      throw new Error(`Failed to get courses: ${(error as Error).message}`);
    }
  }

  /**
   * Get a specific course by ID or slug
   */
  static async getCourse(identifier: number | string, userId?: number): Promise<(Course & { enrollmentInfo?: CourseEnrollment; instructorName?: string; lessonCount?: number }) | null> {
    const isNumeric = typeof identifier === 'number' || !isNaN(Number(identifier));
    
    let query = `
      SELECT 
        c.*,
        u.first_name || ' ' || u.last_name as instructor_name,
        COUNT(l.id) as lesson_count
        ${userId ? ', ce.enrolled_at, ce.progress_percentage, ce.completed_at' : ''}
      FROM courses c
      LEFT JOIN users u ON c.creator_id = u.id
      LEFT JOIN lessons l ON c.id = l.course_id AND l.is_published = true
      ${userId ? 'LEFT JOIN course_enrollments ce ON c.id = ce.course_id AND ce.user_id = $2' : ''}
      WHERE c.published = true AND c.${isNumeric ? 'id' : 'slug'} = $1
      GROUP BY c.id, u.first_name, u.last_name ${userId ? ', ce.enrolled_at, ce.progress_percentage, ce.completed_at' : ''}
    `;

    try {
      const values = userId ? [identifier, userId] : [identifier];
      const result = await pool.query(query, values);
      
      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      
      return {
        ...row,
        lesson_count: parseInt(row.lesson_count),
        instructorName: row.instructor_name,
        enrollmentInfo: userId && row.enrolled_at ? {
          id: row.enrollment_id,
          user_id: userId,
          course_id: row.id,
          enrolled_at: row.enrolled_at,
          completed_at: row.completed_at,
          progress_percentage: parseFloat(row.progress_percentage) || 0
        } : undefined
      };
    } catch (error) {
      throw new Error(`Failed to get course: ${(error as Error).message}`);
    }
  }

  /**
   * Create a new course
   */
  static async createCourse(courseData: CreateCourseRequest, creatorId: number): Promise<Course> {
    const {
      title,
      description,
      slug,
      difficulty_level = 1,
      estimated_hours,
      cover_image_url,
      prerequisites = []
    } = courseData;

    const query = `
      INSERT INTO courses (
        title, description, slug, creator_id, difficulty_level, 
        estimated_hours, cover_image_url, prerequisites
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const values = [
      title,
      description,
      slug,
      creatorId,
      difficulty_level,
      estimated_hours,
      cover_image_url,
      prerequisites
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error: any) {
      if (error.code === '23505') { // Unique violation
        throw new Error('Course with this slug already exists');
      }
      throw new Error(`Failed to create course: ${error.message}`);
    }
  }

  /**
   * Enroll user in a course
   */
  static async enrollUser(userId: number, courseId: number): Promise<CourseEnrollment> {
    // Check if course exists and is published
    const courseQuery = 'SELECT id FROM courses WHERE id = $1 AND published = true';
    const courseResult = await pool.query(courseQuery, [courseId]);
    
    if (courseResult.rows.length === 0) {
      throw new Error('Course not found or not published');
    }

    // Check if user is already enrolled
    const enrollmentQuery = 'SELECT * FROM course_enrollments WHERE user_id = $1 AND course_id = $2';
    const existingEnrollment = await pool.query(enrollmentQuery, [userId, courseId]);
    
    if (existingEnrollment.rows.length > 0) {
      throw new Error('User is already enrolled in this course');
    }

    // Create enrollment
    const insertQuery = `
      INSERT INTO course_enrollments (user_id, course_id)
      VALUES ($1, $2)
      RETURNING *
    `;

    try {
      const result = await pool.query(insertQuery, [userId, courseId]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Failed to enroll user: ${(error as Error).message}`);
    }
  }

  /**
   * Get user's enrolled courses
   */
  static async getUserEnrollments(userId: number): Promise<(Course & { enrollmentInfo: CourseEnrollment; lessonCount: number })[]> {
    const query = `
      SELECT 
        c.*,
        ce.enrolled_at,
        ce.progress_percentage,
        ce.completed_at,
        COUNT(l.id) as lesson_count,
        u.first_name || ' ' || u.last_name as instructor_name
      FROM course_enrollments ce
      JOIN courses c ON ce.course_id = c.id
      LEFT JOIN users u ON c.creator_id = u.id
      LEFT JOIN lessons l ON c.id = l.course_id AND l.is_published = true
      WHERE ce.user_id = $1
      GROUP BY c.id, ce.enrolled_at, ce.progress_percentage, ce.completed_at, u.first_name, u.last_name
      ORDER BY ce.enrolled_at DESC
    `;

    try {
      const result = await pool.query(query, [userId]);
      
      return result.rows.map(row => ({
        ...row,
        lesson_count: parseInt(row.lesson_count),
        instructorName: row.instructor_name,
        enrollmentInfo: {
          id: row.enrollment_id,
          user_id: userId,
          course_id: row.id,
          enrolled_at: row.enrolled_at,
          completed_at: row.completed_at,
          progress_percentage: parseFloat(row.progress_percentage) || 0
        }
      }));
    } catch (error) {
      throw new Error(`Failed to get user enrollments: ${(error as Error).message}`);
    }
  }

  /**
   * Update course publication status
   */
  static async updateCourseStatus(courseId: number, published: boolean, userId: number): Promise<Course> {
    // Check if user owns the course or is admin
    const ownershipQuery = `
      SELECT c.*, u.role 
      FROM courses c, users u 
      WHERE c.id = $1 AND u.id = $2 
      AND (c.creator_id = $2 OR u.role = 'admin')
    `;
    
    const ownershipResult = await pool.query(ownershipQuery, [courseId, userId]);
    
    if (ownershipResult.rows.length === 0) {
      throw new Error('You do not have permission to modify this course');
    }

    const updateQuery = `
      UPDATE courses 
      SET published = $1, updated_at = NOW()
      WHERE id = $2
      RETURNING *
    `;

    try {
      const result = await pool.query(updateQuery, [published, courseId]);
      return result.rows[0];
    } catch (error) {
      throw new Error(`Failed to update course status: ${(error as Error).message}`);
    }
  }

  /**
   * Get course analytics for instructor/admin
   */
  static async getCourseAnalytics(courseId: number, userId: number) {
    // Check if user owns the course or is admin
    const ownershipQuery = `
      SELECT c.*, u.role 
      FROM courses c, users u 
      WHERE c.id = $1 AND u.id = $2 
      AND (c.creator_id = $2 OR u.role = 'admin')
    `;
    
    const ownershipResult = await pool.query(ownershipQuery, [courseId, userId]);
    
    if (ownershipResult.rows.length === 0) {
      throw new Error('You do not have permission to view analytics for this course');
    }

    const analyticsQuery = `
      SELECT 
        COUNT(DISTINCT ce.user_id) as total_enrollments,
        COUNT(DISTINCT CASE WHEN ce.completed_at IS NOT NULL THEN ce.user_id END) as completions,
        COALESCE(AVG(ce.progress_percentage), 0) as average_progress,
        COUNT(DISTINCT l.id) as total_lessons,
        COALESCE(AVG(
          CASE 
            WHEN up.status = 'completed' THEN up.score 
            ELSE NULL 
          END
        ), 0) as average_lesson_score
      FROM courses c
      LEFT JOIN course_enrollments ce ON c.id = ce.course_id
      LEFT JOIN lessons l ON c.id = l.course_id
      LEFT JOIN user_progress up ON l.id = up.lesson_id
      WHERE c.id = $1
      GROUP BY c.id
    `;

    try {
      const result = await pool.query(analyticsQuery, [courseId]);
      
      return result.rows[0] || {
        total_enrollments: 0,
        completions: 0,
        average_progress: 0,
        total_lessons: 0,
        average_lesson_score: 0
      };
    } catch (error) {
      throw new Error(`Failed to get course analytics: ${(error as Error).message}`);
    }
  }

  /**
   * Search courses by title or description
   */
  static async searchCourses(query: string, userId?: number): Promise<Course[]> {
    const searchQuery = `
      SELECT 
        c.*,
        u.first_name || ' ' || u.last_name as instructor_name,
        COUNT(l.id) as lesson_count
        ${userId ? ', ce.enrolled_at, ce.progress_percentage' : ''}
      FROM courses c
      LEFT JOIN users u ON c.creator_id = u.id
      LEFT JOIN lessons l ON c.id = l.course_id AND l.is_published = true
      ${userId ? 'LEFT JOIN course_enrollments ce ON c.id = ce.course_id AND ce.user_id = $2' : ''}
      WHERE c.published = true 
      AND (
        c.title ILIKE $1 
        OR c.description ILIKE $1
        OR EXISTS (
          SELECT 1 FROM unnest(c.prerequisites) as prereq 
          WHERE prereq ILIKE $1
        )
      )
      GROUP BY c.id, u.first_name, u.last_name ${userId ? ', ce.enrolled_at, ce.progress_percentage' : ''}
      ORDER BY c.created_at DESC
      LIMIT 20
    `;

    try {
      const searchTerm = `%${query}%`;
      const values = userId ? [searchTerm, userId] : [searchTerm];
      const result = await pool.query(searchQuery, values);
      
      return result.rows.map(row => ({
        ...row,
        lesson_count: parseInt(row.lesson_count),
        instructorName: row.instructor_name
      }));
    } catch (error) {
      throw new Error(`Failed to search courses: ${(error as Error).message}`);
    }
  }
}