import pool from '../config/database';
import logger from '../config/logger';

interface ActivityFilters {
  page: number;
  limit: number;
  activityType?: string;
}

export class AnalyticsService {
  async getDashboardStats() {
    try {
      // Get basic platform statistics
      const statsQuery = `
        SELECT 
          (SELECT COUNT(*) FROM users) as total_users,
          (SELECT COUNT(*) FROM users WHERE role = 'student') as total_students,
          (SELECT COUNT(*) FROM users WHERE role = 'instructor') as total_instructors,
          (SELECT COUNT(*) FROM users WHERE role = 'admin') as total_admins,
          (SELECT COUNT(*) FROM courses) as total_courses,
          (SELECT COUNT(*) FROM courses WHERE published = true) as published_courses,
          (SELECT COUNT(*) FROM lessons) as total_lessons,
          (SELECT COUNT(*) FROM course_enrollments) as total_enrollments,
          (SELECT COUNT(*) FROM user_progress WHERE status = 'completed') as completed_lessons,
          (SELECT COUNT(DISTINCT user_id) FROM user_progress WHERE status = 'completed') as active_learners,
          (SELECT COUNT(*) FROM course_enrollments WHERE enrolled_at > NOW() - INTERVAL '7 days') as recent_enrollments,
          (SELECT COUNT(*) FROM user_progress WHERE completed_at > NOW() - INTERVAL '7 days') as recent_completions,
          (SELECT COUNT(*) FROM users WHERE last_login > NOW() - INTERVAL '7 days') as active_users_week,
          (SELECT COUNT(*) FROM users WHERE created_at > NOW() - INTERVAL '30 days') as new_users_month
      `;

      const statsResult = await pool.query(statsQuery);
      const stats = statsResult.rows[0];

      // Get course performance metrics
      const coursePerformanceQuery = `
        SELECT 
          c.id,
          c.title,
          c.slug,
          COUNT(DISTINCT ce.user_id) as enrollments,
          COUNT(DISTINCT CASE WHEN up.status = 'completed' THEN up.user_id END) as completions,
          ROUND(
            (COUNT(DISTINCT CASE WHEN up.status = 'completed' THEN up.user_id END)::decimal / 
             NULLIF(COUNT(DISTINCT ce.user_id), 0)) * 100, 2
          ) as completion_rate,
          COALESCE(AVG(up.score), 0) as avg_score
        FROM courses c
        LEFT JOIN course_enrollments ce ON c.id = ce.course_id
        LEFT JOIN lessons l ON c.id = l.course_id
        LEFT JOIN user_progress up ON l.id = up.lesson_id AND up.status = 'completed'
        WHERE c.published = true
        GROUP BY c.id, c.title, c.slug
        ORDER BY enrollments DESC
        LIMIT 10
      `;

      const coursePerformanceResult = await pool.query(coursePerformanceQuery);

      // Get user engagement trends (last 30 days)
      const engagementQuery = `
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as registrations
        FROM users 
        WHERE created_at > NOW() - INTERVAL '30 days'
        GROUP BY DATE(created_at)
        ORDER BY date DESC
        LIMIT 30
      `;

      const engagementResult = await pool.query(engagementQuery);

      // Get lesson completion trends
      const completionTrendsQuery = `
        SELECT 
          DATE(completed_at) as date,
          COUNT(*) as completions
        FROM user_progress 
        WHERE completed_at > NOW() - INTERVAL '30 days' 
          AND status = 'completed'
        GROUP BY DATE(completed_at)
        ORDER BY date DESC
        LIMIT 30
      `;

      const completionTrendsResult = await pool.query(completionTrendsQuery);

      return {
        overview: {
          totalUsers: parseInt(stats.total_users),
          totalStudents: parseInt(stats.total_students),
          totalInstructors: parseInt(stats.total_instructors),
          totalAdmins: parseInt(stats.total_admins),
          totalCourses: parseInt(stats.total_courses),
          publishedCourses: parseInt(stats.published_courses),
          totalLessons: parseInt(stats.total_lessons),
          totalEnrollments: parseInt(stats.total_enrollments),
          completedLessons: parseInt(stats.completed_lessons),
          activeLearners: parseInt(stats.active_learners),
          recentEnrollments: parseInt(stats.recent_enrollments),
          recentCompletions: parseInt(stats.recent_completions),
          activeUsersWeek: parseInt(stats.active_users_week),
          newUsersMonth: parseInt(stats.new_users_month)
        },
        coursePerformance: coursePerformanceResult.rows.map(row => ({
          id: row.id,
          title: row.title,
          slug: row.slug,
          enrollments: parseInt(row.enrollments),
          completions: parseInt(row.completions),
          completionRate: parseFloat(row.completion_rate) || 0,
          avgScore: parseFloat(row.avg_score) || 0
        })),
        trends: {
          registrations: engagementResult.rows.map(row => ({
            date: row.date,
            count: parseInt(row.registrations)
          })),
          completions: completionTrendsResult.rows.map(row => ({
            date: row.date,
            count: parseInt(row.completions)
          }))
        }
      };
    } catch (error) {
      const err = error as Error;
      logger.error('AnalyticsService: Failed to get dashboard stats', { error: err.message });
      throw new Error('Failed to retrieve dashboard statistics');
    }
  }

  async getUserAnalytics(period: string) {
    try {
      let intervalClause: string;
      switch (period) {
        case '7d':
          intervalClause = '7 days';
          break;
        case '30d':
          intervalClause = '30 days';
          break;
        case '90d':
          intervalClause = '90 days';
          break;
        case '1y':
          intervalClause = '1 year';
          break;
        default:
          intervalClause = '30 days';
      }

      // User registration trends
      const registrationQuery = `
        SELECT 
          DATE_TRUNC('day', created_at) as date,
          COUNT(*) as registrations,
          COUNT(CASE WHEN role = 'student' THEN 1 END) as students,
          COUNT(CASE WHEN role = 'instructor' THEN 1 END) as instructors
        FROM users 
        WHERE created_at > NOW() - INTERVAL '${intervalClause}'
        GROUP BY DATE_TRUNC('day', created_at)
        ORDER BY date ASC
      `;

      const registrationResult = await pool.query(registrationQuery);

      // User activity metrics
      const activityQuery = `
        SELECT 
          COUNT(DISTINCT CASE WHEN last_login > NOW() - INTERVAL '1 day' THEN id END) as daily_active,
          COUNT(DISTINCT CASE WHEN last_login > NOW() - INTERVAL '7 days' THEN id END) as weekly_active,
          COUNT(DISTINCT CASE WHEN last_login > NOW() - INTERVAL '30 days' THEN id END) as monthly_active,
          COUNT(CASE WHEN last_login IS NULL THEN 1 END) as never_logged_in
        FROM users
      `;

      const activityResult = await pool.query(activityQuery);

      // Top performing users
      const topUsersQuery = `
        SELECT 
          u.id,
          u.first_name || ' ' || u.last_name as name,
          u.email,
          u.role,
          COUNT(DISTINCT up.lesson_id) as completed_lessons,
          COALESCE(AVG(up.score), 0) as avg_score,
          COUNT(DISTINCT ce.course_id) as enrolled_courses
        FROM users u
        LEFT JOIN user_progress up ON u.id = up.user_id AND up.status = 'completed'
        LEFT JOIN course_enrollments ce ON u.id = ce.user_id
        WHERE u.role = 'student'
          AND u.created_at > NOW() - INTERVAL '${intervalClause}'
        GROUP BY u.id, u.first_name, u.last_name, u.email, u.role
        HAVING COUNT(DISTINCT up.lesson_id) > 0
        ORDER BY completed_lessons DESC, avg_score DESC
        LIMIT 20
      `;

      const topUsersResult = await pool.query(topUsersQuery);

      return {
        trends: {
          registrations: registrationResult.rows.map(row => ({
            date: row.date,
            registrations: parseInt(row.registrations),
            students: parseInt(row.students),
            instructors: parseInt(row.instructors)
          }))
        },
        activity: {
          dailyActive: parseInt(activityResult.rows[0].daily_active),
          weeklyActive: parseInt(activityResult.rows[0].weekly_active),
          monthlyActive: parseInt(activityResult.rows[0].monthly_active),
          neverLoggedIn: parseInt(activityResult.rows[0].never_logged_in)
        },
        topUsers: topUsersResult.rows.map(row => ({
          id: row.id,
          name: row.name,
          email: row.email,
          role: row.role,
          completedLessons: parseInt(row.completed_lessons),
          avgScore: parseFloat(row.avg_score),
          enrolledCourses: parseInt(row.enrolled_courses)
        }))
      };
    } catch (error) {
      const err = error as Error;
      logger.error('AnalyticsService: Failed to get user analytics', { period, error: err.message });
      throw new Error('Failed to retrieve user analytics');
    }
  }

  async getCourseAnalytics(period: string) {
    try {
      let intervalClause: string;
      switch (period) {
        case '7d':
          intervalClause = '7 days';
          break;
        case '30d':
          intervalClause = '30 days';
          break;
        case '90d':
          intervalClause = '90 days';
          break;
        case '1y':
          intervalClause = '1 year';
          break;
        default:
          intervalClause = '30 days';
      }

      // Course enrollment trends
      const enrollmentQuery = `
        SELECT 
          DATE(ce.enrolled_at) as date,
          COUNT(*) as enrollments
        FROM course_enrollments ce
        WHERE ce.enrolled_at > NOW() - INTERVAL '${intervalClause}'
        GROUP BY DATE(ce.enrolled_at)
        ORDER BY date ASC
      `;

      const enrollmentResult = await pool.query(enrollmentQuery);

      // Course completion metrics
      const completionQuery = `
        SELECT 
          c.id,
          c.title,
          c.slug,
          COUNT(DISTINCT ce.user_id) as total_enrollments,
          COUNT(DISTINCT CASE WHEN ce.completed_at IS NOT NULL THEN ce.user_id END) as completions,
          ROUND(
            (COUNT(DISTINCT CASE WHEN ce.completed_at IS NOT NULL THEN ce.user_id END)::decimal / 
             NULLIF(COUNT(DISTINCT ce.user_id), 0)) * 100, 2
          ) as completion_rate,
          COUNT(DISTINCT up.user_id) as active_users,
          COALESCE(AVG(up.score), 0) as avg_score,
          COUNT(DISTINCT l.id) as lesson_count
        FROM courses c
        LEFT JOIN course_enrollments ce ON c.id = ce.course_id
        LEFT JOIN lessons l ON c.id = l.course_id
        LEFT JOIN user_progress up ON l.id = up.lesson_id AND up.status = 'completed'
        WHERE c.published = true
          AND ce.enrolled_at > NOW() - INTERVAL '${intervalClause}'
        GROUP BY c.id, c.title, c.slug
        ORDER BY total_enrollments DESC
      `;

      const completionResult = await pool.query(completionQuery);

      // Lesson difficulty analysis
      const difficultyQuery = `
        SELECT 
          l.id,
          l.title,
          c.title as course_title,
          COUNT(up.user_id) as attempts,
          COUNT(CASE WHEN up.status = 'completed' THEN 1 END) as completions,
          ROUND(
            (COUNT(CASE WHEN up.status = 'completed' THEN 1 END)::decimal / 
             NULLIF(COUNT(up.user_id), 0)) * 100, 2
          ) as success_rate,
          COALESCE(AVG(up.attempts), 0) as avg_attempts,
          COALESCE(AVG(up.score), 0) as avg_score
        FROM lessons l
        JOIN courses c ON l.course_id = c.id
        LEFT JOIN user_progress up ON l.id = up.lesson_id
        WHERE c.published = true
        GROUP BY l.id, l.title, c.title
        HAVING COUNT(up.user_id) > 0
        ORDER BY success_rate ASC
        LIMIT 20
      `;

      const difficultyResult = await pool.query(difficultyQuery);

      return {
        trends: {
          enrollments: enrollmentResult.rows.map(row => ({
            date: row.date,
            count: parseInt(row.enrollments)
          }))
        },
        courseMetrics: completionResult.rows.map(row => ({
          id: row.id,
          title: row.title,
          slug: row.slug,
          totalEnrollments: parseInt(row.total_enrollments),
          completions: parseInt(row.completions),
          completionRate: parseFloat(row.completion_rate) || 0,
          activeUsers: parseInt(row.active_users),
          avgScore: parseFloat(row.avg_score),
          lessonCount: parseInt(row.lesson_count)
        })),
        difficultyAnalysis: difficultyResult.rows.map(row => ({
          lessonId: row.id,
          lessonTitle: row.title,
          courseTitle: row.course_title,
          attempts: parseInt(row.attempts),
          completions: parseInt(row.completions),
          successRate: parseFloat(row.success_rate) || 0,
          avgAttempts: parseFloat(row.avg_attempts),
          avgScore: parseFloat(row.avg_score)
        }))
      };
    } catch (error) {
      const err = error as Error;
      logger.error('AnalyticsService: Failed to get course analytics', { period, error: err.message });
      throw new Error('Failed to retrieve course analytics');
    }
  }

  async getRecentActivity(filters: ActivityFilters) {
    try {
      const { page, limit, activityType } = filters;
      const offset = (page - 1) * limit;

      // This is a simplified activity log based on existing data
      // In a production system, you'd have a dedicated activity/audit log table
      let activityQuery = `
        (SELECT 
          'enrollment' as type,
          'User enrolled in course' as description,
          ce.enrolled_at as timestamp,
          u.first_name || ' ' || u.last_name as user_name,
          u.email as user_email,
          c.title as related_item
        FROM course_enrollments ce
        JOIN users u ON ce.user_id = u.id
        JOIN courses c ON ce.course_id = c.id
        WHERE ce.enrolled_at > NOW() - INTERVAL '30 days')
        
        UNION ALL
        
        (SELECT 
          'completion' as type,
          'Lesson completed' as description,
          up.completed_at as timestamp,
          u.first_name || ' ' || u.last_name as user_name,
          u.email as user_email,
          l.title as related_item
        FROM user_progress up
        JOIN users u ON up.user_id = u.id
        JOIN lessons l ON up.lesson_id = l.id
        WHERE up.completed_at > NOW() - INTERVAL '30 days'
          AND up.status = 'completed')
        
        UNION ALL
        
        (SELECT 
          'registration' as type,
          'New user registered' as description,
          u.created_at as timestamp,
          u.first_name || ' ' || u.last_name as user_name,
          u.email as user_email,
          u.role as related_item
        FROM users u
        WHERE u.created_at > NOW() - INTERVAL '30 days')
      `;

      if (activityType) {
        activityQuery = `
          SELECT * FROM (${activityQuery}) activities 
          WHERE type = $1
          ORDER BY timestamp DESC
          LIMIT $2 OFFSET $3
        `;
        const result = await pool.query(activityQuery, [activityType, limit, offset]);
        
        return {
          activities: result.rows.map(row => ({
            type: row.type,
            description: row.description,
            timestamp: row.timestamp,
            user: {
              name: row.user_name,
              email: row.user_email
            },
            relatedItem: row.related_item
          })),
          pagination: {
            page,
            limit
          }
        };
      } else {
        activityQuery = `
          SELECT * FROM (${activityQuery}) activities 
          ORDER BY timestamp DESC
          LIMIT $1 OFFSET $2
        `;
        const result = await pool.query(activityQuery, [limit, offset]);
        
        return {
          activities: result.rows.map(row => ({
            type: row.type,
            description: row.description,
            timestamp: row.timestamp,
            user: {
              name: row.user_name,
              email: row.user_email
            },
            relatedItem: row.related_item
          })),
          pagination: {
            page,
            limit
          }
        };
      }
    } catch (error) {
      const err = error as Error;
      logger.error('AnalyticsService: Failed to get recent activity', { filters, error: err.message });
      throw new Error('Failed to retrieve recent activity');
    }
  }
}

export const analyticsService = new AnalyticsService();