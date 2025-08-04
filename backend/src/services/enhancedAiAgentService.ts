import OpenAI from 'openai';
import { pool } from '../config/database';
import logger from '../config/logger';
import { captureError } from '../config/sentry';
import aiAgentService from './aiAgentService';

// Enhanced interfaces for AI-generated content support
interface EnhancedStepContext {
  lessonTitle: string;
  stepNumber: number;
  stepType: 'instruction' | 'code' | 'quiz' | 'validation' | 'explanation';
  userProgress: {
    completedSteps: number[];
    currentStep: number;
    hintsUsed: number;
    attempts: number;
  };
  templateContent: any;
  userCode?: string;
  lastError?: string;
  // New fields for AI-generated content
  isAIGenerated?: boolean;
  generatedPrompt?: string;
  originalObjectives?: string[];
  adaptiveHints?: string[];
  qualityScore?: number;
}

interface EnhancedAgentResponse {
  instruction: string;
  hints?: string[];
  encouragement?: string;
  codeHighlights?: number[];
  nextAction?: 'continue' | 'retry' | 'advance' | 'help';
  // Enhanced features
  adaptiveContent?: boolean;
  personalizedElements?: string[];
  qualityIndicators?: {
    contentRelevance: number;
    difficultyAlignment: number;
    engagementLevel: number;
  };
}

class EnhancedAIAgentService {
  private openai: OpenAI | null;
  private baseService: typeof aiAgentService;

  constructor() {
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'demo-key-placeholder') {
      logger.warn('OpenAI API key not configured - using enhanced mock responses');
      this.openai = null;
    } else {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        timeout: 120000, // 2 minutes timeout
      });
    }
    
    this.baseService = aiAgentService;
  }

  /**
   * Generate enhanced step instruction with AI-generated content support
   */
  async generateEnhancedStepInstruction(context: EnhancedStepContext): Promise<EnhancedAgentResponse> {
    const startTime = Date.now();
    
    try {
      logger.info('Generating enhanced step instruction', {
        lessonTitle: context.lessonTitle,
        stepNumber: context.stepNumber,
        stepType: context.stepType,
        isAIGenerated: context.isAIGenerated
      });

      // Check if this is AI-generated content
      if (context.isAIGenerated && context.generatedPrompt) {
        return await this.generateAdaptiveInstruction(context);
      } else {
        // Fall back to standard AI agent service for non-AI-generated content
        const baseResponse = await this.baseService.generateStepInstruction({
          lessonTitle: context.lessonTitle,
          stepNumber: context.stepNumber,
          stepType: context.stepType,
          userProgress: context.userProgress,
          templateContent: context.templateContent,
          userCode: context.userCode,
          lastError: context.lastError
        });

        return this.enhanceBaseResponse(baseResponse, context);
      }

    } catch (error) {
      const err = error as Error;
      const generationTime = Date.now() - startTime;

      logger.error('Enhanced instruction generation failed', {
        error: err.message,
        stack: err.stack,
        context: context,
        generationTime
      });

      captureError(err, {
        context: 'enhanced_ai_agent_instruction_generation',
        stepContext: context
      });

      // Return fallback instruction
      return this.getEnhancedFallbackInstruction(context);
    }
  }

  /**
   * Generate adaptive instruction for AI-generated content
   */
  private async generateAdaptiveInstruction(context: EnhancedStepContext): Promise<EnhancedAgentResponse> {
    if (!this.openai) {
      return this.getEnhancedMockResponse(context);
    }

    const systemPrompt = this.buildAdaptiveSystemPrompt(context);
    const userPrompt = await this.buildAdaptiveUserPrompt(context);

    const completion = await this.openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 1200,
    });

    const response = completion.choices[0]?.message?.content;
    if (!response) {
      throw new Error('No response received from OpenAI');
    }

    return this.parseEnhancedResponse(response, context);
  }

  /**
   * Build system prompt for adaptive instruction generation
   */
  private buildAdaptiveSystemPrompt(context: EnhancedStepContext): string {
    const basePrompt = `You are an advanced AI tutoring agent that adapts to AI-generated educational content. Your role is to provide personalized, contextual instruction that builds on pre-generated lesson templates.`;

    const contextualPrompts = {
      instruction: `Focus on personalizing the instruction based on user progress. Make abstract concepts concrete and relatable.`,
      code: `Provide adaptive coding guidance that adjusts to user's skill level and previous attempts. Offer scaffolded support.`,
      quiz: `Create engaging questions that adapt to user understanding. Provide immediate, constructive feedback.`,
      validation: `Offer personalized feedback on user work. Celebrate successes and provide specific guidance for improvements.`,
      explanation: `Break down complex concepts with adaptive explanations. Use analogies and examples that match user's demonstrated understanding.`
    };

    const adaptiveInstructions = `
Key Adaptive Features:
- Analyze user progress patterns to adjust difficulty and pacing
- Provide personalized encouragement based on user struggles and successes
- Adapt content presentation style to user's demonstrated preferences
- Offer progressive hints that build on previous learning
- Maintain engagement through varied interaction styles

Response Format (JSON):
{
  "instruction": "Main adaptive instruction text",
  "hints": ["Progressive hints based on user patterns"],
  "encouragement": "Personalized motivational message",
  "codeHighlights": [line numbers if applicable],
  "nextAction": "continue|retry|advance|help",
  "adaptiveContent": true,
  "personalizedElements": ["List of personalized aspects"],
  "qualityIndicators": {
    "contentRelevance": 0.0-1.0,
    "difficultyAlignment": 0.0-1.0,
    "engagementLevel": 0.0-1.0
  }
}`;

    return `${basePrompt}\n\n${contextualPrompts[context.stepType as keyof typeof contextualPrompts]}\n\n${adaptiveInstructions}`;
  }

  /**
   * Build user prompt with enhanced context
   */
  private async buildAdaptiveUserPrompt(context: EnhancedStepContext): Promise<string> {
    // Get user's historical performance for personalization
    const userHistory = await this.getUserLearningHistory(context);
    
    return `
Lesson: "${context.lessonTitle}"
Step: ${context.stepNumber} (${context.stepType})
AI-Generated Base Template: ${JSON.stringify(context.templateContent, null, 2)}
Generated Prompt Template: ${context.generatedPrompt}

User Context:
- Progress: ${context.userProgress.completedSteps.length} steps completed
- Current attempt: ${context.userProgress.attempts}
- Hints used: ${context.userProgress.hintsUsed}
- Learning objectives: ${context.originalObjectives?.join(', ') || 'Not specified'}
- Content quality score: ${context.qualityScore || 'Not assessed'}

${context.userCode ? `Current User Code:\n${context.userCode}` : ''}
${context.lastError ? `Last Error: ${context.lastError}` : ''}

User Learning History:
${JSON.stringify(userHistory, null, 2)}

Generate an adaptive instruction that:
1. Builds on the AI-generated template content
2. Personalizes based on user's progress and history
3. Adjusts difficulty to user's demonstrated skill level
4. Provides contextual encouragement and guidance
5. Maintains engagement through varied presentation

Focus on making the AI-generated content feel natural and responsive to this specific user's needs.
`;
  }

  /**
   * Get user's learning history for personalization
   */
  private async getUserLearningHistory(context: EnhancedStepContext): Promise<any> {
    try {
      // This would typically get from a user session or request context
      // For now, return mock history
      return {
        preferredLearningStyle: 'hands-on',
        averageAttempts: 2.3,
        strongTopics: ['variables', 'functions'],
        challengingTopics: ['loops', 'objects'],
        engagementPattern: 'high_morning_low_afternoon',
        lastActive: new Date().toISOString()
      };
    } catch (error) {
      logger.warn('Failed to get user learning history', {
        error: (error as Error).message
      });
      return {};
    }
  }

  /**
   * Parse enhanced AI response
   */
  private parseEnhancedResponse(response: string, context: EnhancedStepContext): EnhancedAgentResponse {
    try {
      const parsed = JSON.parse(response);
      return {
        instruction: parsed.instruction,
        hints: parsed.hints,
        encouragement: parsed.encouragement,
        codeHighlights: parsed.codeHighlights,
        nextAction: parsed.nextAction || 'continue',
        adaptiveContent: parsed.adaptiveContent || true,
        personalizedElements: parsed.personalizedElements || [],
        qualityIndicators: parsed.qualityIndicators || {
          contentRelevance: 0.8,
          difficultyAlignment: 0.8,
          engagementLevel: 0.8
        }
      };
    } catch {
      // If JSON parsing fails, create enhanced response from text
      return {
        instruction: response.trim(),
        nextAction: 'continue',
        adaptiveContent: true,
        personalizedElements: ['AI-adapted content'],
        qualityIndicators: {
          contentRelevance: 0.7,
          difficultyAlignment: 0.7,
          engagementLevel: 0.7
        }
      };
    }
  }

  /**
   * Enhance base response from standard AI agent service
   */
  private enhanceBaseResponse(
    baseResponse: any, 
    context: EnhancedStepContext
  ): EnhancedAgentResponse {
    return {
      ...baseResponse,
      adaptiveContent: false,
      personalizedElements: ['Standard AI response'],
      qualityIndicators: {
        contentRelevance: 0.8,
        difficultyAlignment: 0.8,
        engagementLevel: 0.7
      }
    };
  }

  /**
   * Get enhanced mock response for AI-generated content
   */
  private getEnhancedMockResponse(context: EnhancedStepContext): EnhancedAgentResponse {
    const stepNumber = context.stepNumber;
    const responses: Record<number, {
      instruction: string;
      encouragement: string;
      personalizedElements: string[];
      hints?: string[];
      codeHighlights?: number[];
    }> = {
      1: {
        instruction: `Welcome to your AI-generated lesson on ${context.lessonTitle}! This content has been specifically created to match your learning objectives. Let's start with the fundamentals and build your understanding step by step.`,
        encouragement: "You're beginning a personalized learning journey!",
        personalizedElements: ['AI-generated content', 'Adaptive pacing', 'Personalized objectives']
      },
      2: {
        instruction: `Great progress! Now we're moving to the next concept. Based on your performance so far, this step has been tailored to your learning pace. ${context.templateContent?.mainContent || 'Let\'s continue building your skills.'}`,
        hints: ['Take your time to understand each concept', 'Ask for help if you need it', 'Practice makes perfect'],
        encouragement: "You're building real expertise!",
        personalizedElements: ['Progress-based adaptation', 'Tailored difficulty', 'Contextual hints']
      },
      3: {
        instruction: `Excellent work! You're now ready for hands-on practice. This coding exercise has been generated specifically for your learning goals. ${context.templateContent?.mainContent || 'Let\'s put theory into practice.'}`,
        hints: ['Read the requirements carefully', 'Start with the basic structure', 'Test your code frequently'],
        encouragement: "Coding is where the real learning happens!",
        codeHighlights: [1, 5, 10],
        personalizedElements: ['Goal-oriented exercises', 'Adaptive code templates', 'Progressive challenges']
      }
    };

    const response = responses[stepNumber as keyof typeof responses] || responses[2];

    return {
      instruction: response.instruction,
      hints: response.hints || [],
      encouragement: response.encouragement,
      codeHighlights: response.codeHighlights || [],
      nextAction: 'continue',
      adaptiveContent: true,
      personalizedElements: response.personalizedElements,
      qualityIndicators: {
        contentRelevance: 0.9,
        difficultyAlignment: 0.85,
        engagementLevel: 0.9
      }
    };
  }

  /**
   * Get enhanced fallback instruction
   */
  private getEnhancedFallbackInstruction(context: EnhancedStepContext): EnhancedAgentResponse {
    const fallbacks = {
      instruction: "Let's work through this step together. The content has been designed to build your understanding progressively.",
      code: "Time to apply what you've learned! This coding exercise will help reinforce the concepts.",
      quiz: "Let's check your understanding with this question. Take your time to think through it.",
      validation: "Great job completing that step! Let's review your work and see how you did.",
      explanation: "This concept is important for your overall understanding. Let's break it down together."
    };

    return {
      instruction: fallbacks[context.stepType as keyof typeof fallbacks] || fallbacks.instruction,
      nextAction: 'continue',
      adaptiveContent: context.isAIGenerated || false,
      personalizedElements: ['Fallback content'],
      qualityIndicators: {
        contentRelevance: 0.6,
        difficultyAlignment: 0.6,
        engagementLevel: 0.6
      }
    };
  }

  /**
   * Get lesson step data with AI-generated metadata
   */
  async getLessonStepData(lessonId: number, stepNumber: number): Promise<EnhancedStepContext | null> {
    try {
      const query = `
        SELECT 
          ls.*,
          l.title as lesson_title,
          agm.generation_topic,
          agm.learning_objectives,
          agm.quality_score,
          agm.generation_prompts
        FROM lesson_steps ls
        JOIN lessons l ON ls.lesson_id = l.id
        LEFT JOIN ai_generated_modules agm ON l.id = agm.lesson_id
        WHERE ls.lesson_id = $1 AND ls.step_number = $2
      `;

      const result = await pool.query(query, [lessonId, stepNumber]);
      
      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      const isAIGenerated = !!row.generation_topic;

      return {
        lessonTitle: row.lesson_title,
        stepNumber: row.step_number,
        stepType: row.step_type,
        userProgress: {
          completedSteps: [],
          currentStep: stepNumber,
          hintsUsed: 0,
          attempts: 0
        },
        templateContent: row.template_content,
        isAIGenerated,
        generatedPrompt: row.ai_prompt,
        originalObjectives: row.learning_objectives,
        adaptiveHints: row.hints ? JSON.parse(row.hints) : [],
        qualityScore: row.quality_score
      };

    } catch (error) {
      logger.error('Failed to get lesson step data', {
        error: (error as Error).message,
        lessonId,
        stepNumber
      });
      return null;
    }
  }

  /**
   * Generate personalized hint based on user struggle patterns
   */
  async generatePersonalizedHint(
    context: EnhancedStepContext, 
    userStruggle: string,
    previousHints: string[]
  ): Promise<string> {
    try {
      if (!this.openai) {
        return this.getPersonalizedMockHint(context, userStruggle);
      }

      const systemPrompt = `You are an adaptive tutoring agent providing personalized hints. Consider the user's learning history, previous attempts, and current struggle to provide the most helpful guidance.`;

      const userPrompt = `
Lesson: ${context.lessonTitle}
Step: ${context.stepNumber} (${context.stepType})
User's current struggle: ${userStruggle}
Previous hints provided: ${previousHints.join(', ')}
User's attempts: ${context.userProgress.attempts}
Is AI-generated content: ${context.isAIGenerated}
Quality score: ${context.qualityScore}

${context.userCode ? `Current code: ${context.userCode}` : ''}

Provide a personalized hint that:
1. Addresses the specific struggle
2. Builds on previous hints without repeating them
3. Adjusts to the user's demonstrated skill level
4. Provides actionable guidance
5. Maintains encouragement and motivation

Keep the hint concise but specific.
`;

      const completion = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.8,
        max_tokens: 300,
      });

      return completion.choices[0]?.message?.content || this.getPersonalizedMockHint(context, userStruggle);

    } catch (error) {
      logger.error('Failed to generate personalized hint', {
        error: (error as Error).message,
        context: context,
        userStruggle
      });

      return this.getPersonalizedMockHint(context, userStruggle);
    }
  }

  /**
   * Get personalized mock hint
   */
  private getPersonalizedMockHint(context: EnhancedStepContext, userStruggle: string): string {
    const hintTemplates = {
      code: [
        "Let's break this down step by step. Start with the basic structure you learned earlier.",
        "Remember the pattern from the previous example - try applying it here.",
        "Check the syntax carefully. Small details matter in programming!",
        "Think about what each part of the code should accomplish before writing it."
      ],
      quiz: [
        "Take a moment to review the key concepts from this lesson.",
        "Think about the examples we've covered - how do they relate to this question?",
        "Consider each option carefully and eliminate the ones that don't make sense.",
        "Remember the main learning objective for this step."
      ],
      instruction: [
        "Focus on the main concept being introduced here.",
        "Think about how this connects to what you already know.",
        "Take notes on the key points as you read through this.",
        "Ask yourself how you might use this in a real project."
      ]
    };

    const hints = hintTemplates[context.stepType as keyof typeof hintTemplates] || hintTemplates.instruction;
    const baseHint = hints[context.userProgress.attempts % hints.length];

    if (context.isAIGenerated) {
      return `${baseHint} This content was specifically generated for your learning goals, so trust the process!`;
    }

    return baseHint;
  }

  /**
   * Log interaction for learning analytics
   */
  async logInteraction(
    context: EnhancedStepContext,
    interactionType: string,
    response: EnhancedAgentResponse
  ): Promise<void> {
    try {
      // Store interaction data for learning analytics
      const interactionData = {
        timestamp: new Date().toISOString(),
        lessonTitle: context.lessonTitle,
        stepNumber: context.stepNumber,
        stepType: context.stepType,
        interactionType,
        isAIGenerated: context.isAIGenerated,
        qualityScore: context.qualityScore,
        userProgress: context.userProgress,
        responseQuality: response.qualityIndicators,
        adaptiveContent: response.adaptiveContent
      };

      logger.info('AI agent interaction logged', interactionData);

      // In a full implementation, this would be stored in an analytics database
      // For now, we just log it for monitoring purposes

    } catch (error) {
      logger.warn('Failed to log AI agent interaction', {
        error: (error as Error).message
      });
    }
  }
}

export default new EnhancedAIAgentService();