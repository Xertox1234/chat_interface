import OpenAI from 'openai';
import { pool } from '../config/database';
import logger from '../config/logger';
import { captureError } from '../config/sentry';

// Step generation request interfaces
export interface StepGenerationRequest {
  topic: string;
  learningObjectives: string[];
  difficultyLevel: number; // 1-5
  subjectArea: string; // 'javascript', 'python', 'html', 'css', etc.
  stepCount: number;
  prerequisites?: string[];
  targetAudience?: string;
}

export interface GeneratedStep {
  stepNumber: number;
  stepType: 'instruction' | 'code' | 'quiz' | 'validation' | 'explanation';
  title: string;
  templateContent: any;
  aiPrompt: string;
  validationRules?: any;
  codeTemplate?: string;
  expectedOutput?: string;
  hints: string[];
  orderIndex: number;
  estimatedDuration: number; // minutes
}

export interface StepGenerationResult {
  steps: GeneratedStep[];
  moduleMetadata: {
    topic: string;
    totalSteps: number;
    estimatedTotalTime: number;
    difficultyProgression: number[];
    qualityScore: number;
  };
  generationMetrics: {
    generationTimeMs: number;
    tokenUsage: any;
    model: string;
    prompts: Record<string, string>;
  };
}

// Step template definitions
interface StepTemplate {
  id: string;
  stepType: string;
  subjectArea: string;
  difficultyLevel: number;
  structure: any;
  validationPattern: any;
}

class StepGeneratorService {
  private openai: OpenAI | null;
  private stepTemplates: Map<string, StepTemplate> = new Map();

  constructor() {
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'demo-key-placeholder') {
      logger.warn('OpenAI API key not configured - using mock step generation');
      this.openai = null;
    } else {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        timeout: 120000, // 2 minutes timeout
      });
    }
    
    this.loadStepTemplates();
  }

  /**
   * Generate a complete sequence of steps for a learning module
   */
  async generateStepSequence(request: StepGenerationRequest): Promise<StepGenerationResult> {
    const startTime = Date.now();
    
    try {
      logger.info('Starting step sequence generation', {
        topic: request.topic,
        stepCount: request.stepCount,
        difficultyLevel: request.difficultyLevel,
        subjectArea: request.subjectArea
      });

      // Use mock generation if OpenAI is not configured
      if (!this.openai) {
        return this.generateMockStepSequence(request);
      }

      // Step 1: Generate the overall lesson plan
      const lessonPlan = await this.generateLessonPlan(request);
      
      // Step 2: Generate individual steps based on the plan
      const steps: GeneratedStep[] = [];
      const prompts: Record<string, string> = {};
      let totalTokenUsage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

      for (let i = 0; i < request.stepCount; i++) {
        const stepRequest = {
          ...request,
          stepNumber: i + 1,
          lessonPlan,
          previousSteps: steps.slice(0, i)
        };

        const step = await this.generateSingleStep(stepRequest);
        steps.push(step);
        prompts[`step_${i + 1}`] = step.aiPrompt;
      }

      // Step 3: Calculate quality metrics
      const qualityScore = this.calculateQualityScore(steps, request);
      
      // Step 4: Optimize step sequence
      const optimizedSteps = this.optimizeStepSequence(steps);

      const generationTime = Date.now() - startTime;

      logger.info('Step sequence generation completed', {
        topic: request.topic,
        stepsGenerated: optimizedSteps.length,
        generationTime,
        qualityScore
      });

      return {
        steps: optimizedSteps,
        moduleMetadata: {
          topic: request.topic,
          totalSteps: optimizedSteps.length,
          estimatedTotalTime: optimizedSteps.reduce((sum, step) => sum + step.estimatedDuration, 0),
          difficultyProgression: this.calculateDifficultyProgression(optimizedSteps),
          qualityScore
        },
        generationMetrics: {
          generationTimeMs: generationTime,
          tokenUsage: totalTokenUsage,
          model: process.env.OPENAI_MODEL || 'gpt-4',
          prompts
        }
      };

    } catch (error) {
      const err = error as Error;
      const generationTime = Date.now() - startTime;

      logger.error('Step sequence generation failed', {
        error: err.message,
        stack: err.stack,
        request,
        generationTime
      });

      captureError(err, {
        context: 'step_sequence_generation',
        request
      });

      throw new Error(`Failed to generate step sequence: ${err.message}`);
    }
  }

  /**
   * Generate lesson plan structure before creating individual steps
   */
  private async generateLessonPlan(request: StepGenerationRequest): Promise<any> {
    const systemPrompt = `You are an expert curriculum designer creating step-by-step lesson plans. 
    Create a detailed learning progression that breaks down complex topics into digestible steps.
    Focus on scaffolding knowledge and ensuring each step builds naturally on the previous ones.`;

    const userPrompt = `
Create a detailed lesson plan for: "${request.topic}"

Requirements:
- Target audience: ${request.targetAudience || 'beginners'}
- Difficulty level: ${request.difficultyLevel}/5
- Subject area: ${request.subjectArea}
- Number of steps: ${request.stepCount}
- Learning objectives: ${request.learningObjectives.join(', ')}
${request.prerequisites ? `- Prerequisites: ${request.prerequisites.join(', ')}` : ''}

Return a JSON object with:
{
  "overallStructure": "Brief description of the lesson flow",
  "stepTypes": ["instruction", "code", "quiz", "validation", "explanation"],
  "keyMilestones": ["List of major learning checkpoints"],
  "difficultyProgression": [1, 1, 2, 2, 3, ...], // Array of difficulty for each step
  "coreConceptFlow": ["concept1", "concept2", ...],
  "practiceOpportunities": ["List of hands-on activities"],
  "assessmentPoints": ["Where to check understanding"]
}`;

    if (!this.openai) {
      return this.getMockLessonPlan(request);
    }

    const completion = await this.openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 1500,
    });

    const response = completion.choices[0]?.message?.content;
    if (!response) {
      throw new Error('No lesson plan received from OpenAI');
    }

    try {
      return JSON.parse(response);
    } catch {
      // If JSON parsing fails, create a basic structure from the text
      return this.createBasicLessonPlan(request, response);
    }
  }

  /**
   * Generate a single step in the sequence
   */
  private async generateSingleStep(stepRequest: any): Promise<GeneratedStep> {
    const { stepNumber, lessonPlan, previousSteps, topic, subjectArea, difficultyLevel } = stepRequest;
    
    // Determine step type based on lesson plan and position
    const stepType = this.determineStepType(stepNumber, lessonPlan, previousSteps);
    
    // Get appropriate template for this step type and subject
    const template = this.getStepTemplate(stepType, subjectArea, difficultyLevel);
    
    // Generate step-specific content
    const stepContent = await this.generateStepContent(stepRequest, stepType, template);
    
    return {
      stepNumber,
      stepType: stepType as 'instruction' | 'code' | 'quiz' | 'validation' | 'explanation',
      title: stepContent.title,
      templateContent: stepContent.templateContent,
      aiPrompt: stepContent.aiPrompt,
      validationRules: stepContent.validationRules,
      codeTemplate: stepContent.codeTemplate,
      expectedOutput: stepContent.expectedOutput,
      hints: stepContent.hints,
      orderIndex: stepNumber,
      estimatedDuration: this.estimateStepDuration(stepType, difficultyLevel)
    };
  }

  /**
   * Generate content for a specific step
   */
  private async generateStepContent(stepRequest: any, stepType: string, template: StepTemplate): Promise<any> {
    const systemPrompt = this.buildStepSystemPrompt(stepType);
    const userPrompt = this.buildStepUserPrompt(stepRequest, stepType, template);

    if (!this.openai) {
      return this.getMockStepContent(stepRequest, stepType);
    }

    const completion = await this.openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.8,
      max_tokens: 1200,
    });

    const response = completion.choices[0]?.message?.content;
    if (!response) {
      throw new Error('No step content received from OpenAI');
    }

    try {
      const parsed = JSON.parse(response);
      return {
        title: parsed.title,
        templateContent: parsed.templateContent,
        aiPrompt: this.createAIPrompt(stepRequest, stepType, parsed),
        validationRules: parsed.validationRules,
        codeTemplate: parsed.codeTemplate,
        expectedOutput: parsed.expectedOutput,
        hints: parsed.hints || []
      };
    } catch {
      // Fallback if JSON parsing fails
      return this.createFallbackStepContent(stepRequest, stepType, response);
    }
  }

  /**
   * Load step templates from database
   */
  private async loadStepTemplates(): Promise<void> {
    try {
      const query = 'SELECT * FROM step_templates WHERE is_active = true ORDER BY usage_count DESC';
      const result = await pool.query(query);
      
      result.rows.forEach((row) => {
        const template: StepTemplate = {
          id: row.uuid,
          stepType: row.step_type,
          subjectArea: row.subject_area,
          difficultyLevel: row.difficulty_level,
          structure: row.template_structure,
          validationPattern: row.validation_pattern
        };
        
        const key = `${row.step_type}_${row.subject_area}_${row.difficulty_level}`;
        this.stepTemplates.set(key, template);
      });

      logger.info('Step templates loaded', { count: this.stepTemplates.size });
    } catch (error) {
      logger.warn('Failed to load step templates, using defaults', { 
        error: (error as Error).message 
      });
      this.createDefaultTemplates();
    }
  }

  /**
   * Create default templates if database loading fails
   */
  private createDefaultTemplates(): void {
    const defaultTemplates = [
      {
        id: 'instruction_javascript_1',
        stepType: 'instruction',
        subjectArea: 'javascript',
        difficultyLevel: 1,
        structure: {
          format: 'explanation_with_examples',
          sections: ['concept', 'why_important', 'simple_example'],
          duration: 5
        },
        validationPattern: {}
      },
      {
        id: 'code_javascript_1',
        stepType: 'code',
        subjectArea: 'javascript',
        difficultyLevel: 1,
        structure: {
          format: 'guided_coding',
          sections: ['setup', 'implementation', 'testing'],
          duration: 10
        },
        validationPattern: {
          type: 'contains',
          required_elements: ['variable', 'function', 'console.log']
        }
      }
    ];

    defaultTemplates.forEach(template => {
      const key = `${template.stepType}_${template.subjectArea}_${template.difficultyLevel}`;
      this.stepTemplates.set(key, template as StepTemplate);
    });
  }

  /**
   * Determine the appropriate step type based on lesson plan and position
   */
  private determineStepType(stepNumber: number, lessonPlan: any, previousSteps: GeneratedStep[]): string {
    // First step is typically an instruction
    if (stepNumber === 1) return 'instruction';
    
    // Use lesson plan if available
    if (lessonPlan?.stepTypes && lessonPlan.stepTypes[stepNumber - 1]) {
      return lessonPlan.stepTypes[stepNumber - 1];
    }

    // Pattern-based determination
    const patterns = ['instruction', 'code', 'explanation', 'code', 'quiz'];
    return patterns[(stepNumber - 1) % patterns.length];
  }

  /**
   * Get the most appropriate template for step type and subject
   */
  private getStepTemplate(stepType: string, subjectArea: string, difficultyLevel: number): StepTemplate {
    // Try exact match first
    let key = `${stepType}_${subjectArea}_${difficultyLevel}`;
    let template = this.stepTemplates.get(key);
    
    if (template) return template;

    // Try with default difficulty
    key = `${stepType}_${subjectArea}_1`;
    template = this.stepTemplates.get(key);
    
    if (template) return template;

    // Return basic fallback template
    return {
      id: 'fallback',
      stepType,
      subjectArea,
      difficultyLevel,
      structure: { format: 'basic', duration: 5 },
      validationPattern: {}
    };
  }

  /**
   * Build system prompt for step content generation
   */
  private buildStepSystemPrompt(stepType: string): string {
    const basePrompt = `You are an expert programming instructor creating interactive step-by-step lessons. Create engaging, clear, and educational content that builds knowledge progressively.`;

    const typePrompts = {
      instruction: `Focus on clear explanations with examples. Break complex concepts into digestible pieces.`,
      code: `Create hands-on coding exercises with templates, clear instructions, and proper validation.`,
      quiz: `Design questions that test understanding and reinforce learning objectives.`,
      validation: `Create comprehensive validation rules that check both syntax and logic.`,
      explanation: `Provide detailed explanations that connect concepts to real-world applications.`
    };

    return `${basePrompt}\n\n${typePrompts[stepType as keyof typeof typePrompts] || typePrompts.instruction}

Return a JSON object with:
{
  "title": "Clear, descriptive step title",
  "templateContent": {
    "mainContent": "Primary instructional content",
    "examples": ["Relevant code or concept examples"],
    "keyPoints": ["Important takeaways"],
    "nextStepPreview": "Brief preview of what comes next"
  },
  "validationRules": {...}, // For code steps
  "codeTemplate": "...", // Starting code for coding steps
  "expectedOutput": "...", // Expected result
  "hints": ["Progressive hints to help struggling learners"]
}`;
  }

  /**
   * Build user prompt for step content generation
   */
  private buildStepUserPrompt(stepRequest: any, stepType: string, template: StepTemplate): string {
    const { stepNumber, topic, lessonPlan, previousSteps, subjectArea, difficultyLevel } = stepRequest;

    return `
Generate step ${stepNumber} content for: "${topic}"

Context:
- Step type: ${stepType}
- Subject: ${subjectArea}
- Difficulty: ${difficultyLevel}/5
- Lesson structure: ${JSON.stringify(lessonPlan?.overallStructure || 'Progressive learning')}
- Previous steps completed: ${previousSteps.length}

Template structure: ${JSON.stringify(template.structure)}

Requirements:
- Build naturally on previous steps
- Maintain appropriate difficulty level
- Include clear, actionable instructions
- Provide helpful hints for common struggles
- Ensure content aligns with overall learning objectives

Generate comprehensive content for this step.`;
  }

  /**
   * Create AI prompt for dynamic content generation during lesson execution
   */
  private createAIPrompt(stepRequest: any, stepType: string, generatedContent: any): string {
    return `Generate contextual instruction for step ${stepRequest.stepNumber} on "${stepRequest.topic}".
    
Step type: ${stepType}
Base content: ${JSON.stringify(generatedContent.templateContent)}
User context: {{userProgress}}
Previous attempts: {{attempts}}
Current code: {{userCode}}

Adapt the instruction based on user progress and provide encouraging, specific guidance.`;
  }

  /**
   * Calculate quality score for generated steps
   */
  private calculateQualityScore(steps: GeneratedStep[], request: StepGenerationRequest): number {
    let score = 0;
    let factors = 0;

    // Check step progression
    if (this.hasGoodProgression(steps)) {
      score += 0.25;
    }
    factors++;

    // Check content completeness
    const completeness = this.assessContentCompleteness(steps);
    score += completeness * 0.25;
    factors++;

    // Check difficulty appropriateness
    const difficultyScore = this.assessDifficultyAppropriate(steps, request.difficultyLevel);
    score += difficultyScore * 0.25;
    factors++;

    // Check alignment with objectives
    const alignmentScore = this.assessObjectiveAlignment(steps, request.learningObjectives);
    score += alignmentScore * 0.25;
    factors++;

    return Math.round((score / factors) * 100) / 100;
  }

  /**
   * Helper methods for quality assessment
   */
  private hasGoodProgression(steps: GeneratedStep[]): boolean {
    // Check if steps build on each other logically
    for (let i = 1; i < steps.length; i++) {
      const prev = steps[i - 1];
      const curr = steps[i];
      
      // Basic progression checks
      if (curr.stepType === 'instruction' && prev.stepType === 'instruction') {
        // Too many consecutive instructions might indicate poor progression
        if (i > 1 && steps[i - 2].stepType === 'instruction') {
          return false;
        }
      }
    }
    return true;
  }

  private assessContentCompleteness(steps: GeneratedStep[]): number {
    let score = 0;
    let total = steps.length;

    steps.forEach(step => {
      let stepScore = 0;
      
      if (step.title && step.title.length > 10) stepScore += 0.2;
      if (step.templateContent && Object.keys(step.templateContent).length > 2) stepScore += 0.3;
      if (step.hints && step.hints.length > 0) stepScore += 0.2;
      if (step.aiPrompt && step.aiPrompt.length > 50) stepScore += 0.3;
      
      score += stepScore;
    });

    return score / total;
  }

  private assessDifficultyAppropriate(steps: GeneratedStep[], targetDifficulty: number): number {
    // This would analyze if the content matches the target difficulty
    // For now, return a reasonable default
    return 0.8;
  }

  private assessObjectiveAlignment(steps: GeneratedStep[], objectives: string[]): number {
    // This would check if steps address the learning objectives
    // For now, return a reasonable default
    return 0.8;
  }

  /**
   * Optimize step sequence for better learning flow
   */
  private optimizeStepSequence(steps: GeneratedStep[]): GeneratedStep[] {
    // For now, return steps as-is
    // Future: implement intelligent reordering based on dependency analysis
    return steps.map((step, index) => ({
      ...step,
      orderIndex: index + 1
    }));
  }

  /**
   * Calculate difficulty progression across steps
   */
  private calculateDifficultyProgression(steps: GeneratedStep[]): number[] {
    return steps.map((_, index) => {
      const baseLevel = 1;
      const increment = Math.floor(index / 2) * 0.5;
      return Math.min(5, baseLevel + increment);
    });
  }

  /**
   * Estimate duration for a step based on type and difficulty
   */
  private estimateStepDuration(stepType: string, difficultyLevel: number): number {
    const baseDurations = {
      instruction: 3,
      code: 8,
      quiz: 2,
      validation: 1,
      explanation: 4
    };

    const base = baseDurations[stepType as keyof typeof baseDurations] || 5;
    const multiplier = 1 + (difficultyLevel - 1) * 0.3;
    
    return Math.round(base * multiplier);
  }

  /**
   * Mock generation methods for when OpenAI is not available
   */
  private generateMockStepSequence(request: StepGenerationRequest): StepGenerationResult {
    const steps: GeneratedStep[] = [];
    
    for (let i = 1; i <= request.stepCount; i++) {
      const stepType = ['instruction', 'code', 'explanation', 'code', 'quiz'][(i - 1) % 5] as any;
      
      steps.push({
        stepNumber: i,
        stepType,
        title: `Step ${i}: ${request.topic} - ${stepType}`,
        templateContent: {
          mainContent: `Mock content for step ${i} on ${request.topic}`,
          examples: [`Example for step ${i}`],
          keyPoints: [`Key point ${i}`],
          nextStepPreview: i < request.stepCount ? `Next: Step ${i + 1}` : 'Course complete!'
        },
        aiPrompt: `Generate instruction for step ${i} on ${request.topic}. Context: {{userProgress}}`,
        validationRules: stepType === 'code' ? { type: 'contains', patterns: ['function', 'return'] } : undefined,
        codeTemplate: stepType === 'code' ? `// Step ${i} code template\nfunction example() {\n  // Your code here\n}` : undefined,
        expectedOutput: stepType === 'code' ? 'Function should return expected result' : undefined,
        hints: [`Hint 1 for step ${i}`, `Hint 2 for step ${i}`],
        orderIndex: i,
        estimatedDuration: this.estimateStepDuration(stepType, request.difficultyLevel)
      });
    }

    return {
      steps,
      moduleMetadata: {
        topic: request.topic,
        totalSteps: steps.length,
        estimatedTotalTime: steps.reduce((sum, step) => sum + step.estimatedDuration, 0),
        difficultyProgression: this.calculateDifficultyProgression(steps),
        qualityScore: 0.85
      },
      generationMetrics: {
        generationTimeMs: 1500,
        tokenUsage: { prompt_tokens: 1000, completion_tokens: 2000, total_tokens: 3000 },
        model: 'mock-model',
        prompts: { mock: 'Mock generation used - OpenAI API not configured' }
      }
    };
  }

  private getMockLessonPlan(request: StepGenerationRequest): any {
    return {
      overallStructure: `Progressive introduction to ${request.topic}`,
      stepTypes: Array.from({ length: request.stepCount }, (_, i) => 
        ['instruction', 'code', 'explanation', 'code', 'quiz'][i % 5]
      ),
      keyMilestones: [`Understand ${request.topic} basics`, `Practice implementation`, `Master core concepts`],
      difficultyProgression: Array.from({ length: request.stepCount }, (_, i) => 
        Math.min(5, 1 + Math.floor(i / 2))
      ),
      coreConceptFlow: request.learningObjectives,
      practiceOpportunities: ['Hands-on coding', 'Interactive exercises'],
      assessmentPoints: ['Mid-lesson quiz', 'Final project']
    };
  }

  private getMockStepContent(stepRequest: any, stepType: string): any {
    return {
      title: `${stepType} Step: ${stepRequest.topic}`,
      templateContent: {
        mainContent: `Mock ${stepType} content for ${stepRequest.topic}`,
        examples: [`Mock example`],
        keyPoints: [`Mock key point`],
        nextStepPreview: 'Next step preview'
      },
      validationRules: stepType === 'code' ? { type: 'contains', patterns: ['function'] } : {},
      codeTemplate: stepType === 'code' ? '// Mock code template' : undefined,
      expectedOutput: stepType === 'code' ? 'Mock expected output' : undefined,
      hints: ['Mock hint 1', 'Mock hint 2']
    };
  }

  private createBasicLessonPlan(request: StepGenerationRequest, response: string): any {
    return {
      overallStructure: response.substring(0, 200),
      stepTypes: Array.from({ length: request.stepCount }, (_, i) => 
        ['instruction', 'code', 'explanation', 'quiz'][i % 4]
      ),
      keyMilestones: request.learningObjectives,
      difficultyProgression: Array.from({ length: request.stepCount }, (_, i) => 
        Math.min(5, 1 + Math.floor(i / 2))
      )
    };
  }

  private createFallbackStepContent(stepRequest: any, stepType: string, response: string): any {
    return {
      title: `Step ${stepRequest.stepNumber}: ${stepRequest.topic}`,
      templateContent: {
        mainContent: response,
        examples: [],
        keyPoints: [],
        nextStepPreview: ''
      },
      validationRules: {},
      codeTemplate: undefined,
      expectedOutput: undefined,
      hints: []
    };
  }
}

export default new StepGeneratorService();