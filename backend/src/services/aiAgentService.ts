import OpenAI from 'openai';
import logger from '../config/logger';
import { captureError } from '../config/sentry';

interface StepContext {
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
}

interface AgentResponse {
  instruction: string;
  hints?: string[];
  encouragement?: string;
  codeHighlights?: number[]; // Line numbers to highlight
  nextAction?: 'continue' | 'retry' | 'advance' | 'help';
}

class AIAgentService {
  private openai: OpenAI | null;

  constructor() {
    if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'demo-key-placeholder') {
      logger.warn('OpenAI API key not configured - using mock responses for demo');
      this.openai = null;
    } else {
      this.openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        timeout: 120000, // 2 minutes timeout
      });
    }
  }

  /**
   * Generate step instruction using AI based on context
   */
  async generateStepInstruction(context: StepContext): Promise<AgentResponse> {
    const startTime = Date.now();
    
    try {
      // Use mock responses if OpenAI is not configured
      if (!this.openai) {
        return this.getMockResponse(context);
      }
      
      const systemPrompt = this.buildSystemPrompt(context.stepType);
      const userPrompt = this.buildUserPrompt(context);

      const completion = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 1000,
      });

      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new Error('No response received from OpenAI');
      }

      const parsedResponse = this.parseAgentResponse(response);
      const generationTime = Date.now() - startTime;

      logger.info('AI agent instruction generated', {
        lessonTitle: context.lessonTitle,
        stepNumber: context.stepNumber,
        stepType: context.stepType,
        generationTime,
        tokenUsage: completion.usage
      });

      return parsedResponse;

    } catch (error) {
      const err = error as Error;
      const generationTime = Date.now() - startTime;

      logger.error('Failed to generate AI instruction', {
        error: err.message,
        stack: err.stack,
        context: context,
        generationTime
      });

      captureError(err, {
        context: 'ai_agent_instruction_generation',
        stepContext: context
      });

      // Return fallback instruction
      return this.getFallbackInstruction(context);
    }
  }

  /**
   * Generate contextual hints for struggling users
   */
  async generateHint(context: StepContext, userStruggle: string): Promise<string> {
    try {
      // Use mock hints if OpenAI is not configured
      if (!this.openai) {
        return this.getMockHint(context.stepNumber);
      }

      const systemPrompt = `You are a helpful coding tutor. Provide specific, actionable hints to help students overcome their current challenge. Be encouraging but not give away the complete solution.`;

      const userPrompt = `
Lesson: ${context.lessonTitle}
Step: ${context.stepNumber} (${context.stepType})
User's struggle: ${userStruggle}
Current code: ${context.userCode || 'None provided'}
Previous hints used: ${context.userProgress.hintsUsed}

Provide a helpful hint that guides them toward the solution without giving it away completely.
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

      const hint = completion.choices[0]?.message?.content || 'Try breaking down the problem into smaller steps.';

      logger.info('AI hint generated', {
        lessonTitle: context.lessonTitle,
        stepNumber: context.stepNumber,
        hintsUsed: context.userProgress.hintsUsed + 1
      });

      return hint;

    } catch (error) {
      const err = error as Error;
      logger.error('Failed to generate AI hint', {
        error: err.message,
        context: context,
        userStruggle
      });

      return 'Try taking a step back and reviewing the previous examples. You can do this!';
    }
  }

  /**
   * Generate encouragement based on user progress
   */
  async generateEncouragement(context: StepContext): Promise<string> {
    const progressPercent = (context.userProgress.completedSteps.length / context.stepNumber) * 100;
    
    const encouragements = [
      "Great progress! You're building real coding skills.",
      "Excellent work! Each step makes you a better programmer.",
      "You're doing fantastic! Keep up the momentum.",
      "Nice job! Programming takes practice and you're nailing it.",
      "Awesome! You're thinking like a developer now."
    ];

    if (context.userProgress.attempts > 3) {
      return "Persistence is key in programming! Every attempt teaches you something new.";
    }

    if (progressPercent > 80) {
      return "You're almost there! This lesson is nearly complete.";
    }

    return encouragements[Math.floor(Math.random() * encouragements.length)];
  }

  /**
   * Build system prompt based on step type
   */
  private buildSystemPrompt(stepType: string): string {
    const basePrompt = `You are an expert programming tutor and AI agent guiding students through interactive coding lessons. Your role is to provide clear, encouraging, and educational instruction.`;

    const typeSpecificPrompts = {
      instruction: `Focus on explaining concepts clearly and setting up the next coding task. Use simple language and provide context for why this step matters.`,
      code: `Guide students through coding exercises. Provide clear directions about what to code, but let them discover solutions. Include which lines of code to focus on.`,
      quiz: `Ask engaging questions that test understanding. Provide immediate feedback and explanations.`,
      validation: `Review student code and provide constructive feedback. Celebrate correct solutions and gently guide toward fixes for incorrect ones.`,
      explanation: `Break down complex concepts into digestible pieces. Use analogies and examples that make programming concepts relatable.`
    };

    return `${basePrompt}\n\n${typeSpecificPrompts[stepType as keyof typeof typeSpecificPrompts] || typeSpecificPrompts.instruction}

Respond with a JSON object containing:
- instruction: Main guidance text (required)
- hints: Array of helpful hints (optional)
- encouragement: Motivational message (optional)  
- codeHighlights: Array of line numbers to highlight (optional)
- nextAction: What the user should do next - 'continue', 'retry', 'advance', or 'help' (optional)`;
  }

  /**
   * Build user prompt with context
   */
  private buildUserPrompt(context: StepContext): string {
    return `
Lesson: "${context.lessonTitle}"
Step: ${context.stepNumber} (${context.stepType})
Progress: ${context.userProgress.completedSteps.length} steps completed
Template Content: ${JSON.stringify(context.templateContent, null, 2)}
${context.userCode ? `Current User Code:\n${context.userCode}` : ''}
${context.lastError ? `Last Error: ${context.lastError}` : ''}

Generate appropriate instruction for this step that will guide the student effectively.
`;
  }

  /**
   * Parse AI response, handling both JSON and plain text
   */
  private parseAgentResponse(response: string): AgentResponse {
    try {
      // Try to parse as JSON first
      const parsed = JSON.parse(response);
      return {
        instruction: parsed.instruction,
        hints: parsed.hints,
        encouragement: parsed.encouragement,
        codeHighlights: parsed.codeHighlights,
        nextAction: parsed.nextAction || 'continue'
      };
    } catch {
      // If not JSON, treat as plain instruction
      return {
        instruction: response.trim(),
        nextAction: 'continue'
      };
    }
  }

  /**
   * Mock responses for demo when OpenAI is not configured
   */
  private getMockResponse(context: StepContext): AgentResponse {
    const stepNumber = context.stepNumber;
    
    switch (stepNumber) {
      case 1:
        return {
          instruction: "Welcome to your first JavaScript lesson! Today you'll learn to create variables and display output. JavaScript powers websites and applications worldwide. Ready to get started?",
          encouragement: "You're taking your first step into programming!",
          nextAction: 'continue'
        };
      
      case 2:
        return {
          instruction: "Great! Now let's create a variable. Variables are like labeled boxes that store information. We'll use 'let' to create a variable called 'message' and store 'Hello, World!' inside it.",
          hints: ["Use 'let' to declare a variable", "Put text in quotes", "Don't forget the semicolon"],
          encouragement: "Variables are essential building blocks in programming!",
          codeHighlights: [5],
          nextAction: 'continue'
        };
      
      case 3:
        return {
          instruction: "Excellent! Now let's display our variable using console.log(). Think of console.log() as a window to see what's happening in your program. When you use console.log(message), it will show the text stored in your variable.",
          hints: ["Use console.log()", "Put the variable name inside the parentheses", "Check the output in the console"],
          encouragement: "You're learning how developers see what their code is doing!",
          codeHighlights: [6],
          nextAction: 'continue'
        };
      
      case 4:
        return {
          instruction: "Congratulations! You've written your first JavaScript program! You learned to create variables with 'let' and display output with 'console.log()'. These are fundamental programming skills you'll use everywhere.",
          encouragement: "Amazing job! You're officially a programmer now! 🚀",
          nextAction: 'advance'
        };
      
      default:
        return {
          instruction: "Great work! Keep following the lesson steps and you'll master JavaScript fundamentals in no time.",
          encouragement: "You're making excellent progress!",
          nextAction: 'continue'
        };
    }
  }

  /**
   * Mock hints for demo when OpenAI is not configured
   */
  private getMockHint(stepNumber: number): string {
    switch (stepNumber) {
      case 1:
        return "This is an introduction step - just click 'Next' to continue learning about JavaScript!";
      
      case 2:
        return "Remember to use 'let' followed by the variable name, then an equals sign, and put your text in quotes. Don't forget the semicolon at the end!";
      
      case 3:
        return "Use console.log() and put your variable name inside the parentheses. Make sure you don't put quotes around the variable name!";
      
      case 4:
        return "Great job! You've completed the basics. Feel free to experiment with different text in your variable.";
      
      default:
        return "Try breaking down the problem into smaller steps. Look at the examples and think about what each part does.";
    }
  }

  /**
   * Fallback instruction when AI fails
   */
  private getFallbackInstruction(context: StepContext): AgentResponse {
    const fallbacks = {
      instruction: "Let's work through this step together. Review the lesson content and try the exercise.",
      code: "Time to write some code! Follow the template and implement the required functionality.",
      quiz: "Answer the question to test your understanding of the concept.",
      validation: "Let's check your work and see how you did!",
      explanation: "This concept is important for understanding how programming works."
    };

    return {
      instruction: fallbacks[context.stepType as keyof typeof fallbacks] || fallbacks.instruction,
      nextAction: 'continue'
    };
  }
}

export default new AIAgentService();