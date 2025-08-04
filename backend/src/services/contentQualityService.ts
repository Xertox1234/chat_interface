import { pool } from '../config/database';
import logger from '../config/logger';
import { captureError } from '../config/sentry';
import codeValidationService from './codeValidationService';

// Quality assessment interfaces
export interface QualityAssessmentRequest {
  moduleId: number;
  lessonId: number;
  steps: any[];
  learningObjectives: string[];
  targetAudience: string;
  subjectArea: string;
}

export interface QualityMetric {
  type: string;
  value: number;
  maxValue: number;
  weight: number;
  details: string;
  suggestions?: string[];
}

export interface QualityAssessmentResult {
  overallScore: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  metrics: QualityMetric[];
  recommendations: string[];
  passesMinimumStandards: boolean;
  readyForPublication: boolean;
}

export interface ContentValidationRule {
  id: string;
  name: string;
  description: string;
  weight: number;
  required: boolean;
  validator: (content: any) => Promise<{ passes: boolean; score: number; details: string; suggestions?: string[] }>;
}

class ContentQualityService {
  private validationRules: ContentValidationRule[] = [];

  constructor() {
    this.initializeValidationRules();
  }

  /**
   * Perform comprehensive quality assessment of AI-generated content
   */
  async assessContentQuality(request: QualityAssessmentRequest): Promise<QualityAssessmentResult> {
    const startTime = Date.now();

    try {
      logger.info('Starting content quality assessment', {
        moduleId: request.moduleId,
        lessonId: request.lessonId,
        stepCount: request.steps.length
      });

      const metrics: QualityMetric[] = [];

      // Run all validation rules
      for (const rule of this.validationRules) {
        try {
          const result = await rule.validator(request);
          
          metrics.push({
            type: rule.id,
            value: result.score,
            maxValue: 100,
            weight: rule.weight,
            details: result.details,
            suggestions: result.suggestions
          });

        } catch (error) {
          logger.warn('Quality validation rule failed', {
            ruleId: rule.id,
            error: (error as Error).message,
            moduleId: request.moduleId
          });

          // Add failure metric
          metrics.push({
            type: rule.id,
            value: 0,
            maxValue: 100,
            weight: rule.weight,
            details: `Validation failed: ${(error as Error).message}`,
            suggestions: ['Review content structure and try again']
          });
        }
      }

      // Calculate overall score
      const overallScore = this.calculateOverallScore(metrics);
      const grade = this.assignGrade(overallScore);
      const recommendations = this.generateRecommendations(metrics);
      const passesMinimumStandards = overallScore >= 60;
      const readyForPublication = overallScore >= 80 && this.checkRequiredRules(metrics);

      // Store assessment results
      await this.storeAssessmentResults(request.moduleId, overallScore, metrics);

      const assessmentTime = Date.now() - startTime;

      logger.info('Content quality assessment completed', {
        moduleId: request.moduleId,
        overallScore,
        grade,
        passesMinimumStandards,
        readyForPublication,
        assessmentTime
      });

      return {
        overallScore,
        grade,
        metrics,
        recommendations,
        passesMinimumStandards,
        readyForPublication
      };

    } catch (error) {
      const err = error as Error;
      const assessmentTime = Date.now() - startTime;

      logger.error('Content quality assessment failed', {
        error: err.message,
        stack: err.stack,
        request,
        assessmentTime
      });

      captureError(err, {
        context: 'content_quality_assessment',
        request
      });

      throw new Error(`Failed to assess content quality: ${err.message}`);
    }
  }

  /**
   * Initialize validation rules for content quality assessment
   */
  private initializeValidationRules(): void {
    this.validationRules = [
      {
        id: 'content_completeness',
        name: 'Content Completeness',
        description: 'Ensures all steps have complete content',
        weight: 20,
        required: true,
        validator: this.validateContentCompleteness.bind(this)
      },
      {
        id: 'learning_progression',
        name: 'Learning Progression',
        description: 'Validates logical progression between steps',
        weight: 25,
        required: true,
        validator: this.validateLearningProgression.bind(this)
      },
      {
        id: 'technical_accuracy',
        name: 'Technical Accuracy',
        description: 'Validates code examples and technical content',
        weight: 25,
        required: true,
        validator: this.validateTechnicalAccuracy.bind(this)
      },
      {
        id: 'pedagogical_soundness',
        name: 'Pedagogical Soundness',
        description: 'Ensures good instructional design principles',
        weight: 20,
        required: true,
        validator: this.validatePedagogicalSoundness.bind(this)
      },
      {
        id: 'accessibility',
        name: 'Content Accessibility',
        description: 'Checks for inclusive and accessible content',
        weight: 5,
        required: false,
        validator: this.validateAccessibility.bind(this)
      },
      {
        id: 'engagement_factors',
        name: 'Engagement Factors',
        description: 'Assesses content for student engagement',
        weight: 5,
        required: false,
        validator: this.validateEngagementFactors.bind(this)
      }
    ];
  }

  /**
   * Validate content completeness
   */
  private async validateContentCompleteness(request: QualityAssessmentRequest): Promise<any> {
    const { steps } = request;
    let score = 0;
    let totalItems = 0;
    const issues: string[] = [];
    const suggestions: string[] = [];

    for (const step of steps) {
      // Check title
      totalItems++;
      if (step.title && step.title.length >= 10) {
        score++;
      } else {
        issues.push(`Step ${step.step_number}: Title too short or missing`);
        suggestions.push(`Add descriptive title for step ${step.step_number}`);
      }

      // Check template content
      totalItems++;
      if (step.template_content && Object.keys(step.template_content).length >= 3) {
        score++;
      } else {
        issues.push(`Step ${step.step_number}: Insufficient template content`);
        suggestions.push(`Expand template content for step ${step.step_number}`);
      }

      // Check AI prompt
      totalItems++;
      if (step.ai_prompt && step.ai_prompt.length >= 50) {
        score++;
      } else {
        issues.push(`Step ${step.step_number}: AI prompt too short or missing`);
        suggestions.push(`Improve AI prompt for step ${step.step_number}`);
      }

      // Check hints for complex steps
      if (['code', 'quiz'].includes(step.step_type)) {
        totalItems++;
        const hints = typeof step.hints === 'string' ? JSON.parse(step.hints) : step.hints;
        if (hints && hints.length > 0) {
          score++;
        } else {
          issues.push(`Step ${step.step_number}: No hints provided for ${step.step_type} step`);
          suggestions.push(`Add helpful hints for step ${step.step_number}`);
        }
      }

      // Check code-specific content
      if (step.step_type === 'code') {
        totalItems++;
        if (step.code_template && step.code_template.length > 10) {
          score++;
        } else {
          issues.push(`Step ${step.step_number}: Code template missing or too short`);
          suggestions.push(`Provide adequate code template for step ${step.step_number}`);
        }

        totalItems++;
        if (step.validation_rules) {
          score++;
        } else {
          issues.push(`Step ${step.step_number}: No validation rules for code step`);
          suggestions.push(`Add validation rules for step ${step.step_number}`);
        }
      }
    }

    const completenessScore = totalItems > 0 ? Math.round((score / totalItems) * 100) : 0;

    return {
      passes: completenessScore >= 75,
      score: completenessScore,
      details: `Content completeness: ${completenessScore}% (${score}/${totalItems} items complete)${issues.length > 0 ? '. Issues: ' + issues.join('; ') : ''}`,
      suggestions
    };
  }

  /**
   * Validate learning progression
   */
  private async validateLearningProgression(request: QualityAssessmentRequest): Promise<any> {
    const { steps, learningObjectives } = request;
    let score = 0;
    const issues: string[] = [];
    const suggestions: string[] = [];

    // Check step type progression
    let progressionScore = 0;
    let progressionChecks = 0;

    for (let i = 1; i < steps.length; i++) {
      const prevStep = steps[i - 1];
      const currStep = steps[i];
      progressionChecks++;

      // Good progression patterns
      const goodProgressions = [
        ['instruction', 'code'],
        ['instruction', 'explanation'],
        ['explanation', 'code'],
        ['code', 'validation'],
        ['code', 'quiz'],
        ['explanation', 'quiz']
      ];

      const hasGoodProgression = goodProgressions.some(([prev, curr]) => 
        prevStep.step_type === prev && currStep.step_type === curr
      );

      if (hasGoodProgression) {
        progressionScore++;
      } else if (prevStep.step_type === currStep.step_type && currStep.step_type !== 'code') {
        // Avoid too many consecutive steps of same type (except code)
        issues.push(`Steps ${prevStep.step_number}-${currStep.step_number}: Too many consecutive ${currStep.step_type} steps`);
      }
    }

    // Check alignment with learning objectives
    let objectiveAlignment = 0;
    learningObjectives.forEach(objective => {
      const objectiveWords = objective.toLowerCase().split(' ');
      const isAddressed = steps.some(step => {
        const stepContent = (step.title + ' ' + JSON.stringify(step.template_content)).toLowerCase();
        return objectiveWords.some(word => word.length > 4 && stepContent.includes(word));
      });
      if (isAddressed) objectiveAlignment++;
    });

    const progressionPercent = progressionChecks > 0 ? (progressionScore / progressionChecks) : 0;
    const alignmentPercent = learningObjectives.length > 0 ? (objectiveAlignment / learningObjectives.length) : 1;
    const overallProgression = Math.round(((progressionPercent + alignmentPercent) / 2) * 100);

    if (overallProgression < 70) {
      suggestions.push('Improve step sequencing with better instructional flow');
      suggestions.push('Ensure all learning objectives are addressed in the content');
    }

    return {
      passes: overallProgression >= 70,
      score: overallProgression,
      details: `Learning progression: ${overallProgression}% (Step flow: ${Math.round(progressionPercent * 100)}%, Objective alignment: ${Math.round(alignmentPercent * 100)}%)`,
      suggestions
    };
  }

  /**
   * Validate technical accuracy
   */
  private async validateTechnicalAccuracy(request: QualityAssessmentRequest): Promise<any> {
    const { steps } = request;
    let totalCodeSteps = 0;
    let accurateSteps = 0;
    const issues: string[] = [];
    const suggestions: string[] = [];

    for (const step of steps) {
      if (step.step_type === 'code' && step.code_template) {
        totalCodeSteps++;

        try {
          // Basic syntax validation
          if (this.isValidCodeSyntax(step.code_template, request.subjectArea)) {
            accurateSteps += 0.5;
          } else {
            issues.push(`Step ${step.step_number}: Code template has syntax issues`);
            suggestions.push(`Fix syntax errors in step ${step.step_number} code template`);
          }

          // Test validation rules
          if (step.validation_rules) {
            const isValidRules = await this.testValidationRules(
              step.code_template,
              step.validation_rules,
              step.expected_output
            );
            if (isValidRules) {
              accurateSteps += 0.5;
            } else {
              issues.push(`Step ${step.step_number}: Validation rules don't work with code template`);
              suggestions.push(`Update validation rules for step ${step.step_number}`);
            }
          } else {
            // Partial credit if no validation rules but code looks good
            accurateSteps += 0.3;
          }

        } catch (error) {
          issues.push(`Step ${step.step_number}: Code validation failed - ${(error as Error).message}`);
          suggestions.push(`Review and fix code in step ${step.step_number}`);
        }
      }
    }

    const accuracyScore = totalCodeSteps > 0 ? Math.round((accurateSteps / totalCodeSteps) * 100) : 85;

    return {
      passes: accuracyScore >= 70,
      score: accuracyScore,
      details: `Technical accuracy: ${accuracyScore}% (${Math.round(accurateSteps)}/${totalCodeSteps} code steps validated)${issues.length > 0 ? '. Issues: ' + issues.slice(0, 3).join('; ') : ''}`,
      suggestions: suggestions.slice(0, 3)
    };
  }

  /**
   * Validate pedagogical soundness
   */
  private async validatePedagogicalSoundness(request: QualityAssessmentRequest): Promise<any> {
    const { steps } = request;
    let score = 0;
    let totalChecks = 0;
    const suggestions: string[] = [];

    // Check for good instructional design principles

    // 1. Starts with instruction or explanation (10 points)
    totalChecks++;
    if (steps.length > 0 && ['instruction', 'explanation'].includes(steps[0].step_type)) {
      score += 10;
    } else {
      suggestions.push('Start the lesson with an instruction or explanation step');
    }

    // 2. Has practice opportunities (25 points)
    totalChecks++;
    const practiceSteps = steps.filter(s => ['code', 'quiz'].includes(s.step_type));
    const practiceRatio = practiceSteps.length / steps.length;
    if (practiceRatio >= 0.4) {
      score += 25;
    } else if (practiceRatio >= 0.2) {
      score += 15;
      suggestions.push('Include more hands-on practice opportunities');
    } else {
      suggestions.push('Add more coding exercises and quizzes for practice');
    }

    // 3. Includes explanations (15 points)
    totalChecks++;
    const explanationSteps = steps.filter(s => s.step_type === 'explanation');
    if (explanationSteps.length >= Math.ceil(steps.length * 0.2)) {
      score += 15;
    } else {
      suggestions.push('Include more explanation steps to clarify concepts');
    }

    // 4. Provides feedback/validation (20 points)
    totalChecks++;
    const validationSteps = steps.filter(s => s.step_type === 'validation' || s.validation_rules);
    if (validationSteps.length > 0) {
      score += 20;
    } else {
      suggestions.push('Add validation or feedback mechanisms');
    }

    // 5. Has appropriate scaffolding (15 points)
    totalChecks++;
    const hasScaffolding = this.checkScaffolding(steps);
    if (hasScaffolding) {
      score += 15;
    } else {
      suggestions.push('Improve scaffolding by building concepts incrementally');
    }

    // 6. Provides helpful hints (15 points)
    totalChecks++;
    const stepsWithHints = steps.filter(s => {
      const hints = typeof s.hints === 'string' ? JSON.parse(s.hints || '[]') : s.hints;
      return hints && hints.length > 0;
    });
    if (stepsWithHints.length >= Math.ceil(steps.length * 0.5)) {
      score += 15;
    } else {
      suggestions.push('Add more helpful hints for challenging steps');
    }

    const pedagogicalScore = Math.round(score);

    return {
      passes: pedagogicalScore >= 70,
      score: pedagogicalScore,
      details: `Pedagogical soundness: ${pedagogicalScore}% - Uses sound instructional design principles`,
      suggestions: suggestions.slice(0, 3)
    };
  }

  /**
   * Validate accessibility
   */
  private async validateAccessibility(request: QualityAssessmentRequest): Promise<any> {
    const { steps } = request;
    let accessibilityScore = 0;
    let totalChecks = 4;
    const suggestions: string[] = [];

    // Check for clear language (25 points)
    const hasComplexLanguage = steps.some(step => {
      const title = step.title || '';
      const content = JSON.stringify(step.template_content || {});
      const complexWords = (title + content).split(' ').filter(word => word.length > 12);
      return complexWords.length > 5;
    });
    
    if (!hasComplexLanguage) {
      accessibilityScore += 25;
    } else {
      suggestions.push('Simplify language for better accessibility');
    }

    // Check for descriptive titles (25 points)
    const hasDescriptiveTitles = steps.every(step => 
      step.title && step.title.length >= 15 && step.title.length <= 60
    );
    
    if (hasDescriptiveTitles) {
      accessibilityScore += 25;
    } else {
      suggestions.push('Make step titles more descriptive');
    }

    // Check for code comments (25 points)
    const codeSteps = steps.filter(s => s.step_type === 'code' && s.code_template);
    const hasComments = codeSteps.length === 0 || codeSteps.some(step => 
      step.code_template.includes('//') || step.code_template.includes('/*')
    );
    
    if (hasComments) {
      accessibilityScore += 25;
    } else if (codeSteps.length > 0) {
      suggestions.push('Add comments to code examples for clarity');
    }

    // Check for progressive disclosure (25 points)
    const hasProgression = steps.length >= 4 && this.checkProgressiveDisclosure(steps);
    if (hasProgression) {
      accessibilityScore += 25;
    } else {
      suggestions.push('Break complex concepts into smaller, progressive steps');
    }

    return {
      passes: accessibilityScore >= 60,
      score: accessibilityScore,
      details: `Accessibility: ${accessibilityScore}% - Content is accessible and inclusive`,
      suggestions
    };
  }

  /**
   * Validate engagement factors
   */
  private async validateEngagementFactors(request: QualityAssessmentRequest): Promise<any> {
    const { steps } = request;
    let engagementScore = 0;
    const suggestions: string[] = [];

    // Check for variety in step types (30 points)
    const stepTypes = [...new Set(steps.map(s => s.step_type))];
    if (stepTypes.length >= 3) {
      engagementScore += 30;
    } else if (stepTypes.length === 2) {
      engagementScore += 20;
      suggestions.push('Add more variety in step types');
    } else {
      suggestions.push('Use different step types to maintain engagement');
    }

    // Check for interactive elements (25 points)
    const interactiveSteps = steps.filter(s => ['code', 'quiz'].includes(s.step_type));
    if (interactiveSteps.length >= Math.ceil(steps.length * 0.4)) {
      engagementScore += 25;
    } else {
      suggestions.push('Add more interactive elements');
    }

    // Check for real-world relevance (25 points)
    const hasRealWorldExamples = steps.some(step => {
      const content = JSON.stringify(step.template_content).toLowerCase();
      return content.includes('example') || content.includes('real') || 
             content.includes('practical') || content.includes('application');
    });
    
    if (hasRealWorldExamples) {
      engagementScore += 25;
    } else {
      suggestions.push('Include real-world examples and applications');
    }

    // Check for appropriate pacing (20 points)
    const avgStepLength = steps.reduce((sum, step) => {
      const contentLength = JSON.stringify(step.template_content).length;
      return sum + contentLength;
    }, 0) / steps.length;
    
    if (avgStepLength >= 100 && avgStepLength <= 500) {
      engagementScore += 20;
    } else {
      suggestions.push('Adjust step content length for better pacing');
    }

    return {
      passes: engagementScore >= 60,
      score: engagementScore,
      details: `Engagement: ${engagementScore}% - Content designed for student engagement`,
      suggestions
    };
  }

  /**
   * Helper methods for quality validation
   */
  private isValidCodeSyntax(code: string, subjectArea: string): boolean {
    try {
      if (subjectArea === 'javascript') {
        // Basic JS syntax validation
        const openBraces = (code.match(/{/g) || []).length;
        const closeBraces = (code.match(/}/g) || []).length;
        const openParens = (code.match(/\(/g) || []).length;
        const closeParens = (code.match(/\)/g) || []).length;
        
        return openBraces === closeBraces && openParens === closeParens;
      }
      
      // For other languages, assume valid for now
      return true;
    } catch {
      return false;
    }
  }

  private async testValidationRules(
    codeTemplate: string,
    validationRules: any,
    expectedOutput?: string
  ): Promise<boolean> {
    try {
      const validationRequest = {
        userCode: codeTemplate,
        expectedOutput: expectedOutput || '',
        validationRules: Array.isArray(validationRules) ? validationRules : [validationRules],
        stepType: 'code' as const,
        codeTemplate
      };

      const result = await codeValidationService.validateCode(validationRequest);
      return result.isValid;
    } catch {
      return false;
    }
  }

  private checkScaffolding(steps: any[]): boolean {
    // Check if steps build incrementally
    for (let i = 1; i < steps.length; i++) {
      const prevStep = steps[i - 1];
      const currStep = steps[i];
      
      // Basic scaffolding check: instruction before code
      if (currStep.step_type === 'code' && 
          !['instruction', 'explanation'].includes(prevStep.step_type)) {
        return false;
      }
    }
    return true;
  }

  private checkProgressiveDisclosure(steps: any[]): boolean {
    // Check if content complexity increases gradually
    const stepComplexities = steps.map(step => {
      const complexityScores = {
        instruction: 1,
        explanation: 2,
        code: 3,
        quiz: 2,
        validation: 1
      };
      return complexityScores[step.step_type as keyof typeof complexityScores] || 1;
    });

    for (let i = 1; i < stepComplexities.length; i++) {
      if (stepComplexities[i] - stepComplexities[i - 1] > 2) {
        return false; // Too big a jump
      }
    }
    return true;
  }

  /**
   * Calculate overall quality score
   */
  private calculateOverallScore(metrics: QualityMetric[]): number {
    let totalWeightedScore = 0;
    let totalWeight = 0;

    metrics.forEach(metric => {
      totalWeightedScore += (metric.value / metric.maxValue) * metric.weight;
      totalWeight += metric.weight;
    });

    return totalWeight > 0 ? Math.round((totalWeightedScore / totalWeight) * 100) : 0;
  }

  /**
   * Assign letter grade based on score
   */
  private assignGrade(score: number): 'A' | 'B' | 'C' | 'D' | 'F' {
    if (score >= 90) return 'A';
    if (score >= 80) return 'B';
    if (score >= 70) return 'C';
    if (score >= 60) return 'D';
    return 'F';
  }

  /**
   * Generate recommendations based on metrics
   */
  private generateRecommendations(metrics: QualityMetric[]): string[] {
    const recommendations: string[] = [];

    // Find lowest scoring metrics
    const sortedMetrics = [...metrics].sort((a, b) => 
      (a.value / a.maxValue) - (b.value / b.maxValue)
    );

    // Add suggestions from lowest scoring metrics
    sortedMetrics.slice(0, 3).forEach(metric => {
      if (metric.suggestions) {
        recommendations.push(...metric.suggestions);
      }
    });

    // Add general recommendations based on overall patterns
    const avgScore = this.calculateOverallScore(metrics);
    if (avgScore < 70) {
      recommendations.push('Consider major revisions to improve content quality');
    } else if (avgScore < 85) {
      recommendations.push('Minor improvements needed before publication');
    }

    return [...new Set(recommendations)].slice(0, 5); // Remove duplicates and limit
  }

  /**
   * Check if all required validation rules pass
   */
  private checkRequiredRules(metrics: QualityMetric[]): boolean {
    const requiredRuleIds = this.validationRules
      .filter(rule => rule.required)
      .map(rule => rule.id);

    return requiredRuleIds.every(ruleId => {
      const metric = metrics.find(m => m.type === ruleId);
      return metric && metric.value >= 70; // 70% threshold for required rules
    });
  }

  /**
   * Store assessment results in database
   */
  private async storeAssessmentResults(
    moduleId: number,
    overallScore: number,
    metrics: QualityMetric[]
  ): Promise<void> {
    try {
      // Update module quality score
      await pool.query(
        'UPDATE ai_generated_modules SET quality_score = $1 WHERE id = $2',
        [overallScore / 100, moduleId]
      );

      // Store individual metrics
      for (const metric of metrics) {
        await pool.query(`
          INSERT INTO content_quality_metrics (
            module_id, metric_type, metric_value, measurement_method
          ) VALUES ($1, $2, $3, $4)
          ON CONFLICT (module_id, metric_type) DO UPDATE SET
            metric_value = EXCLUDED.metric_value,
            calculated_at = NOW()
        `, [moduleId, metric.type, metric.value, 'automated_quality_assessment']);
      }

    } catch (error) {
      logger.error('Failed to store quality assessment results', {
        error: (error as Error).message,
        moduleId
      });
    }
  }

  /**
   * Get quality assessment history for a module
   */
  async getQualityHistory(moduleId: number): Promise<any[]> {
    try {
      const query = `
        SELECT 
          metric_type,
          metric_value,
          calculated_at,
          measurement_method
        FROM content_quality_metrics
        WHERE module_id = $1
        ORDER BY calculated_at DESC
      `;

      const result = await pool.query(query, [moduleId]);
      return result.rows;

    } catch (error) {
      logger.error('Failed to get quality history', {
        error: (error as Error).message,
        moduleId
      });
      return [];
    }
  }

  /**
   * Get quality statistics across all modules
   */
  async getQualityStatistics(courseId?: number): Promise<any> {
    try {
      let query = `
        SELECT 
          AVG(agm.quality_score) as average_quality,
          COUNT(*) as total_modules,
          COUNT(CASE WHEN agm.quality_score >= 0.8 THEN 1 END) as high_quality_modules,
          COUNT(CASE WHEN agm.quality_score >= 0.6 THEN 1 END) as acceptable_modules,
          COUNT(CASE WHEN agm.review_status = 'approved' THEN 1 END) as approved_modules
        FROM ai_generated_modules agm
        JOIN lessons l ON agm.lesson_id = l.id
      `;

      const values = [];
      if (courseId) {
        query += ' WHERE l.course_id = $1';
        values.push(courseId);
      }

      const result = await pool.query(query, values);
      return result.rows[0] || {
        average_quality: 0,
        total_modules: 0,
        high_quality_modules: 0,
        acceptable_modules: 0,
        approved_modules: 0
      };

    } catch (error) {
      logger.error('Failed to get quality statistics', {
        error: (error as Error).message,
        courseId
      });
      throw error;
    }
  }
}

export default new ContentQualityService();