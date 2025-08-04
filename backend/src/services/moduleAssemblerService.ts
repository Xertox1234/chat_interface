import { pool } from '../config/database';
import logger from '../config/logger';
import { captureError } from '../config/sentry';
import stepGeneratorService, { StepGenerationRequest, StepGenerationResult, GeneratedStep } from './stepGeneratorService';
import codeValidationService from './codeValidationService';

// Module assembly interfaces
export interface ModuleAssemblyRequest {
  topic: string;
  learningObjectives: string[];
  courseId: number;
  difficultyLevel: number;
  subjectArea: string;
  estimatedSteps: number;
  prerequisites?: string[];
  targetAudience?: string;
  modulePosition?: number; // Position within the course
  createdBy: number;
}

export interface AssembledModule {
  lesson: {
    id: number;
    title: string;
    slug: string;
    content: any;
    orderIndex: number;
  };
  steps: {
    id: number;
    stepNumber: number;
    stepType: string;
    title: string;
    templateContent: any;
    aiPrompt: string;
    validationRules?: any;
    codeTemplate?: string;
    expectedOutput?: string;
    hints: string[];
    orderIndex: number;
  }[];
  metadata: {
    moduleId: number;
    generationSession: string;
    qualityScore: number;
    totalEstimatedTime: number;
  };
}

export interface ModuleAssemblyResult {
  module: AssembledModule;
  dependencies: {
    prerequisite: string[];
    recommended: string[];
  };
  qualityMetrics: {
    contentCompleteness: number;
    difficultyProgression: number;
    pedagogicalSoundness: number;
    technicalAccuracy: number;
  };
  reviewStatus: 'pending' | 'approved' | 'needs_revision';
}

class ModuleAssemblerService {
  
  /**
   * Assemble a complete learning module with step-based progression
   */
  async assembleModule(request: ModuleAssemblyRequest): Promise<ModuleAssemblyResult> {
    const startTime = Date.now();
    let client;

    try {
      logger.info('Starting module assembly', {
        topic: request.topic,
        courseId: request.courseId,
        estimatedSteps: request.estimatedSteps,
        difficultyLevel: request.difficultyLevel
      });

      client = await pool.connect();
      await client.query('BEGIN');

      // Step 1: Generate the lesson structure
      const lesson = await this.createLessonRecord(request, client);

      // Step 2: Generate step sequence using StepGeneratorService
      const stepGenRequest: StepGenerationRequest = {
        topic: request.topic,
        learningObjectives: request.learningObjectives,
        difficultyLevel: request.difficultyLevel,
        subjectArea: request.subjectArea,
        stepCount: request.estimatedSteps,
        prerequisites: request.prerequisites,
        targetAudience: request.targetAudience
      };

      const stepGenResult = await stepGeneratorService.generateStepSequence(stepGenRequest);

      // Step 3: Create lesson steps in database
      const assembledSteps = await this.createLessonSteps(
        lesson.id, 
        stepGenResult.steps, 
        client
      );

      // Step 4: Create module metadata record
      const moduleMetadata = await this.createModuleMetadata(
        lesson.id,
        request,
        stepGenResult,
        client
      );

      // Step 5: Calculate quality metrics
      const qualityMetrics = await this.calculateQualityMetrics(
        lesson.id,
        stepGenResult.steps,
        client
      );

      // Step 6: Analyze dependencies
      const dependencies = await this.analyzeDependencies(request, stepGenResult.steps);

      // Step 7: Determine review status based on quality
      const reviewStatus = this.determineReviewStatus(qualityMetrics);

      await client.query('COMMIT');

      const assembledModule: AssembledModule = {
        lesson,
        steps: assembledSteps,
        metadata: {
          moduleId: moduleMetadata.id,
          generationSession: moduleMetadata.uuid,
          qualityScore: stepGenResult.moduleMetadata.qualityScore,
          totalEstimatedTime: stepGenResult.moduleMetadata.estimatedTotalTime
        }
      };

      const assemblyTime = Date.now() - startTime;

      logger.info('Module assembly completed', {
        topic: request.topic,
        lessonId: lesson.id,
        stepsCreated: assembledSteps.length,
        qualityScore: stepGenResult.moduleMetadata.qualityScore,
        assemblyTime,
        reviewStatus
      });

      return {
        module: assembledModule,
        dependencies,
        qualityMetrics,
        reviewStatus
      };

    } catch (error) {
      if (client) {
        await client.query('ROLLBACK');
      }

      const err = error as Error;
      const assemblyTime = Date.now() - startTime;

      logger.error('Module assembly failed', {
        error: err.message,
        stack: err.stack,
        request,
        assemblyTime
      });

      captureError(err, {
        context: 'module_assembly',
        request
      });

      throw new Error(`Failed to assemble module: ${err.message}`);
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  /**
   * Create the main lesson record
   */
  private async createLessonRecord(request: ModuleAssemblyRequest, client: any): Promise<any> {
    const slug = this.generateSlug(request.topic);
    const orderIndex = request.modulePosition || await this.getNextOrderIndex(request.courseId, client);

    // Create rich lesson content structure
    const lessonContent = {
      type: 'interactive_lesson',
      title: request.topic,
      description: `AI-generated interactive lesson on ${request.topic}`,
      learning_objectives: request.learningObjectives,
      prerequisites: request.prerequisites || [],
      estimated_time: request.estimatedSteps * 5, // Rough estimate
      difficulty: request.difficultyLevel,
      ai_generated: true,
      generation_timestamp: new Date().toISOString()
    };

    const query = `
      INSERT INTO lessons (
        course_id, title, slug, content, order_index, 
        duration_minutes, lesson_type, ai_context, is_published
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const aiContext = {
      original_request: request,
      generation_method: 'ai_module_assembler',
      requires_review: true
    };

    const values = [
      request.courseId,
      request.topic,
      slug,
      JSON.stringify(lessonContent),
      orderIndex,
      request.estimatedSteps * 5,
      'guided',
      JSON.stringify(aiContext),
      false // Not published until reviewed
    ];

    const result = await client.query(query, values);
    return result.rows[0];
  }

  /**
   * Create lesson steps in the database
   */
  private async createLessonSteps(
    lessonId: number, 
    generatedSteps: GeneratedStep[], 
    client: any
  ): Promise<any[]> {
    const assembledSteps = [];

    for (const step of generatedSteps) {
      const query = `
        INSERT INTO lesson_steps (
          lesson_id, step_number, step_type, title, template_content,
          ai_prompt, validation_rules, code_template, expected_output,
          hints, order_index
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING *
      `;

      const values = [
        lessonId,
        step.stepNumber,
        step.stepType,
        step.title,
        JSON.stringify(step.templateContent),
        step.aiPrompt,
        step.validationRules ? JSON.stringify(step.validationRules) : null,
        step.codeTemplate,
        step.expectedOutput,
        JSON.stringify(step.hints),
        step.orderIndex
      ];

      const result = await client.query(query, values);
      assembledSteps.push(result.rows[0]);
    }

    return assembledSteps;
  }

  /**
   * Create module metadata record
   */
  private async createModuleMetadata(
    lessonId: number,
    request: ModuleAssemblyRequest,
    stepGenResult: StepGenerationResult,
    client: any
  ): Promise<any> {
    const query = `
      INSERT INTO ai_generated_modules (
        lesson_id, generation_topic, learning_objectives, difficulty_level,
        total_steps, generation_model, generation_prompts, quality_score,
        generation_time_ms, token_usage
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;

    const values = [
      lessonId,
      request.topic,
      request.learningObjectives,
      request.difficultyLevel,
      stepGenResult.steps.length,
      stepGenResult.generationMetrics.model,
      JSON.stringify(stepGenResult.generationMetrics.prompts),
      stepGenResult.moduleMetadata.qualityScore,
      stepGenResult.generationMetrics.generationTimeMs,
      JSON.stringify(stepGenResult.generationMetrics.tokenUsage)
    ];

    const result = await client.query(query, values);
    return result.rows[0];
  }

  /**
   * Calculate comprehensive quality metrics
   */
  private async calculateQualityMetrics(
    lessonId: number,
    steps: GeneratedStep[],
    client: any
  ): Promise<any> {
    const metrics = {
      contentCompleteness: this.assessContentCompleteness(steps),
      difficultyProgression: this.assessDifficultyProgression(steps),
      pedagogicalSoundness: this.assessPedagogicalSoundness(steps),
      technicalAccuracy: await this.assessTechnicalAccuracy(steps)
    };

    // Store metrics in database
    for (const [metricType, value] of Object.entries(metrics)) {
      await this.storeQualityMetric(lessonId, metricType, value, client);
    }

    return metrics;
  }

  /**
   * Store individual quality metric
   */
  private async storeQualityMetric(
    lessonId: number,
    metricType: string,
    value: number,
    client: any
  ): Promise<void> {
    // First get the module ID
    const moduleQuery = 'SELECT id FROM ai_generated_modules WHERE lesson_id = $1';
    const moduleResult = await client.query(moduleQuery, [lessonId]);
    
    if (moduleResult.rows.length === 0) return;

    const moduleId = moduleResult.rows[0].id;

    const query = `
      INSERT INTO content_quality_metrics (
        module_id, metric_type, metric_value, measurement_method, calculated_by
      )
      VALUES ($1, $2, $3, $4, $5)
    `;

    await client.query(query, [
      moduleId,
      metricType,
      value,
      'ai_automated_assessment',
      'module_assembler_service'
    ]);
  }

  /**
   * Analyze module dependencies
   */
  private async analyzeDependencies(
    request: ModuleAssemblyRequest,
    steps: GeneratedStep[]
  ): Promise<{ prerequisite: string[]; recommended: string[] }> {
    const dependencies: { prerequisite: string[]; recommended: string[] } = {
      prerequisite: request.prerequisites || [],
      recommended: []
    };

    // Analyze steps for implicit dependencies
    const concepts = this.extractConcepts(steps);
    const implicitDeps = await this.findImplicitDependencies(concepts, request.subjectArea);

    dependencies.recommended = implicitDeps;

    return dependencies;
  }

  /**
   * Extract key concepts from generated steps
   */
  private extractConcepts(steps: GeneratedStep[]): string[] {
    const concepts = new Set<string>();

    steps.forEach(step => {
      // Extract from titles
      const titleWords = step.title.toLowerCase().split(' ');
      titleWords.forEach(word => {
        if (word.length > 4 && this.isProgrammingConcept(word)) {
          concepts.add(word);
        }
      });

      // Extract from code templates
      if (step.codeTemplate) {
        const codeWords = this.extractCodeConcepts(step.codeTemplate);
        codeWords.forEach(concept => concepts.add(concept));
      }
    });

    return Array.from(concepts);
  }

  /**
   * Check if a word represents a programming concept
   */
  private isProgrammingConcept(word: string): boolean {
    const programmingKeywords = [
      'function', 'variable', 'array', 'object', 'loop', 'conditional',
      'class', 'method', 'property', 'parameter', 'return', 'scope',
      'closure', 'callback', 'promise', 'async', 'await', 'event'
    ];
    
    return programmingKeywords.includes(word.toLowerCase());
  }

  /**
   * Extract programming concepts from code
   */
  private extractCodeConcepts(code: string): string[] {
    const concepts = [];
    
    // Simple pattern matching for common programming constructs
    if (code.includes('function')) concepts.push('functions');
    if (code.includes('if') || code.includes('else')) concepts.push('conditionals');
    if (code.includes('for') || code.includes('while')) concepts.push('loops');
    if (code.includes('[') && code.includes(']')) concepts.push('arrays');
    if (code.includes('{') && code.includes('}')) concepts.push('objects');
    if (code.includes('class')) concepts.push('classes');
    if (code.includes('async') || code.includes('await')) concepts.push('async_programming');
    
    return concepts;
  }

  /**
   * Find implicit dependencies based on concepts and subject area
   */
  private async findImplicitDependencies(concepts: string[], subjectArea: string): Promise<string[]> {
    // This would typically query a knowledge base of concept dependencies
    // For now, return basic dependencies based on common patterns
    
    const dependencyMap: Record<string, string[]> = {
      functions: ['variables', 'basic_syntax'],
      loops: ['conditionals', 'variables'],
      arrays: ['variables', 'basic_syntax'],
      objects: ['variables', 'basic_syntax'],
      classes: ['functions', 'objects'],
      async_programming: ['functions', 'promises']
    };

    const dependencies = new Set<string>();
    
    concepts.forEach(concept => {
      const deps = dependencyMap[concept];
      if (deps) {
        deps.forEach(dep => dependencies.add(dep));
      }
    });

    return Array.from(dependencies);
  }

  /**
   * Quality assessment methods
   */
  private assessContentCompleteness(steps: GeneratedStep[]): number {
    let completenessScore = 0;
    let totalSteps = steps.length;

    steps.forEach(step => {
      let stepScore = 0;
      
      // Check title completeness
      if (step.title && step.title.length > 10) stepScore += 0.2;
      
      // Check content richness
      if (step.templateContent && Object.keys(step.templateContent).length > 2) stepScore += 0.3;
      
      // Check hints availability
      if (step.hints && step.hints.length > 0) stepScore += 0.2;
      
      // Check AI prompt quality
      if (step.aiPrompt && step.aiPrompt.length > 50) stepScore += 0.2;
      
      // Check code-specific completeness
      if (step.stepType === 'code') {
        if (step.codeTemplate) stepScore += 0.1;
        if (step.validationRules) stepScore += 0.1;
      }
      
      completenessScore += Math.min(1.0, stepScore);
    });

    return completenessScore / totalSteps;
  }

  private assessDifficultyProgression(steps: GeneratedStep[]): number {
    if (steps.length < 2) return 1.0;

    let progressionScore = 0;
    let comparisons = 0;

    // Check for logical difficulty progression
    for (let i = 1; i < steps.length; i++) {
      const prevStep = steps[i - 1];
      const currStep = steps[i];
      
      // Assign difficulty scores to step types
      const difficultyScores = {
        instruction: 1,
        explanation: 2,
        code: 3,
        quiz: 2,
        validation: 1
      };

      const prevDifficulty = difficultyScores[prevStep.stepType as keyof typeof difficultyScores];
      const currDifficulty = difficultyScores[currStep.stepType as keyof typeof difficultyScores];

      // Good progression: gradual increase or appropriate variation
      const diffChange = currDifficulty - prevDifficulty;
      
      if (diffChange >= -1 && diffChange <= 2) {
        progressionScore += 1;
      } else if (diffChange > 2) {
        progressionScore += 0.5; // Too steep
      } else {
        progressionScore += 0.7; // Too easy
      }
      
      comparisons++;
    }

    return comparisons > 0 ? progressionScore / comparisons : 1.0;
  }

  private assessPedagogicalSoundness(steps: GeneratedStep[]): number {
    let soundnessScore = 0;
    let factors = 0;

    // Check for good instructional design patterns
    
    // 1. Starts with instruction
    if (steps.length > 0 && steps[0].stepType === 'instruction') {
      soundnessScore += 0.2;
    }
    factors++;

    // 2. Has practice opportunities
    const practiceSteps = steps.filter(s => ['code', 'quiz'].includes(s.stepType));
    if (practiceSteps.length >= Math.floor(steps.length / 3)) {
      soundnessScore += 0.3;
    }
    factors++;

    // 3. Includes explanations
    const explanationSteps = steps.filter(s => s.stepType === 'explanation');
    if (explanationSteps.length > 0) {
      soundnessScore += 0.2;
    }
    factors++;

    // 4. Has validation/feedback
    const validationSteps = steps.filter(s => s.stepType === 'validation');
    if (validationSteps.length > 0) {
      soundnessScore += 0.15;
    }
    factors++;

    // 5. Provides hints for difficult steps
    const stepsWithHints = steps.filter(s => s.hints && s.hints.length > 0);
    if (stepsWithHints.length >= Math.floor(steps.length / 2)) {
      soundnessScore += 0.15;
    }
    factors++;

    return factors > 0 ? soundnessScore / factors : 0.5;
  }

  private async assessTechnicalAccuracy(steps: GeneratedStep[]): Promise<number> {
    let accuracyScore = 0;
    let codeSteps = 0;

    // Test code templates and validation rules
    for (const step of steps) {
      if (step.stepType === 'code' && step.codeTemplate) {
        codeSteps++;
        
        try {
          // Basic syntax validation
          if (this.isValidCodeSyntax(step.codeTemplate)) {
            accuracyScore += 0.5;
          }

          // Validation rules testing
          if (step.validationRules && step.expectedOutput) {
            const isValidRules = await this.testValidationRules(
              step.codeTemplate,
              step.validationRules,
              step.expectedOutput
            );
            if (isValidRules) {
              accuracyScore += 0.5;
            }
          } else {
            accuracyScore += 0.3; // Partial credit for having template
          }
        } catch (error) {
          logger.warn('Code accuracy assessment failed', {
            stepNumber: step.stepNumber,
            error: (error as Error).message
          });
          // Still give some credit for attempt
          accuracyScore += 0.2;
        }
      }
    }

    return codeSteps > 0 ? accuracyScore / codeSteps : 0.8;
  }

  /**
   * Basic code syntax validation
   */
  private isValidCodeSyntax(code: string): boolean {
    try {
      // For JavaScript, try to parse it (basic check)
      if (code.includes('function') || code.includes('=>') || code.includes('var') || code.includes('let') || code.includes('const')) {
        // Very basic JS syntax check - count braces
        const openBraces = (code.match(/{/g) || []).length;
        const closeBraces = (code.match(/}/g) || []).length;
        const openParens = (code.match(/\(/g) || []).length;
        const closeParens = (code.match(/\)/g) || []).length;
        
        return openBraces === closeBraces && openParens === closeParens;
      }
      
      return true; // Assume valid for other languages
    } catch {
      return false;
    }
  }

  /**
   * Test validation rules against code template
   */
  private async testValidationRules(
    codeTemplate: string,
    validationRules: any,
    expectedOutput: string
  ): Promise<boolean> {
    try {
      const validationRequest = {
        userCode: codeTemplate,
        expectedOutput,
        validationRules: [validationRules],
        stepType: 'code' as const,
        codeTemplate
      };

      const result = await codeValidationService.validateCode(validationRequest);
      return result.isValid;
    } catch {
      return false;
    }
  }

  /**
   * Determine review status based on quality metrics
   */
  private determineReviewStatus(qualityMetrics: any): 'pending' | 'approved' | 'needs_revision' {
    const averageQuality = (
      qualityMetrics.contentCompleteness +
      qualityMetrics.difficultyProgression +
      qualityMetrics.pedagogicalSoundness +
      qualityMetrics.technicalAccuracy
    ) / 4;

    if (averageQuality >= 0.85) {
      return 'approved';
    } else if (averageQuality >= 0.65) {
      return 'pending';
    } else {
      return 'needs_revision';
    }
  }

  /**
   * Helper methods
   */
  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }

  private async getNextOrderIndex(courseId: number, client: any): Promise<number> {
    const query = 'SELECT COALESCE(MAX(order_index), 0) + 1 as next_index FROM lessons WHERE course_id = $1';
    const result = await client.query(query, [courseId]);
    return result.rows[0].next_index;
  }

  /**
   * Batch assembly for multiple modules
   */
  async assembleMultipleModules(requests: ModuleAssemblyRequest[]): Promise<ModuleAssemblyResult[]> {
    const results: ModuleAssemblyResult[] = [];
    
    for (const request of requests) {
      try {
        const result = await this.assembleModule(request);
        results.push(result);
      } catch (error) {
        logger.error('Failed to assemble module in batch', {
          topic: request.topic,
          error: (error as Error).message
        });
        
        // Continue with other modules even if one fails
        continue;
      }
    }

    return results;
  }

  /**
   * Get assembly statistics
   */
  async getAssemblyStatistics(courseId?: number): Promise<any> {
    let query = `
      SELECT 
        COUNT(*) as total_modules,
        AVG(quality_score) as average_quality,
        COUNT(CASE WHEN review_status = 'approved' THEN 1 END) as approved_modules,
        COUNT(CASE WHEN review_status = 'pending' THEN 1 END) as pending_modules,
        COUNT(CASE WHEN review_status = 'needs_revision' THEN 1 END) as revision_needed,
        AVG(total_steps) as average_steps_per_module,
        AVG(generation_time_ms) as average_generation_time
      FROM ai_generated_modules agm
      JOIN lessons l ON agm.lesson_id = l.id
    `;

    const values = [];
    if (courseId) {
      query += ' WHERE l.course_id = $1';
      values.push(courseId);
    }

    try {
      const result = await pool.query(query, values);
      return result.rows[0] || {
        total_modules: 0,
        average_quality: 0,
        approved_modules: 0,
        pending_modules: 0,
        revision_needed: 0,
        average_steps_per_module: 0,
        average_generation_time: 0
      };
    } catch (error) {
      logger.error('Failed to get assembly statistics', {
        error: (error as Error).message,
        courseId
      });
      throw error;
    }
  }
}

export default new ModuleAssemblerService();