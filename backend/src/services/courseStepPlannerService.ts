import { pool } from '../config/database';
import logger from '../config/logger';
import { captureError } from '../config/sentry';
import moduleAssemblerService, { ModuleAssemblyRequest, ModuleAssemblyResult } from './moduleAssemblerService';

// Course planning interfaces
export interface CoursePlanningRequest {
  courseId: number;
  courseTitle: string;
  learningGoals: string[];
  targetAudience: string;
  difficultyLevel: number;
  subjectArea: string;
  estimatedLessons: number;
  prerequisites?: string[];
  createdBy: number;
  planningMode: 'comprehensive' | 'outline' | 'adaptive';
}

export interface CourseModule {
  title: string;
  objectives: string[];
  estimatedSteps: number;
  difficultyLevel: number;
  position: number;
  dependencies: string[];
  keyTopics: string[];
}

export interface CoursePlan {
  modules: CourseModule[];
  progressionMap: {
    moduleId: number;
    prerequisites: number[];
    learningPath: string[];
  }[];
  qualityAssessment: {
    contentCoverage: number;
    difficultyProgression: number;
    learningObjectiveAlignment: number;
    pedagogicalSoundness: number;
  };
  estimatedCompletionTime: number;
  recommendedPacing: {
    beginner: number; // weeks
    intermediate: number;
    advanced: number;
  };
}

export interface CourseGenerationSession {
  sessionId: string;
  courseId: number;
  status: 'planning' | 'generating' | 'reviewing' | 'completed' | 'failed';
  progress: {
    totalModules: number;
    completedModules: number;
    currentModule?: string;
    errors: string[];
  };
  generationResults: ModuleAssemblyResult[];
}

class CourseStepPlannerService {

  /**
   * Generate a comprehensive course plan with module sequencing
   */
  async generateCoursePlan(request: CoursePlanningRequest): Promise<CoursePlan> {
    const startTime = Date.now();

    try {
      logger.info('Starting course planning', {
        courseId: request.courseId,
        estimatedLessons: request.estimatedLessons,
        difficultyLevel: request.difficultyLevel,
        planningMode: request.planningMode
      });

      // Step 1: Analyze course requirements and learning goals
      const courseAnalysis = await this.analyzeCourseRequirements(request);

      // Step 2: Generate optimal module sequence
      const modules = await this.generateModuleSequence(request, courseAnalysis);

      // Step 3: Create progression map with dependencies
      const progressionMap = this.createProgressionMap(modules);

      // Step 4: Assess course plan quality
      const qualityAssessment = this.assessCoursePlanQuality(modules, request);

      // Step 5: Calculate time estimates
      const estimatedCompletionTime = this.calculateCompletionTime(modules);
      const recommendedPacing = this.calculateRecommendedPacing(modules, request);

      const planningTime = Date.now() - startTime;

      logger.info('Course planning completed', {
        courseId: request.courseId,
        modulesPlanned: modules.length,
        totalEstimatedTime: estimatedCompletionTime,
        planningTime
      });

      return {
        modules,
        progressionMap,
        qualityAssessment,
        estimatedCompletionTime,
        recommendedPacing
      };

    } catch (error) {
      const err = error as Error;
      const planningTime = Date.now() - startTime;

      logger.error('Course planning failed', {
        error: err.message,
        stack: err.stack,
        request,
        planningTime
      });

      captureError(err, {
        context: 'course_step_planning',
        request
      });

      throw new Error(`Failed to generate course plan: ${err.message}`);
    }
  }

  /**
   * Execute course generation based on a plan
   */
  async executeCoursePlan(
    coursePlan: CoursePlan,
    request: CoursePlanningRequest
  ): Promise<CourseGenerationSession> {
    const sessionId = this.generateSessionId();
    
    try {
      // Create generation session record
      const session = await this.createGenerationSession(sessionId, request, coursePlan);

      // Start background generation process
      this.startModuleGeneration(session, coursePlan, request);

      return session;

    } catch (error) {
      const err = error as Error;
      logger.error('Failed to start course generation', {
        error: err.message,
        sessionId,
        courseId: request.courseId
      });

      throw new Error(`Failed to start course generation: ${err.message}`);
    }
  }

  /**
   * Get course generation status
   */
  async getGenerationStatus(sessionId: string): Promise<CourseGenerationSession | null> {
    try {
      const query = `
        SELECT 
          cgs.*,
          agm.lesson_id,
          agm.generation_topic,
          agm.quality_score,
          agm.review_status
        FROM course_generation_sessions cgs
        LEFT JOIN ai_generated_modules agm ON cgs.course_id = agm.lesson_id
        WHERE cgs.uuid = $1
      `;

      const result = await pool.query(query, [sessionId]);
      
      if (result.rows.length === 0) {
        return null;
      }

      const sessionData = result.rows[0];
      
      return {
        sessionId: sessionData.uuid,
        courseId: sessionData.course_id,
        status: sessionData.status,
        progress: {
          totalModules: sessionData.total_modules,
          completedModules: sessionData.modules_generated,
          currentModule: sessionData.session_name,
          errors: sessionData.error_log || []
        },
        generationResults: [] // Would be populated from related records
      };

    } catch (error) {
      logger.error('Failed to get generation status', {
        error: (error as Error).message,
        sessionId
      });

      return null;
    }
  }

  /**
   * Analyze course requirements to inform module planning
   */
  private async analyzeCourseRequirements(request: CoursePlanningRequest): Promise<any> {
    const analysis = {
      complexityLevel: this.assessComplexityLevel(request.learningGoals, request.difficultyLevel),
      topicAreas: this.extractTopicAreas(request.learningGoals),
      prerequisiteGaps: await this.identifyPrerequisiteGaps(request),
      learningStyle: this.inferLearningStyle(request.targetAudience),
      pacing: this.determinePacing(request.difficultyLevel, request.targetAudience)
    };

    return analysis;
  }

  /**
   * Generate optimal sequence of modules for the course
   */
  private async generateModuleSequence(
    request: CoursePlanningRequest,
    analysis: any
  ): Promise<CourseModule[]> {
    const modules: CourseModule[] = [];
    const baseStepsPerModule = Math.ceil(request.estimatedLessons * 4 / request.estimatedLessons); // ~4 steps per lesson

    // Generate foundational modules first
    const foundationalModules = this.generateFoundationalModules(request, analysis);
    modules.push(...foundationalModules);

    // Generate core content modules
    const coreModules = this.generateCoreModules(request, analysis, foundationalModules.length);
    modules.push(...coreModules);

    // Generate advanced/application modules
    const advancedModules = this.generateAdvancedModules(request, analysis, modules.length);
    modules.push(...advancedModules);

    // Optimize module sequence
    return this.optimizeModuleSequence(modules, request);
  }

  /**
   * Generate foundational modules that introduce basic concepts
   */
  private generateFoundationalModules(request: CoursePlanningRequest, analysis: any): CourseModule[] {
    const foundationalTopics = this.identifyFoundationalTopics(request.subjectArea, analysis.topicAreas);
    
    return foundationalTopics.map((topic, index) => ({
      title: `Introduction to ${topic}`,
      objectives: [
        `Understand basic ${topic} concepts`,
        `Recognize key ${topic} patterns`,
        `Apply ${topic} in simple scenarios`
      ],
      estimatedSteps: 4 + Math.floor(request.difficultyLevel * 0.5),
      difficultyLevel: Math.max(1, request.difficultyLevel - 1),
      position: index + 1,
      dependencies: index === 0 ? [] : [foundationalTopics[index - 1]],
      keyTopics: [topic, 'basics', 'fundamentals']
    }));
  }

  /**
   * Generate core content modules
   */
  private generateCoreModules(
    request: CoursePlanningRequest,
    analysis: any,
    startPosition: number
  ): CourseModule[] {
    const coreTopics = analysis.topicAreas.filter((topic: string) => 
      !this.isFoundationalTopic(topic, request.subjectArea)
    );

    return coreTopics.map((topic: string, index: number) => ({
      title: `Mastering ${topic}`,
      objectives: [
        `Implement ${topic} effectively`,
        `Solve complex ${topic} problems`,
        `Integrate ${topic} with other concepts`
      ],
      estimatedSteps: 6 + Math.floor(request.difficultyLevel * 0.7),
      difficultyLevel: request.difficultyLevel,
      position: startPosition + index + 1,
      dependencies: this.determineCoreModuleDependencies(topic, coreTopics, request.subjectArea),
      keyTopics: [topic, 'implementation', 'practice']
    }));
  }

  /**
   * Generate advanced/application modules
   */
  private generateAdvancedModules(
    request: CoursePlanningRequest,
    analysis: any,
    startPosition: number
  ): CourseModule[] {
    const advancedTopics = this.generateAdvancedTopics(analysis.topicAreas, request.subjectArea);

    return advancedTopics.map((topic, index) => ({
      title: `Advanced ${topic}`,
      objectives: [
        `Master advanced ${topic} techniques`,
        `Build real-world ${topic} applications`,
        `Optimize ${topic} for production use`
      ],
      estimatedSteps: 8 + Math.floor(request.difficultyLevel * 1.0),
      difficultyLevel: Math.min(5, request.difficultyLevel + 1),
      position: startPosition + index + 1,
      dependencies: analysis.topicAreas.slice(0, 2), // Depend on core topics
      keyTopics: [topic, 'advanced', 'optimization', 'best_practices']
    }));
  }

  /**
   * Create progression map showing module dependencies
   */
  private createProgressionMap(modules: CourseModule[]): any[] {
    return modules.map((module, index) => ({
      moduleId: index + 1,
      prerequisites: this.findPrerequisiteIndices(module, modules),
      learningPath: this.generateLearningPath(module, modules)
    }));
  }

  /**
   * Assess the quality of the course plan
   */
  private assessCoursePlanQuality(modules: CourseModule[], request: CoursePlanningRequest): any {
    return {
      contentCoverage: this.assessContentCoverage(modules, request.learningGoals),
      difficultyProgression: this.assessDifficultyProgression(modules),
      learningObjectiveAlignment: this.assessObjectiveAlignment(modules, request.learningGoals),
      pedagogicalSoundness: this.assessPedagogicalSoundness(modules)
    };
  }

  /**
   * Calculate estimated completion time
   */
  private calculateCompletionTime(modules: CourseModule[]): number {
    return modules.reduce((total, module) => {
      const stepTime = 7; // Average minutes per step
      return total + (module.estimatedSteps * stepTime);
    }, 0);
  }

  /**
   * Calculate recommended pacing for different skill levels
   */
  private calculateRecommendedPacing(modules: CourseModule[], request: CoursePlanningRequest): any {
    const totalTime = this.calculateCompletionTime(modules);
    const baseWeeks = Math.ceil(totalTime / (60 * 10)); // 10 hours per week base

    return {
      beginner: Math.ceil(baseWeeks * 1.5),
      intermediate: baseWeeks,
      advanced: Math.ceil(baseWeeks * 0.7)
    };
  }

  /**
   * Create generation session record
   */
  private async createGenerationSession(
    sessionId: string,
    request: CoursePlanningRequest,
    coursePlan: CoursePlan
  ): Promise<CourseGenerationSession> {
    const query = `
      INSERT INTO course_generation_sessions (
        uuid, course_id, session_name, generation_parameters,
        total_modules, started_by, estimated_completion, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const estimatedCompletion = new Date();
    estimatedCompletion.setMinutes(estimatedCompletion.getMinutes() + (coursePlan.modules.length * 5));

    const values = [
      sessionId,
      request.courseId,
      `Course Generation: ${request.courseTitle}`,
      JSON.stringify({
        planningRequest: request,
        coursePlan: coursePlan
      }),
      coursePlan.modules.length,
      request.createdBy,
      estimatedCompletion,
      'generating'
    ];

    const result = await pool.query(query, values);
    const sessionData = result.rows[0];

    return {
      sessionId: sessionData.uuid,
      courseId: sessionData.course_id,
      status: sessionData.status,
      progress: {
        totalModules: sessionData.total_modules,
        completedModules: 0,
        errors: []
      },
      generationResults: []
    };
  }

  /**
   * Start asynchronous module generation process
   */
  private async startModuleGeneration(
    session: CourseGenerationSession,
    coursePlan: CoursePlan,
    request: CoursePlanningRequest
  ): Promise<void> {
    // Run generation in background (would typically use a job queue)
    setImmediate(async () => {
      try {
        await this.updateSessionStatus(session.sessionId, 'generating');

        for (let i = 0; i < coursePlan.modules.length; i++) {
          const module = coursePlan.modules[i];

          try {
            const moduleRequest: ModuleAssemblyRequest = {
              topic: module.title,
              learningObjectives: module.objectives,
              courseId: request.courseId,
              difficultyLevel: module.difficultyLevel,
              subjectArea: request.subjectArea,
              estimatedSteps: module.estimatedSteps,
              prerequisites: module.dependencies,
              targetAudience: request.targetAudience,
              modulePosition: module.position,
              createdBy: request.createdBy
            };

            const result = await moduleAssemblerService.assembleModule(moduleRequest);
            session.generationResults.push(result);

            await this.updateSessionProgress(session.sessionId, i + 1, module.title);

          } catch (error) {
            const errorMsg = `Failed to generate module ${module.title}: ${(error as Error).message}`;
            await this.addSessionError(session.sessionId, errorMsg);
            logger.error('Module generation failed in course session', {
              sessionId: session.sessionId,
              moduleTitle: module.title,
              error: (error as Error).message
            });
          }
        }

        await this.updateSessionStatus(session.sessionId, 'completed');

      } catch (error) {
        const errorMsg = `Course generation failed: ${(error as Error).message}`;
        await this.addSessionError(session.sessionId, errorMsg);
        await this.updateSessionStatus(session.sessionId, 'failed');

        logger.error('Course generation session failed', {
          sessionId: session.sessionId,
          error: (error as Error).message
        });
      }
    });
  }

  /**
   * Helper methods for topic analysis and module generation
   */
  private assessComplexityLevel(learningGoals: string[], difficultyLevel: number): number {
    // Analyze learning goals for complexity indicators
    let complexity = difficultyLevel;
    
    const complexityKeywords = ['advanced', 'master', 'optimize', 'architect', 'design'];
    const basicKeywords = ['learn', 'understand', 'basic', 'introduction'];

    learningGoals.forEach(goal => {
      const lowerGoal = goal.toLowerCase();
      if (complexityKeywords.some(keyword => lowerGoal.includes(keyword))) {
        complexity += 0.5;
      } else if (basicKeywords.some(keyword => lowerGoal.includes(keyword))) {
        complexity -= 0.3;
      }
    });

    return Math.max(1, Math.min(5, Math.round(complexity)));
  }

  private extractTopicAreas(learningGoals: string[]): string[] {
    const topics = new Set<string>();
    
    learningGoals.forEach(goal => {
      // Extract key topics from learning goals using simple pattern matching
      const words = goal.toLowerCase().split(' ');
      words.forEach(word => {
        if (word.length > 4 && this.isProgrammingTopic(word)) {
          topics.add(word);
        }
      });
    });

    return Array.from(topics);
  }

  private isProgrammingTopic(word: string): boolean {
    const programmingTopics = [
      'javascript', 'python', 'react', 'nodejs', 'html', 'css', 'database',
      'api', 'frontend', 'backend', 'algorithm', 'data', 'structure',
      'function', 'class', 'object', 'array', 'async', 'promise'
    ];
    
    return programmingTopics.some(topic => word.includes(topic));
  }

  private async identifyPrerequisiteGaps(request: CoursePlanningRequest): Promise<string[]> {
    // This would analyze existing course content to identify gaps
    // For now, return basic prerequisites based on subject area
    const prerequisiteMap: Record<string, string[]> = {
      javascript: ['html', 'css', 'basic_programming'],
      react: ['javascript', 'html', 'css', 'es6'],
      nodejs: ['javascript', 'basic_programming', 'command_line'],
      python: ['basic_programming', 'command_line']
    };

    return prerequisiteMap[request.subjectArea] || [];
  }

  private inferLearningStyle(targetAudience: string): string {
    const audienceLower = targetAudience.toLowerCase();
    
    if (audienceLower.includes('beginner')) return 'guided';
    if (audienceLower.includes('advanced')) return 'exploratory';
    if (audienceLower.includes('professional')) return 'practical';
    
    return 'balanced';
  }

  private determinePacing(difficultyLevel: number, targetAudience: string): string {
    if (difficultyLevel <= 2) return 'relaxed';
    if (difficultyLevel >= 4) return 'intensive';
    return 'moderate';
  }

  private identifyFoundationalTopics(subjectArea: string, topicAreas: string[]): string[] {
    const foundationalMap: Record<string, string[]> = {
      javascript: ['variables', 'functions', 'conditionals', 'loops'],
      python: ['variables', 'functions', 'data_types', 'control_flow'],
      react: ['components', 'props', 'state', 'events'],
      nodejs: ['modules', 'filesystem', 'http', 'npm']
    };

    return foundationalMap[subjectArea] || topicAreas.slice(0, 2);
  }

  private isFoundationalTopic(topic: string, subjectArea: string): boolean {
    const foundational = this.identifyFoundationalTopics(subjectArea, []);
    return foundational.includes(topic);
  }

  private determineCoreModuleDependencies(topic: string, allTopics: string[], subjectArea: string): string[] {
    // Simple dependency logic - in practice this would be more sophisticated
    const dependencyMap: Record<string, string[]> = {
      'async_programming': ['functions', 'promises'],
      'dom_manipulation': ['variables', 'functions', 'html'],
      'api_integration': ['async_programming', 'http']
    };

    return dependencyMap[topic] || [];
  }

  private generateAdvancedTopics(coreTopics: string[], subjectArea: string): string[] {
    const advancedMap: Record<string, string[]> = {
      javascript: ['performance_optimization', 'testing', 'deployment'],
      react: ['state_management', 'performance', 'testing'],
      nodejs: ['scalability', 'security', 'monitoring'],
      python: ['data_analysis', 'web_frameworks', 'automation']
    };

    return advancedMap[subjectArea] || ['optimization', 'best_practices'];
  }

  private findPrerequisiteIndices(module: CourseModule, allModules: CourseModule[]): number[] {
    return allModules
      .map((m, index) => ({ module: m, index }))
      .filter(({ module }) => module.dependencies.some(dep => 
        module.keyTopics.includes(dep)
      ))
      .map(({ index }) => index + 1);
  }

  private generateLearningPath(module: CourseModule, allModules: CourseModule[]): string[] {
    // Generate suggested learning path through the course
    return [
      'review_prerequisites',
      'complete_foundational_steps',
      'practice_core_concepts',
      'apply_advanced_techniques',
      'build_project'
    ];
  }

  private assessContentCoverage(modules: CourseModule[], learningGoals: string[]): number {
    // Simple coverage assessment - count how many goals are addressed
    let covered = 0;
    
    learningGoals.forEach(goal => {
      const goalWords = goal.toLowerCase().split(' ');
      const isCovered = modules.some(module => 
        module.objectives.some(objective =>
          goalWords.some(word => objective.toLowerCase().includes(word))
        )
      );
      if (isCovered) covered++;
    });

    return learningGoals.length > 0 ? covered / learningGoals.length : 1;
  }

  private assessDifficultyProgression(modules: CourseModule[]): number {
    if (modules.length < 2) return 1;

    let goodProgression = 0;
    for (let i = 1; i < modules.length; i++) {
      const diff = modules[i].difficultyLevel - modules[i - 1].difficultyLevel;
      if (diff >= 0 && diff <= 1) {
        goodProgression++;
      }
    }

    return goodProgression / (modules.length - 1);
  }

  private assessObjectiveAlignment(modules: CourseModule[], learningGoals: string[]): number {
    // Assess how well module objectives align with course goals
    return 0.85; // Placeholder - would implement proper alignment analysis
  }

  private assessPedagogicalSoundness(modules: CourseModule[]): number {
    // Assess pedagogical principles: scaffolding, practice, feedback
    let score = 0;
    let factors = 0;

    // Check for proper scaffolding
    if (this.hasProperScaffolding(modules)) score += 0.3;
    factors++;

    // Check for practice opportunities
    if (this.hasPracticeOpportunities(modules)) score += 0.3;
    factors++;

    // Check for progressive complexity
    if (this.hasProgressiveComplexity(modules)) score += 0.4;
    factors++;

    return factors > 0 ? score / factors : 0.5;
  }

  private hasProperScaffolding(modules: CourseModule[]): boolean {
    // Check if modules build on each other properly
    return modules.every((module, index) => {
      if (index === 0) return true;
      return module.dependencies.length > 0;
    });
  }

  private hasPracticeOpportunities(modules: CourseModule[]): boolean {
    // Check if modules include sufficient practice (estimated by step count)
    const avgSteps = modules.reduce((sum, m) => sum + m.estimatedSteps, 0) / modules.length;
    return avgSteps >= 5; // At least 5 steps per module on average
  }

  private hasProgressiveComplexity(modules: CourseModule[]): boolean {
    return this.assessDifficultyProgression(modules) >= 0.8;
  }

  /**
   * Session management methods
   */
  private generateSessionId(): string {
    // Generate a proper UUID format for the database
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  private async updateSessionStatus(sessionId: string, status: string): Promise<void> {
    const query = `
      UPDATE course_generation_sessions 
      SET status = $1, updated_at = NOW()
      ${status === 'completed' ? ', completed_at = NOW()' : ''}
      WHERE uuid = $2
    `;

    await pool.query(query, [status, sessionId]);
  }

  private async updateSessionProgress(sessionId: string, completedModules: number, currentModule: string): Promise<void> {
    const query = `
      UPDATE course_generation_sessions 
      SET modules_generated = $1
      WHERE uuid = $2
    `;

    await pool.query(query, [completedModules, sessionId]);
  }

  private async addSessionError(sessionId: string, error: string): Promise<void> {
    const query = `
      UPDATE course_generation_sessions 
      SET error_log = array_append(COALESCE(error_log, '{}'), $1)
      WHERE uuid = $2
    `;

    await pool.query(query, [error, sessionId]);
  }

  /**
   * Optimize module sequence for better learning outcomes
   */
  private optimizeModuleSequence(modules: CourseModule[], request: CoursePlanningRequest): CourseModule[] {
    // Sort by position and dependencies
    const sorted = [...modules].sort((a, b) => {
      // First by dependencies (modules with fewer deps come first)
      const aDeps = a.dependencies.length;
      const bDeps = b.dependencies.length;
      
      if (aDeps !== bDeps) {
        return aDeps - bDeps;
      }
      
      // Then by difficulty
      if (a.difficultyLevel !== b.difficultyLevel) {
        return a.difficultyLevel - b.difficultyLevel;
      }
      
      // Finally by original position
      return a.position - b.position;
    });

    // Update positions after sorting
    return sorted.map((module, index) => ({
      ...module,
      position: index + 1
    }));
  }
}

export default new CourseStepPlannerService();