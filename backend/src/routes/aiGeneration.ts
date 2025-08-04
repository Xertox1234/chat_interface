import express, { Request, Response } from 'express';
import { AuthMiddleware } from '../middleware/auth';
import { AppError } from '../utils/errorHandling';
import logger from '../config/logger';
import stepGeneratorService from '../services/stepGeneratorService';
import moduleAssemblerService from '../services/moduleAssemblerService';
import courseStepPlannerService from '../services/courseStepPlannerService';
import { CourseService } from '../services/courseService';
import { LessonService } from '../services/lessonService';
import { pool } from '../config/database';

const router = express.Router();

/**
 * Generate a single module with step-based content
 * POST /api/ai-generation/modules
 */
router.post('/modules', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const {
      topic,
      learningObjectives,
      courseId,
      difficultyLevel,
      subjectArea,
      estimatedSteps,
      prerequisites,
      targetAudience
    } = req.body;

    // Validate required fields
    if (!topic || !learningObjectives || !courseId || !difficultyLevel || !subjectArea) {
      throw new AppError('Missing required fields', 400);
    }

    // Verify user has permission to create content for this course
    const course = await CourseService.getCourse(courseId, req.user?.userId);
    if (!course) {
      throw new AppError('Course not found or access denied', 404);
    }

    // Validate user role
    if (req.user?.role !== 'instructor' && req.user?.role !== 'admin') {
      throw new AppError('Insufficient permissions to generate modules', 403);
    }

    const moduleRequest = {
      topic,
      learningObjectives: Array.isArray(learningObjectives) ? learningObjectives : [learningObjectives],
      courseId: parseInt(courseId),
      difficultyLevel: parseInt(difficultyLevel),
      subjectArea,
      estimatedSteps: parseInt(estimatedSteps) || 6,
      prerequisites: prerequisites || [],
      targetAudience: targetAudience || 'beginners',
      createdBy: req.user!.userId
    };

    logger.info('Module generation requested', {
      topic,
      courseId,
      requestedBy: req.user?.userId,
      requestId: req.requestId
    });

    const result = await moduleAssemblerService.assembleModule(moduleRequest);

    logger.info('Module generation completed', {
      topic,
      lessonId: result.module.lesson.id,
      stepsGenerated: result.module.steps.length,
      qualityScore: result.module.metadata.qualityScore,
      requestId: req.requestId
    });

    res.status(201).json({
      success: true,
      data: {
        module: result.module,
        qualityMetrics: result.qualityMetrics,
        reviewStatus: result.reviewStatus,
        dependencies: result.dependencies
      },
      message: 'Module generated successfully'
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Module generation failed', {
      error: err.message,
      stack: err.stack,
      requestBody: req.body,
      requestId: req.requestId,
      userId: req.user?.userId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to generate module'
    });
  }
});

/**
 * Generate step sequence only (without creating database records)
 * POST /api/ai-generation/steps/preview
 */
router.post('/steps/preview', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const {
      topic,
      learningObjectives,
      difficultyLevel,
      subjectArea,
      stepCount,
      prerequisites,
      targetAudience
    } = req.body;

    if (!topic || !learningObjectives || !difficultyLevel || !subjectArea) {
      throw new AppError('Missing required fields', 400);
    }

    const stepRequest = {
      topic,
      learningObjectives: Array.isArray(learningObjectives) ? learningObjectives : [learningObjectives],
      difficultyLevel: parseInt(difficultyLevel),
      subjectArea,
      stepCount: parseInt(stepCount) || 6,
      prerequisites: prerequisites || [],
      targetAudience: targetAudience || 'beginners'
    };

    const result = await stepGeneratorService.generateStepSequence(stepRequest);

    res.json({
      success: true,
      data: result,
      message: 'Step sequence generated successfully'
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Step preview generation failed', {
      error: err.message,
      requestBody: req.body,
      requestId: req.requestId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to generate step preview'
    });
  }
});

/**
 * Generate comprehensive course plan
 * POST /api/ai-generation/courses/plan
 */
router.post('/courses/plan', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const {
      courseId,
      courseTitle,
      learningGoals,
      targetAudience,
      difficultyLevel,
      subjectArea,
      estimatedLessons,
      prerequisites,
      planningMode
    } = req.body;

    if (!courseId || !courseTitle || !learningGoals || !difficultyLevel || !subjectArea) {
      throw new AppError('Missing required fields', 400);
    }

    // Verify course exists and user has permission
    const course = await CourseService.getCourse(courseId, req.user?.userId);
    if (!course) {
      throw new AppError('Course not found or access denied', 404);
    }

    if (req.user?.role !== 'instructor' && req.user?.role !== 'admin') {
      throw new AppError('Insufficient permissions to generate course plans', 403);
    }

    const planningRequest = {
      courseId: parseInt(courseId),
      courseTitle,
      learningGoals: Array.isArray(learningGoals) ? learningGoals : [learningGoals],
      targetAudience: targetAudience || 'beginners',
      difficultyLevel: parseInt(difficultyLevel),
      subjectArea,
      estimatedLessons: parseInt(estimatedLessons) || 8,
      prerequisites: prerequisites || [],
      createdBy: req.user!.userId,
      planningMode: planningMode || 'comprehensive'
    };

    logger.info('Course planning requested', {
      courseId,
      courseTitle,
      estimatedLessons: planningRequest.estimatedLessons,
      requestedBy: req.user?.userId,
      requestId: req.requestId
    });

    const coursePlan = await courseStepPlannerService.generateCoursePlan(planningRequest);

    res.json({
      success: true,
      data: coursePlan,
      message: 'Course plan generated successfully'
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Course planning failed', {
      error: err.message,
      requestBody: req.body,
      requestId: req.requestId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to generate course plan'
    });
  }
});

/**
 * Execute course generation based on a plan
 * POST /api/ai-generation/courses/generate
 */
router.post('/courses/generate', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const { coursePlan, planningRequest } = req.body;

    if (!coursePlan || !planningRequest) {
      throw new AppError('Missing course plan or planning request', 400);
    }

    // Verify course exists and user has permission
    const course = await CourseService.getCourse(planningRequest.courseId, req.user?.userId);
    if (!course) {
      throw new AppError('Course not found or access denied', 404);
    }

    if (req.user?.role !== 'instructor' && req.user?.role !== 'admin') {
      throw new AppError('Insufficient permissions to generate courses', 403);
    }

    // Ensure the user ID is set in the planning request
    planningRequest.createdBy = req.user!.userId;

    logger.info('Course generation started', {
      courseId: planningRequest.courseId,
      totalModules: coursePlan.modules.length,
      requestedBy: req.user?.userId,
      requestId: req.requestId
    });

    const generationSession = await courseStepPlannerService.executeCoursePlan(
      coursePlan,
      planningRequest
    );

    res.status(202).json({
      success: true,
      data: {
        sessionId: generationSession.sessionId,
        status: generationSession.status,
        progress: generationSession.progress
      },
      message: 'Course generation started. Use the session ID to check progress.'
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Course generation failed to start', {
      error: err.message,
      requestBody: req.body,
      requestId: req.requestId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to start course generation'
    });
  }
});

/**
 * Get course generation status
 * GET /api/ai-generation/courses/status/:sessionId
 */
router.get('/courses/status/:sessionId', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;

    if (!sessionId) {
      throw new AppError('Session ID is required', 400);
    }

    const status = await courseStepPlannerService.getGenerationStatus(sessionId);

    if (!status) {
      throw new AppError('Generation session not found', 404);
    }

    res.json({
      success: true,
      data: status,
      message: 'Generation status retrieved successfully'
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Failed to get generation status', {
      error: err.message,
      sessionId: req.params.sessionId,
      requestId: req.requestId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to get generation status'
    });
  }
});

/**
 * Get AI generation statistics
 * GET /api/ai-generation/stats
 */
router.get('/stats', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const { courseId } = req.query;

    if (req.user?.role !== 'instructor' && req.user?.role !== 'admin') {
      throw new AppError('Insufficient permissions to view generation statistics', 403);
    }

    const stats = await moduleAssemblerService.getAssemblyStatistics(
      courseId ? parseInt(courseId as string) : undefined
    );

    res.json({
      success: true,
      data: stats,
      message: 'Generation statistics retrieved successfully'
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Failed to get generation statistics', {
      error: err.message,
      requestId: req.requestId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to get generation statistics'
    });
  }
});

/**
 * Get AI-generated modules for review
 * GET /api/ai-generation/modules/review
 */
router.get('/modules/review', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const { status, courseId, limit, offset } = req.query;

    if (req.user?.role !== 'instructor' && req.user?.role !== 'admin') {
      throw new AppError('Insufficient permissions to review modules', 403);
    }

    let query = `
      SELECT 
        agm.*,
        l.title as lesson_title,
        l.slug as lesson_slug,
        c.title as course_title,
        COUNT(ls.id) as step_count
      FROM ai_generated_modules agm
      JOIN lessons l ON agm.lesson_id = l.id
      JOIN courses c ON l.course_id = c.id
      LEFT JOIN lesson_steps ls ON l.id = ls.lesson_id
      WHERE 1=1
    `;

    const queryParams: any[] = [];
    let paramIndex = 1;

    if (status) {
      query += ` AND agm.review_status = $${paramIndex}`;
      queryParams.push(status);
      paramIndex++;
    }

    if (courseId) {
      query += ` AND c.id = $${paramIndex}`;
      queryParams.push(parseInt(courseId as string));
      paramIndex++;
    }

    // If not admin, only show modules from courses they created or are assigned to
    if (req.user?.role !== 'admin') {
      query += ` AND (c.creator_id = $${paramIndex} OR agm.reviewed_by = $${paramIndex})`;
      queryParams.push(req.user!.userId);
      paramIndex++;
    }

    query += ` GROUP BY agm.id, l.title, l.slug, c.title ORDER BY agm.created_at DESC`;

    if (limit) {
      query += ` LIMIT $${paramIndex}`;
      queryParams.push(parseInt(limit as string));
      paramIndex++;
    }

    if (offset) {
      query += ` OFFSET $${paramIndex}`;
      queryParams.push(parseInt(offset as string));
      paramIndex++;
    }

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: {
        modules: result.rows,
        total: result.rows.length
      },
      message: 'Review modules retrieved successfully'
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Failed to get modules for review', {
      error: err.message,
      query: req.query,
      requestId: req.requestId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to get modules for review'
    });
  }
});

/**
 * Update module review status
 * PUT /api/ai-generation/modules/:moduleId/review
 */
router.put('/modules/:moduleId/review', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const { moduleId } = req.params;
    const { reviewStatus, notes } = req.body;

    if (!moduleId || !reviewStatus) {
      throw new AppError('Module ID and review status are required', 400);
    }

    if (!['approved', 'needs_revision', 'rejected'].includes(reviewStatus)) {
      throw new AppError('Invalid review status', 400);
    }

    if (req.user?.role !== 'instructor' && req.user?.role !== 'admin') {
      throw new AppError('Insufficient permissions to review modules', 403);
    }

    // Import pool directly since we need to access it
    const { pool } = await import('../config/database');

    const updateQuery = `
      UPDATE ai_generated_modules 
      SET 
        review_status = $1,
        reviewed_by = $2,
        reviewed_at = NOW(),
        updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [reviewStatus, req.user!.userId, moduleId]);

    if (result.rows.length === 0) {
      throw new AppError('Module not found', 404);
    }

    // If approved, publish the lesson
    if (reviewStatus === 'approved') {
      const lessonId = result.rows[0].lesson_id;
      await pool.query(
        'UPDATE lessons SET is_published = true WHERE id = $1',
        [lessonId]
      );
    }

    logger.info('Module review status updated', {
      moduleId,
      reviewStatus,
      reviewedBy: req.user?.userId,
      requestId: req.requestId
    });

    res.json({
      success: true,
      data: result.rows[0],
      message: `Module ${reviewStatus} successfully`
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Failed to update module review status', {
      error: err.message,
      moduleId: req.params.moduleId,
      requestBody: req.body,
      requestId: req.requestId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to update module review status'
    });
  }
});

/**
 * Delete AI-generated module
 * DELETE /api/ai-generation/modules/:moduleId
 */
router.delete('/modules/:moduleId', AuthMiddleware.authenticate, async (req: Request, res: Response) => {
  try {
    const { moduleId } = req.params;

    if (!moduleId) {
      throw new AppError('Module ID is required', 400);
    }

    if (req.user?.role !== 'admin') {
      throw new AppError('Only administrators can delete modules', 403);
    }

    const { pool } = await import('../config/database');
    
    // Get lesson ID before deletion
    const moduleQuery = 'SELECT lesson_id FROM ai_generated_modules WHERE id = $1';
    const moduleResult = await pool.query(moduleQuery, [moduleId]);

    if (moduleResult.rows.length === 0) {
      throw new AppError('Module not found', 404);
    }

    const lessonId = moduleResult.rows[0].lesson_id;

    // Delete module (this will cascade to delete lesson and steps due to foreign key constraints)
    await pool.query('DELETE FROM ai_generated_modules WHERE id = $1', [moduleId]);

    logger.info('AI-generated module deleted', {
      moduleId,
      lessonId,
      deletedBy: req.user?.userId,
      requestId: req.requestId
    });

    res.json({
      success: true,
      message: 'Module deleted successfully'
    });

  } catch (error) {
    const err = error as Error;
    logger.error('Failed to delete module', {
      error: err.message,
      moduleId: req.params.moduleId,
      requestId: req.requestId
    });

    if (error instanceof AppError) {
      return res.status(error.statusCode).json({
        success: false,
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      error: 'Failed to delete module'
    });
  }
});

export default router;