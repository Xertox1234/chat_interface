import express, { Request, Response } from 'express';
import { CourseService } from '../services/courseService';
import { AuthMiddleware } from '../middleware/auth';
import { ApiResponse, CreateCourseRequest } from '../types/database';
import logger from '../config/logger';

const router = express.Router();

/**
 * Input validation for course creation
 */
const validateCourseCreation = (req: Request, res: Response, next: express.NextFunction) => {
  const { title, slug, difficulty_level } = req.body;

  if (!title || typeof title !== 'string' || title.trim().length === 0) {
    return res.status(400).json({
      success: false,
      error: 'Valid title is required'
    });
  }

  if (!slug || typeof slug !== 'string' || !/^[a-z0-9-]+$/.test(slug)) {
    return res.status(400).json({
      success: false,
      error: 'Valid slug is required (lowercase, numbers, and hyphens only)'
    });
  }

  if (difficulty_level && (typeof difficulty_level !== 'number' || difficulty_level < 1 || difficulty_level > 5)) {
    return res.status(400).json({
      success: false,
      error: 'Difficulty level must be between 1 and 5'
    });
  }

  next();
};

/**
 * GET /api/courses
 * Get all published courses
 */
router.get('/', AuthMiddleware.optionalAuth, async (req: Request, res: Response) => {
  const userId = req.user?.userId;

  try {
    const courses = await CourseService.getPublishedCourses(userId);

    const response: ApiResponse = {
      success: true,
      data: {
        courses: courses.map(course => ({
          id: course.id,
          uuid: course.uuid,
          title: course.title,
          description: course.description,
          slug: course.slug,
          difficultyLevel: course.difficulty_level,
          estimatedHours: course.estimated_hours,
          coverImageUrl: course.cover_image_url,
          prerequisites: course.prerequisites,
          instructorName: (course as any).instructor_name,
          lessonCount: (course as any).lesson_count,
          createdAt: course.created_at,
          isEnrolled: !!course.enrollmentInfo,
          enrollmentInfo: course.enrollmentInfo ? {
            enrolledAt: course.enrollmentInfo.enrolled_at,
            progressPercentage: course.enrollmentInfo.progress_percentage,
            completedAt: course.enrollmentInfo.completed_at
          } : undefined
        }))
      }
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Get courses error:', { error: err.message, userId, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to retrieve courses'
    };

    res.status(500).json(response);
  }
});

/**
 * GET /api/courses/search
 * Search courses by title or description
 */
router.get('/search', AuthMiddleware.optionalAuth, async (req: Request, res: Response) => {
  const query = req.query.q as string;
  const userId = req.user?.userId;

  try {
    if (!query || query.trim().length < 2) {
      return res.status(400).json({
        success: false,
        error: 'Search query must be at least 2 characters long'
      });
    }

    const courses = await CourseService.searchCourses(query.trim(), userId);

    const response: ApiResponse = {
      success: true,
      data: {
        courses: courses.map(course => ({
          id: course.id,
          uuid: course.uuid,
          title: course.title,
          description: course.description,
          slug: course.slug,
          difficultyLevel: course.difficulty_level,
          instructorName: (course as any).instructorName,
          lessonCount: (course as any).lesson_count
        })),
        query: query.trim()
      }
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Search courses error:', { error: err.message, query, userId, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to search courses'
    };

    res.status(500).json(response);
  }
});

/**
 * GET /api/courses/enrolled
 * Get user's enrolled courses
 */
router.get('/enrolled', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  const userId = req.user!.userId;

  try {
    const enrollments = await CourseService.getUserEnrollments(userId);

    const response: ApiResponse = {
      success: true,
      data: {
        enrollments: enrollments.map(course => ({
          id: course.id,
          uuid: course.uuid,
          title: course.title,
          description: course.description,
          slug: course.slug,
          difficultyLevel: course.difficulty_level,
          coverImageUrl: course.cover_image_url,
          instructorName: (course as any).instructorName,
          lessonCount: (course as any).lessonCount,
          enrollmentInfo: {
            enrolledAt: course.enrollmentInfo.enrolled_at,
            progressPercentage: course.enrollmentInfo.progress_percentage,
            completedAt: course.enrollmentInfo.completed_at
          }
        }))
      }
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Get enrolled courses error:', { error: err.message, userId, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to retrieve enrolled courses'
    };

    res.status(500).json(response);
  }
});

/**
 * GET /api/courses/:identifier
 * Get a specific course by ID or slug
 */
router.get('/:identifier', AuthMiddleware.optionalAuth, async (req: Request, res: Response) => {
  const identifier = req.params.identifier;
  const userId = req.user?.userId;

  try {
    const course = await CourseService.getCourse(identifier, userId);

    if (!course) {
      return res.status(404).json({
        success: false,
        error: 'Course not found'
      });
    }

    const response: ApiResponse = {
      success: true,
      data: {
        course: {
          id: course.id,
          uuid: course.uuid,
          title: course.title,
          description: course.description,
          slug: course.slug,
          difficultyLevel: course.difficulty_level,
          estimatedHours: course.estimated_hours,
          coverImageUrl: course.cover_image_url,
          prerequisites: course.prerequisites,
          instructorName: (course as any).instructorName,
          lessonCount: (course as any).lessonCount,
          createdAt: course.created_at,
          isEnrolled: !!course.enrollmentInfo,
          enrollmentInfo: course.enrollmentInfo ? {
            enrolledAt: course.enrollmentInfo.enrolled_at,
            progressPercentage: course.enrollmentInfo.progress_percentage,
            completedAt: course.enrollmentInfo.completed_at
          } : undefined
        }
      }
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Get course error:', { error: err.message, identifier, userId, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to retrieve course'
    };

    res.status(500).json(response);
  }
});

/**
 * POST /api/courses
 * Create a new course (Instructor/Admin only)
 */
router.post('/', 
  AuthMiddleware.authenticate,
  AuthMiddleware.requireInstructor,
  validateCourseCreation,
  async (req: Request, res: Response) => {
    const courseData: CreateCourseRequest = {
      title: req.body.title.trim(),
      description: req.body.description?.trim(),
      slug: req.body.slug.trim(),
      difficulty_level: req.body.difficulty_level || 1,
      estimated_hours: req.body.estimated_hours,
      cover_image_url: req.body.cover_image_url,
      prerequisites: req.body.prerequisites || []
    };

    try {
      const course = await CourseService.createCourse(courseData, req.user!.userId);

      const response: ApiResponse = {
        success: true,
        data: {
          course: {
            id: course.id,
            uuid: course.uuid,
            title: course.title,
            description: course.description,
            slug: course.slug,
            difficultyLevel: course.difficulty_level,
            estimatedHours: course.estimated_hours,
            createdAt: course.created_at
          }
        },
        message: 'Course created successfully'
      };

      res.status(201).json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Create course error:', { error: err.message, courseData, userId: req.user?.userId, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: err.message
      };

      res.status(400).json(response);
    }
  }
);

/**
 * POST /api/courses/:courseId/enroll
 * Enroll in a course
 */
router.post('/:courseId/enroll', 
  AuthMiddleware.authenticate,
  async (req: Request, res: Response) => {
    const courseId = parseInt(req.params.courseId);
    const userId = req.user!.userId;

    try {
      if (isNaN(courseId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid course ID'
        });
      }

      const enrollment = await CourseService.enrollUser(userId, courseId);

      const response: ApiResponse = {
        success: true,
        data: {
          enrollment: {
            courseId: enrollment.course_id,
            enrolledAt: enrollment.enrolled_at,
            progressPercentage: enrollment.progress_percentage
          }
        },
        message: 'Successfully enrolled in course'
      };

      res.status(201).json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Course enrollment error:', { error: err.message, courseId, userId, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: err.message
      };

      res.status(400).json(response);
    }
  }
);

/**
 * PUT /api/courses/:courseId/publish
 * Publish/unpublish a course (Owner/Admin only)
 */
router.put('/:courseId/publish',
  AuthMiddleware.authenticate,
  async (req: Request, res: Response) => {
    const courseId = parseInt(req.params.courseId);
    const { published } = req.body;
    const userId = req.user!.userId;

    try {
      if (isNaN(courseId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid course ID'
        });
      }

      if (typeof published !== 'boolean') {
        return res.status(400).json({
          success: false,
          error: 'Published status must be a boolean'
        });
      }

      const course = await CourseService.updateCourseStatus(courseId, published, userId);

      const response: ApiResponse = {
        success: true,
        data: {
          course: {
            id: course.id,
            title: course.title,
            published: course.published,
            updatedAt: course.updated_at
          }
        },
        message: `Course ${published ? 'published' : 'unpublished'} successfully`
      };

      res.json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Update course status error:', { error: err.message, courseId, published, userId, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: err.message
      };

      res.status(403).json(response);
    }
  }
);

/**
 * GET /api/courses/:courseId/analytics
 * Get course analytics (Owner/Admin only)
 */
router.get('/:courseId/analytics',
  AuthMiddleware.authenticate,
  async (req: Request, res: Response) => {
    const courseId = parseInt(req.params.courseId);
    const userId = req.user!.userId;

    try {
      if (isNaN(courseId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid course ID'
        });
      }

      const analytics = await CourseService.getCourseAnalytics(courseId, userId);

      const response: ApiResponse = {
        success: true,
        data: {
          analytics: {
            totalEnrollments: parseInt(analytics.total_enrollments),
            completions: parseInt(analytics.completions),
            completionRate: analytics.total_enrollments > 0 
              ? ((analytics.completions / analytics.total_enrollments) * 100).toFixed(1)
              : '0.0',
            averageProgress: parseFloat(analytics.average_progress).toFixed(1),
            totalLessons: parseInt(analytics.total_lessons),
            averageLessonScore: parseFloat(analytics.average_lesson_score).toFixed(1)
          }
        }
      };

      res.json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Get course analytics error:', { error: err.message, courseId, userId, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: err.message
      };

      res.status(403).json(response);
    }
  }
);

export default router;