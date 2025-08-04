import { pool } from '../config/database';
import { Lesson, Course, CreateLessonRequest, UpdateProgressRequest, UserProgress } from '../types/database';
import logger from '../config/logger';
import codeValidationService from './codeValidationService';

// Enhanced lesson content types for interactive learning
export interface LessonSection {
  type: 'introduction' | 'explanation' | 'code_example' | 'interactive_exercise' | 'quiz' | 'challenge';
  id: string;
  content?: string;
  duration?: number;
  code?: string;
  explanation?: string;
  instruction?: string;
  hint?: string;
  solution?: string;
  question?: string;
  options?: string[];
  correct?: number | string;
  validation?: ValidationRule;
}

export interface ValidationRule {
  type: 'contains' | 'exact' | 'function_call' | 'output_match' | 'regex' | 'custom';
  patterns?: string[];
  expected_output?: string;
  function_name?: string;
  expected_return?: string;
  regex?: string;
  custom_validator?: string;
}

export interface InteractiveLessonContent {
  type: 'interactive_lesson';
  title: string;
  description?: string;
  learning_objectives?: string[];
  prerequisites?: string[];
  sections: LessonSection[];
  estimated_time?: number;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
}

export interface CodeMirrorConfig {
  language: string;
  theme: string;
  readOnly: boolean;
  lineNumbers: boolean;
  autoFocus: boolean;
  placeholder?: string;
  extensions?: string[];
}

export class LessonService {
  
  /**
   * Get lessons for a specific course
   */
  static async getLessonsByCourse(courseId: number, userId?: number): Promise<(Lesson & { userProgress?: UserProgress })[]> {
    let query = `
      SELECT 
        l.*,
        ${userId ? 'up.status, up.score, up.attempts, up.completed_at,' : ''}
        c.title as course_title
      FROM lessons l
      JOIN courses c ON l.course_id = c.id
      ${userId ? 'LEFT JOIN user_progress up ON l.id = up.lesson_id AND up.user_id = $2' : ''}
      WHERE l.course_id = $1 AND l.is_published = true
      ORDER BY l.order_index ASC
    `;

    try {
      const values = userId ? [courseId, userId] : [courseId];
      const result = await pool.query(query, values);
      
      return result.rows.map(row => ({
        ...row,
        userProgress: userId ? {
          status: row.status || 'not_started',
          score: row.score || 0,
          attempts: row.attempts || 0,
          completed_at: row.completed_at
        } : undefined
      }));
    } catch (error) {
      throw new Error(`Failed to get lessons for course: ${(error as Error).message}`);
    }
  }

  /**
   * Get a specific lesson with user progress
   */
  static async getLessonById(lessonId: number, userId?: number): Promise<(Lesson & { userProgress?: UserProgress; courseInfo?: Partial<Course> }) | null> {
    let query = `
      SELECT 
        l.*,
        ${userId ? 'up.status, up.score, up.attempts, up.time_spent_minutes, up.last_code_submission, up.completed_at,' : ''}
        c.title as course_title,
        c.slug as course_slug,
        c.difficulty_level
      FROM lessons l
      JOIN courses c ON l.course_id = c.id
      ${userId ? 'LEFT JOIN user_progress up ON l.id = up.lesson_id AND up.user_id = $2' : ''}
      WHERE l.id = $1 AND l.is_published = true
    `;

    try {
      const values = userId ? [lessonId, userId] : [lessonId];
      const result = await pool.query(query, values);
      
      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      
      return {
        ...row,
        userProgress: userId ? {
          id: row.progress_id,
          user_id: userId,
          lesson_id: lessonId,
          status: row.status || 'not_started',
          score: row.score || 0,
          attempts: row.attempts || 0,
          time_spent_minutes: row.time_spent_minutes || 0,
          last_code_submission: row.last_code_submission,
          completed_at: row.completed_at,
          created_at: row.progress_created_at,
          updated_at: row.progress_updated_at
        } : undefined,
        courseInfo: {
          title: row.course_title,
          slug: row.course_slug,
          difficulty_level: row.difficulty_level
        }
      };
    } catch (error) {
      throw new Error(`Failed to get lesson: ${(error as Error).message}`);
    }
  }

  /**
   * Create a new lesson
   */
  static async createLesson(lessonData: CreateLessonRequest): Promise<Lesson> {
    const {
      course_id,
      title,
      slug,
      content,
      code_template,
      expected_output,
      validation_rules,
      order_index,
      duration_minutes
    } = lessonData;

    // Validate content structure
    if (!LessonService.validateLessonContent(content)) {
      throw new Error('Invalid lesson content structure');
    }

    const query = `
      INSERT INTO lessons (
        course_id, title, slug, content, code_template, 
        expected_output, validation_rules, order_index, duration_minutes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      course_id,
      title,
      slug,
      JSON.stringify(content),
      code_template,
      expected_output,
      validation_rules ? JSON.stringify(validation_rules) : null,
      order_index,
      duration_minutes
    ];

    try {
      const result = await pool.query(query, values);
      return result.rows[0];
    } catch (error: any) {
      if (error.code === '23505') { // Unique violation
        throw new Error('Lesson with this slug already exists in the course');
      }
      throw new Error(`Failed to create lesson: ${error.message}`);
    }
  }

  /**
   * Update lesson progress for a user
   */
  static async updateUserProgress(userId: number, progressData: UpdateProgressRequest): Promise<UserProgress> {
    const {
      lesson_id,
      status,
      score,
      time_spent_minutes,
      code_submission
    } = progressData;

    // Check if progress record exists
    const existingQuery = 'SELECT * FROM user_progress WHERE user_id = $1 AND lesson_id = $2';
    const existingResult = await pool.query(existingQuery, [userId, lesson_id]);

    let query: string;
    let values: any[];

    if (existingResult.rows.length === 0) {
      // Create new progress record
      query = `
        INSERT INTO user_progress (
          user_id, lesson_id, status, score, attempts, 
          time_spent_minutes, last_code_submission, completed_at
        )
        VALUES ($1, $2, $3, $4, 1, $5, $6, $7)
        RETURNING *
      `;
      
      const completedAt = status === 'completed' ? new Date() : null;
      values = [userId, lesson_id, status, score || 0, time_spent_minutes || 0, code_submission, completedAt];
    } else {
      // Update existing progress record
      const currentAttempts = existingResult.rows[0].attempts || 0;
      const newAttempts = code_submission ? currentAttempts + 1 : currentAttempts;
      const completedAt = status === 'completed' ? new Date() : existingResult.rows[0].completed_at;

      query = `
        UPDATE user_progress SET
          status = $3,
          score = GREATEST(COALESCE(score, 0), $4),
          attempts = $5,
          time_spent_minutes = COALESCE(time_spent_minutes, 0) + $6,
          last_code_submission = COALESCE($7, last_code_submission),
          completed_at = $8,
          updated_at = NOW()
        WHERE user_id = $1 AND lesson_id = $2
        RETURNING *
      `;
      
      values = [
        userId, 
        lesson_id, 
        status || existingResult.rows[0].status,
        score || existingResult.rows[0].score || 0,
        newAttempts,
        time_spent_minutes || 0,
        code_submission,
        completedAt
      ];
    }

    try {
      const result = await pool.query(query, values);
      
      // Update course enrollment progress if lesson completed
      if (status === 'completed') {
        await LessonService.updateCourseProgress(userId, lesson_id);
      }

      return result.rows[0];
    } catch (error) {
      throw new Error(`Failed to update progress: ${(error as Error).message}`);
    }
  }

  /**
   * Update course progress based on lesson completion
   */
  private static async updateCourseProgress(userId: number, lessonId: number): Promise<void> {
    const query = `
      WITH lesson_course AS (
        SELECT course_id FROM lessons WHERE id = $2
      ),
      course_stats AS (
        SELECT 
          lc.course_id,
          COUNT(l.id) as total_lessons,
          COUNT(CASE WHEN up.status = 'completed' THEN 1 END) as completed_lessons
        FROM lesson_course lc
        JOIN lessons l ON l.course_id = lc.course_id
        LEFT JOIN user_progress up ON l.id = up.lesson_id AND up.user_id = $1
        GROUP BY lc.course_id
      )
      UPDATE course_enrollments SET
        progress_percentage = ROUND((cs.completed_lessons * 100.0 / cs.total_lessons), 2),
        completed_at = CASE 
          WHEN cs.completed_lessons = cs.total_lessons THEN NOW()
          ELSE completed_at
        END
      FROM course_stats cs
      WHERE course_enrollments.user_id = $1 
      AND course_enrollments.course_id = cs.course_id
    `;

    try {
      await pool.query(query, [userId, lessonId]);
    } catch (error) {
      const err = error as Error;
      logger.error('Failed to update course progress:', { error: err.message, userId, lessonId, stack: err.stack });
    }
  }

  /**
   * Validate lesson code submission using enhanced validation service
   */
  static async validateCode(lessonId: number, code: string): Promise<{ isValid: boolean; feedback: string; score: number; }> {
    try {
      const lesson = await LessonService.getLessonById(lessonId);
      if (!lesson) {
        return { isValid: false, feedback: 'Lesson not found', score: 0 };
      }

      // Use the new validation service
      const validationRules = [];
      
      if (lesson.validation_rules && typeof lesson.validation_rules === 'object') {
        // Convert legacy validation rules to new format
        const rules = lesson.validation_rules as any;
        
        if (rules.type === 'contains' && rules.patterns) {
          validationRules.push({
            type: 'contains' as const,
            value: rules.patterns,
            required: true,
            weight: 2
          });
        } else if (rules.type === 'exact' && rules.expected_output) {
          validationRules.push({
            type: 'exact_match' as const,
            value: rules.expected_output,
            required: true,
            weight: 3
          });
        } else if (rules.type === 'function_call' && rules.function_name) {
          validationRules.push({
            type: 'function_exists' as const,
            value: rules.function_name,
            required: true,
            weight: 2
          });
        } else if (rules.type === 'regex' && rules.regex) {
          validationRules.push({
            type: 'regex' as const,
            value: rules.regex,
            required: true,
            weight: 2
          });
        }
      }

      // If no specific rules, add basic validation
      if (validationRules.length === 0) {
        validationRules.push({
          type: 'contains' as const,
          value: ['function', 'var', 'let', 'const', 'console', '='],
          required: false,
          weight: 1
        });
      }

      const validationRequest = {
        userCode: code,
        expectedOutput: lesson.expected_output,
        validationRules,
        stepType: 'code' as const,
        codeTemplate: lesson.code_template
      };

      const validationResult = await codeValidationService.validateCode(validationRequest);
      
      return {
        isValid: validationResult.isValid,
        feedback: validationResult.feedback,
        score: validationResult.score
      };

    } catch (error) {
      logger.error('Code validation error:', { error: (error as Error).message, lessonId });
      return { isValid: false, feedback: 'Validation error occurred', score: 0 };
    }
  }

  /**
   * Validation helper methods
   */
  private static validateContains(code: string, rules: ValidationRule) {
    const patterns = rules.patterns || [];
    const missing = patterns.filter(pattern => !code.includes(pattern));
    
    if (missing.length === 0) {
      return { isValid: true, feedback: 'Great! Your code contains all required elements.', score: 100 };
    } else {
      return { 
        isValid: false, 
        feedback: `Missing required elements: ${missing.join(', ')}`, 
        score: Math.max(0, 100 - (missing.length * 25))
      };
    }
  }

  private static validateExact(code: string, rules: ValidationRule) {
    const expectedCode = rules.expected_output || '';
    const isExact = code.trim() === expectedCode.trim();
    
    return {
      isValid: isExact,
      feedback: isExact ? 'Perfect match!' : 'Your code doesn\'t exactly match the expected solution.',
      score: isExact ? 100 : 0
    };
  }

  private static validateFunctionCall(code: string, rules: ValidationRule) {
    const functionName = rules.function_name || '';
    const hasFunction = code.includes(`function ${functionName}`) || code.includes(`${functionName} =`);
    
    return {
      isValid: hasFunction,
      feedback: hasFunction ? `Good! Function ${functionName} found.` : `Missing function: ${functionName}`,
      score: hasFunction ? 100 : 0
    };
  }

  private static validateOutput(code: string, rules: ValidationRule) {
    // This would require code execution - placeholder for now
    return { isValid: true, feedback: 'Output validation requires code execution', score: 80 };
  }

  private static validateRegex(code: string, rules: ValidationRule) {
    try {
      const regex = new RegExp(rules.regex || '');
      const isValid = regex.test(code);
      
      return {
        isValid,
        feedback: isValid ? 'Code pattern matches!' : 'Code doesn\'t match the expected pattern.',
        score: isValid ? 100 : 0
      };
    } catch {
      return { isValid: false, feedback: 'Invalid regex pattern', score: 0 };
    }
  }

  /**
   * Validate lesson content structure
   */
  private static validateLessonContent(content: any): boolean {
    if (!content || typeof content !== 'object') return false;
    if (content.type !== 'interactive_lesson') return false;
    if (!Array.isArray(content.sections)) return false;
    
    // Validate each section has required fields
    return content.sections.every((section: any) => 
      section && 
      typeof section === 'object' && 
      typeof section.type === 'string' &&
      typeof section.id === 'string'
    );
  }

  /**
   * Get user's overall progress statistics
   */
  static async getUserProgressStats(userId: number) {
    const query = `
      SELECT 
        COUNT(DISTINCT up.lesson_id) as lessons_started,
        COUNT(DISTINCT CASE WHEN up.status = 'completed' THEN up.lesson_id END) as lessons_completed,
        COUNT(DISTINCT up.lesson_id) - COUNT(DISTINCT CASE WHEN up.status = 'completed' THEN up.lesson_id END) as lessons_in_progress,
        COALESCE(AVG(CASE WHEN up.status = 'completed' THEN up.score END), 0) as average_score,
        COALESCE(SUM(up.time_spent_minutes), 0) as total_time_spent
      FROM user_progress up
      WHERE up.user_id = $1
    `;

    try {
      const result = await pool.query(query, [userId]);
      return result.rows[0] || {
        lessons_started: 0,
        lessons_completed: 0,
        lessons_in_progress: 0,
        average_score: 0,
        total_time_spent: 0
      };
    } catch (error) {
      throw new Error(`Failed to get progress stats: ${(error as Error).message}`);
    }
  }
}