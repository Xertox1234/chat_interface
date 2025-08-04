import express, { Request, Response } from 'express';
import { LessonService } from '../services/lessonService';
import { AuthMiddleware } from '../middleware/auth';
import { ApiResponse, PaginatedResponse } from '../types/database';
import { pool } from '../config/database';
import logger from '../config/logger';

const router = express.Router();

/**
 * Input validation middleware for lesson creation
 */
const validateLessonCreation = (req: Request, res: Response, next: express.NextFunction) => {
  const { course_id, title, slug, content, order_index } = req.body;

  if (!course_id || typeof course_id !== 'number') {
    return res.status(400).json({
      success: false,
      error: 'Valid course_id is required'
    });
  }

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

  if (!content || typeof content !== 'object') {
    return res.status(400).json({
      success: false,
      error: 'Valid lesson content is required'
    });
  }

  if (order_index === undefined || typeof order_index !== 'number' || order_index < 1) {
    return res.status(400).json({
      success: false,
      error: 'Valid order_index is required (positive integer)'
    });
  }

  next();
};

/**
 * GET /api/lessons/course/:courseId
 * Get all lessons for a specific course
 */
router.get('/course/:courseId', AuthMiddleware.optionalAuth, async (req: Request, res: Response) => {
  const courseId = parseInt(req.params.courseId);
  const userId = req.user?.userId;

  try {
    if (isNaN(courseId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid course ID'
      });
    }

    const lessons = await LessonService.getLessonsByCourse(courseId, userId);

    const response: ApiResponse = {
      success: true,
      data: {
        lessons: lessons.map(lesson => ({
          id: lesson.id,
          uuid: lesson.uuid,
          title: lesson.title,
          slug: lesson.slug,
          orderIndex: lesson.order_index,
          durationMinutes: lesson.duration_minutes,
          courseTitle: (lesson as any).course_title,
          userProgress: lesson.userProgress ? {
            status: lesson.userProgress.status,
            score: lesson.userProgress.score,
            attempts: lesson.userProgress.attempts,
            completedAt: lesson.userProgress.completed_at
          } : undefined
        }))
      }
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Get lessons error:', { error: err.message, courseId, userId, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to retrieve lessons'
    };

    res.status(500).json(response);
  }
});

/**
 * GET /api/lessons/:lessonId
 * Get a specific lesson with full content
 */
router.get('/:lessonId', AuthMiddleware.optionalAuth, async (req: Request, res: Response) => {
  const lessonId = parseInt(req.params.lessonId);
  const userId = req.user?.userId;

  try {
    if (isNaN(lessonId)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid lesson ID'
      });
    }

    const lesson = await LessonService.getLessonById(lessonId, userId);

    if (!lesson) {
      return res.status(404).json({
        success: false,
        error: 'Lesson not found'
      });
    }

    const response: ApiResponse = {
      success: true,
      data: {
        lesson: {
          id: lesson.id,
          uuid: lesson.uuid,
          title: lesson.title,
          slug: lesson.slug,
          content: lesson.content,
          codeTemplate: lesson.code_template,
          expectedOutput: lesson.expected_output,
          validationRules: lesson.validation_rules,
          orderIndex: lesson.order_index,
          durationMinutes: lesson.duration_minutes,
          courseInfo: lesson.courseInfo,
          userProgress: lesson.userProgress
        }
      }
    };

    res.json(response);
  } catch (error) {
    const err = error as Error;
    logger.error('Get lesson error:', { error: err.message, lessonId, userId, stack: err.stack });

    const response: ApiResponse = {
      success: false,
      error: 'Failed to retrieve lesson'
    };

    res.status(500).json(response);
  }
});

/**
 * POST /api/lessons
 * Create a new lesson (Admin/Instructor only)
 */
router.post('/', 
  AuthMiddleware.authenticate, 
  AuthMiddleware.requireInstructor,
  validateLessonCreation,
  async (req: Request, res: Response) => {
    try {
      const lessonData = {
        course_id: req.body.course_id,
        title: req.body.title.trim(),
        slug: req.body.slug.trim(),
        content: req.body.content,
        code_template: req.body.code_template,
        expected_output: req.body.expected_output,
        validation_rules: req.body.validation_rules,
        order_index: req.body.order_index,
        duration_minutes: req.body.duration_minutes
      };

      const lesson = await LessonService.createLesson(lessonData);

      const response: ApiResponse = {
        success: true,
        data: {
          lesson: {
            id: lesson.id,
            uuid: lesson.uuid,
            title: lesson.title,
            slug: lesson.slug,
            courseId: lesson.course_id,
            orderIndex: lesson.order_index,
            durationMinutes: lesson.duration_minutes,
            createdAt: lesson.created_at
          }
        },
        message: 'Lesson created successfully'
      };

      res.status(201).json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Create lesson error:', { error: err.message, lessonData: req.body, userId: req.user?.userId, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: err.message
      };

      res.status(400).json(response);
    }
  }
);

/**
 * PUT /api/lessons/:lessonId/progress
 * Update user's progress on a lesson
 */
router.put('/:lessonId/progress', 
  AuthMiddleware.authenticate,
  async (req: Request, res: Response) => {
    const lessonId = parseInt(req.params.lessonId);
    const userId = req.user!.userId;
    const progressData = {
      lesson_id: lessonId,
      status: req.body.status,
      score: req.body.score,
      time_spent_minutes: req.body.timeSpent,
      code_submission: req.body.codeSubmission
    };

    try {
      if (isNaN(lessonId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid lesson ID'
        });
      }

      const progress = await LessonService.updateUserProgress(userId, progressData);

      const response: ApiResponse = {
        success: true,
        data: {
          progress: {
            status: progress.status,
            score: progress.score,
            attempts: progress.attempts,
            timeSpentMinutes: progress.time_spent_minutes,
            completedAt: progress.completed_at,
            updatedAt: progress.updated_at
          }
        },
        message: 'Progress updated successfully'
      };

      res.json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Update progress error:', { error: err.message, lessonId, userId, progressData, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: 'Failed to update progress'
      };

      res.status(500).json(response);
    }
  }
);

/**
 * POST /api/lessons/:lessonId/validate
 * Validate user's code submission
 */
router.post('/:lessonId/validate',
  AuthMiddleware.optionalAuth,
  async (req: Request, res: Response) => {
    const lessonId = parseInt(req.params.lessonId);
    const userId = req.user?.userId || 5; // Default to demo user
    const { code } = req.body;

    try {
      if (isNaN(lessonId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid lesson ID'
        });
      }

      if (!code || typeof code !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Code is required'
        });
      }

      const validation = await LessonService.validateCode(lessonId, code);

      const response: ApiResponse = {
        success: true,
        data: {
          validation: {
            isValid: validation.isValid,
            feedback: validation.feedback,
            score: validation.score
          }
        }
      };

      res.json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Code validation error:', { error: err.message, lessonId, codeLength: code?.length, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: 'Failed to validate code'
      };

      res.status(500).json(response);
    }
  }
);

/**
 * GET /api/lessons/user/progress
 * Get user's overall lesson progress statistics
 */
router.get('/user/progress',
  AuthMiddleware.authenticate,
  async (req: Request, res: Response) => {
    const userId = req.user!.userId;

    try {
      const stats = await LessonService.getUserProgressStats(userId);

      const response: ApiResponse = {
        success: true,
        data: {
          stats: {
            lessonsStarted: parseInt(stats.lessons_started),
            lessonsCompleted: parseInt(stats.lessons_completed),
            lessonsInProgress: parseInt(stats.lessons_in_progress),
            averageScore: parseFloat(stats.average_score).toFixed(1),
            totalTimeSpent: parseInt(stats.total_time_spent)
          }
        }
      };

      res.json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Get progress stats error:', { error: err.message, userId, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: 'Failed to retrieve progress statistics'
      };

      res.status(500).json(response);
    }
  }
);

/**
 * GET /api/lessons/:lessonId/next
 * Get the next lesson in the course sequence
 */
router.get('/:lessonId/next',
  AuthMiddleware.optionalAuth,
  async (req: Request, res: Response) => {
    const lessonId = parseInt(req.params.lessonId);

    try {
      if (isNaN(lessonId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid lesson ID'
        });
      }

      // Get current lesson's course and order
      const currentLesson = await LessonService.getLessonById(lessonId);
      
      if (!currentLesson) {
        return res.status(404).json({
          success: false,
          error: 'Current lesson not found'
        });
      }

      // Find next lesson in sequence
      const query = `
        SELECT id, uuid, title, slug, order_index
        FROM lessons 
        WHERE course_id = $1 
        AND order_index > $2 
        AND is_published = true
        ORDER BY order_index ASC 
        LIMIT 1
      `;

      const result = await pool.query(query, [currentLesson.course_id, currentLesson.order_index]);

      const response: ApiResponse = {
        success: true,
        data: {
          nextLesson: result.rows.length > 0 ? {
            id: result.rows[0].id,
            uuid: result.rows[0].uuid,
            title: result.rows[0].title,
            slug: result.rows[0].slug,
            orderIndex: result.rows[0].order_index
          } : null
        }
      };

      res.json(response);
    } catch (error) {
      const err = error as Error;
      logger.error('Get next lesson error:', { error: err.message, lessonId, stack: err.stack });

      const response: ApiResponse = {
        success: false,
        error: 'Failed to get next lesson'
      };

      res.status(500).json(response);
    }
  }
);

/**
 * Start a step-based lesson session
 */
router.post('/:id/start', AuthMiddleware.optionalAuth, async (req, res) => {
  const lessonId = parseInt(req.params.id);
  const userId = req.user?.userId || 5; // Default to demo user for demo

  try {
    logger.info('Starting lesson session', {
      requestId: req.requestId,
      lessonId,
      userId
    });

    // Get lesson details
    const lessonResult = await pool.query(`
      SELECT l.*, c.title as course_title 
      FROM lessons l 
      JOIN courses c ON l.course_id = c.id 
      WHERE l.id = $1 AND l.is_published = true
    `, [lessonId]);

    if (lessonResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Lesson not found or not published'
      });
    }

    const lesson = lessonResult.rows[0];

    // Get lesson steps
    const stepsResult = await pool.query(`
      SELECT * FROM lesson_steps 
      WHERE lesson_id = $1 AND is_active = true 
      ORDER BY order_index ASC
    `, [lessonId]);

    const steps = stepsResult.rows;

    // Create or update lesson session
    // First check if session exists
    const existingSession = await pool.query(`
      SELECT uuid FROM user_lesson_sessions 
      WHERE user_id = $1 AND lesson_id = $2
    `, [userId, lessonId]);

    let sessionId;
    if (existingSession.rows.length > 0) {
      // Update existing session
      await pool.query(`
        UPDATE user_lesson_sessions 
        SET current_step = 1, 
            session_data = '{}', 
            started_at = NOW(), 
            completed_at = NULL, 
            is_active = true
        WHERE user_id = $1 AND lesson_id = $2
      `, [userId, lessonId]);
      sessionId = existingSession.rows[0].uuid;
    } else {
      // Create new session
      const sessionResult = await pool.query(`
        INSERT INTO user_lesson_sessions (user_id, lesson_id, current_step, session_data)
        VALUES ($1, $2, 1, '{}')
        RETURNING uuid as session_id
      `, [userId, lessonId]);
      sessionId = sessionResult.rows[0].session_id;
    }

    // Update user progress
    await pool.query(`
      INSERT INTO user_progress (user_id, lesson_id, status, current_step, session_id)
      VALUES ($1, $2, 'in_progress', 1, $3)
      ON CONFLICT (user_id, lesson_id)
      DO UPDATE SET 
        status = 'in_progress',
        current_step = 1,
        session_id = $3,
        updated_at = NOW()
    `, [userId, lessonId, sessionId]);

    logger.info('Lesson session started successfully', {
      requestId: req.requestId,
      lessonId,
      userId,
      sessionId,
      stepsCount: steps.length
    });

    res.json({
      success: true,
      data: {
        lesson: {
          id: lesson.id,
          title: lesson.title,
          courseTitle: lesson.course_title,
          lessonType: lesson.lesson_type
        },
        steps: steps.map(step => ({
          id: step.id,
          stepNumber: step.step_number,
          stepType: step.step_type,
          title: step.title,
          templateContent: step.template_content,
          codeTemplate: step.code_template,
          expectedOutput: step.expected_output,
          hints: step.hints || [],
          audioContentHash: step.audio_content_hash
        })),
        sessionId
      }
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Start lesson session error:', {
      requestId: req.requestId,
      error: err.message,
      lessonId,
      userId,
      stack: err.stack
    });

    res.status(500).json({
      success: false,
      error: 'Failed to start lesson session'
    });
  }
});

/**
 * Advance to next step
 */
router.post('/:id/next-step', AuthMiddleware.optionalAuth, async (req, res) => {
  const lessonId = parseInt(req.params.id);
  const userId = req.user?.userId || 5; // Default to demo user for demo
  const { sessionId, currentStep, userCode } = req.body;

  try {
    logger.info('Advancing to next step', {
      requestId: req.requestId,
      lessonId,
      userId,
      currentStep,
      sessionId
    });

    // Verify session belongs to user
    const sessionResult = await pool.query(`
      SELECT * FROM user_lesson_sessions 
      WHERE uuid = $1 AND user_id = $2 AND lesson_id = $3 AND is_active = true
    `, [sessionId, userId, lessonId]);

    if (sessionResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Invalid session'
      });
    }

    // Update session progress
    const nextStep = currentStep + 1;
    await pool.query(`
      UPDATE user_lesson_sessions 
      SET current_step = $1, 
          steps_completed = array_append(steps_completed, $2),
          session_data = jsonb_set(
            session_data, 
            '{lastCode}', 
            $3::jsonb
          )
      WHERE uuid = $4
    `, [nextStep, currentStep, JSON.stringify(userCode), sessionId]);

    // Update user progress
    await pool.query(`
      UPDATE user_progress 
      SET current_step = $1, 
          step_data = jsonb_set(
            COALESCE(step_data, '{}'), 
            '{completedSteps}', 
            jsonb_build_array($2)
          )
      WHERE user_id = $3 AND lesson_id = $4
    `, [nextStep, currentStep, userId, lessonId]);

    logger.info('Step advanced successfully', {
      requestId: req.requestId,
      lessonId,
      userId,
      newStep: nextStep
    });

    res.json({
      success: true,
      data: {
        newStep: nextStep,
        message: 'Advanced to next step successfully'
      }
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Next step error:', {
      requestId: req.requestId,
      error: err.message,
      lessonId,
      userId,
      stack: err.stack
    });

    res.status(500).json({
      success: false,
      error: 'Failed to advance step'
    });
  }
});

/**
 * Validate step solution
 */
router.post('/:id/validate', AuthMiddleware.optionalAuth, async (req, res) => {
  const lessonId = parseInt(req.params.id);
  const userId = req.user?.userId || 5; // Default to demo user for demo
  const { sessionId, stepNumber, userInput, userCode } = req.body;

  try {
    logger.info('Validating step solution', {
      requestId: req.requestId,
      lessonId,
      userId,
      stepNumber,
      inputLength: userInput?.length || 0
    });

    // Get step validation rules
    const stepResult = await pool.query(`
      SELECT * FROM lesson_steps 
      WHERE lesson_id = $1 AND step_number = $2 AND is_active = true
    `, [lessonId, stepNumber]);

    if (stepResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Step not found'
      });
    }

    const step = stepResult.rows[0];
    const validationRules = step.validation_rules || {};

    // Enhanced validation using CodeValidationService
    const codeValidationService = (await import('../services/codeValidationService')).default;
    
    // Convert legacy validation rules to new format
    const validationRulesArray = [];
    
    if (validationRules.exactMatch) {
      validationRulesArray.push({
        type: 'exact_match' as const,
        value: validationRules.exactMatch,
        required: true,
        weight: 3
      });
    }
    
    if (validationRules.contains) {
      validationRulesArray.push({
        type: 'contains' as const,
        value: validationRules.contains,
        required: true,
        weight: 2
      });
    }
    
    if (validationRules.correctAnswer) {
      validationRulesArray.push({
        type: 'exact_match' as const,
        value: validationRules.correctAnswer,
        required: true,
        weight: 3
      });
    }
    
    // If no specific rules, use basic validation
    if (validationRulesArray.length === 0) {
      if (step.step_type === 'code') {
        validationRulesArray.push({
          type: 'contains' as const,
          value: ['function', 'var', 'let', 'const', 'console', '='],
          required: false,
          weight: 1
        });
      }
    }

    const validationRequest = {
      userCode: step.step_type === 'code' ? userCode : userInput,
      expectedOutput: step.expected_output,
      validationRules: validationRulesArray,
      stepType: step.step_type,
      codeTemplate: step.code_template
    };

    const validationResult = await codeValidationService.validateCode(validationRequest);
    const isCorrect = validationResult.isValid;
    const feedback = validationResult.feedback;

    // Record validation attempt
    await pool.query(`
      UPDATE user_lesson_sessions 
      SET ai_interactions_count = ai_interactions_count + 1,
          session_data = jsonb_set(
            session_data, 
            '{validationAttempts}', 
            COALESCE((session_data->>'validationAttempts')::int, 0) + 1
          )
      WHERE uuid = $1
    `, [sessionId]);

    // Generate AI response based on validation
    const agentResponse = {
      instruction: feedback,
      encouragement: isCorrect 
        ? 'Excellent work! You\'re making great progress.' 
        : 'Keep going! Learning takes practice.',
      nextAction: isCorrect ? 'advance' : 'retry'
    };

    logger.info('Step validation completed', {
      requestId: req.requestId,
      lessonId,
      userId,
      stepNumber,
      isCorrect
    });

    res.json({
      success: true,
      data: {
        isCorrect,
        feedback,
        score: validationResult.score,
        hints: validationResult.hints,
        errors: validationResult.errors,
        agentResponse
      }
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Step validation error:', {
      requestId: req.requestId,
      error: err.message,
      lessonId,
      userId,
      stepNumber,
      stack: err.stack
    });

    res.status(500).json({
      success: false,
      error: 'Validation failed'
    });
  }
});

/**
 * Get hint for current step
 */
router.post('/:id/hint', AuthMiddleware.optionalAuth, async (req, res) => {
  const lessonId = parseInt(req.params.id);
  const userId = req.user?.userId || 5; // Default to demo user for demo
  const { sessionId, stepNumber, userCode, struggle } = req.body;

  try {
    logger.info('Requesting hint', {
      requestId: req.requestId,
      lessonId,
      userId,
      stepNumber
    });

    // Update hints used count
    await pool.query(`
      UPDATE user_lesson_sessions 
      SET hints_used = hints_used + 1
      WHERE uuid = $1
    `, [sessionId]);

    await pool.query(`
      UPDATE user_progress 
      SET step_data = jsonb_set(
        COALESCE(step_data, '{}'), 
        '{hintsUsed}', 
        COALESCE((step_data->>'hintsUsed')::int, 0) + 1
      )
      WHERE user_id = $1 AND lesson_id = $2
    `, [userId, lessonId]);

    // For now, return a generic hint
    // In production, this would use AI service
    const hint = 'Try breaking down the problem into smaller steps. Look at the examples and think about what each part does.';

    logger.info('Hint provided', {
      requestId: req.requestId,
      lessonId,
      userId,
      stepNumber
    });

    res.json({
      success: true,
      data: {
        hint
      }
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Hint request error:', {
      requestId: req.requestId,
      error: err.message,
      lessonId,
      userId,
      stack: err.stack
    });

    res.status(500).json({
      success: false,
      error: 'Failed to get hint'
    });
  }
});

export default router;