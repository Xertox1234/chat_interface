import React, { createContext, useContext, useState, type ReactNode } from 'react';
import { addBreadcrumb, captureError } from '../config/sentry';

interface LessonStep {
  id: number;
  stepNumber: number;
  stepType: 'instruction' | 'code' | 'quiz' | 'validation' | 'explanation';
  title?: string;
  templateContent: any;
  codeTemplate?: string;
  expectedOutput?: string;
  hints: string[];
  audioContentHash?: string;
}

interface StepProgress {
  completedSteps: number[];
  currentStep: number;
  hintsUsed: number;
  attempts: number;
  sessionId?: string;
}

interface AgentInstruction {
  instruction: string;
  hints?: string[];
  encouragement?: string;
  codeHighlights?: number[];
  nextAction?: 'continue' | 'retry' | 'advance' | 'help';
}

interface StepContextType {
  // Lesson data
  lessonId: number | null;
  lessonTitle: string;
  steps: LessonStep[];
  currentStep: LessonStep | null;
  
  // Progress tracking
  progress: StepProgress;
  isLoading: boolean;
  
  // Agent interaction
  agentInstruction: AgentInstruction | null;
  conversationHistory: Array<{
    type: 'user' | 'agent';
    message: string;
    timestamp: Date;
  }>;
  
  // User input
  userCode: string;
  
  // Actions
  startLesson: (lessonId: number) => Promise<void>;
  nextStep: () => Promise<void>;
  validateStep: (userInput: string) => Promise<boolean>;
  requestHint: () => Promise<void>;
  updateUserCode: (code: string) => void;
  playStepAudio: () => Promise<void>;
}

const StepContext = createContext<StepContextType | undefined>(undefined);

interface StepProviderProps {
  children: ReactNode;
}

export const StepProvider: React.FC<StepProviderProps> = ({ children }) => {
  const [lessonId, setLessonId] = useState<number | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [steps, setSteps] = useState<LessonStep[]>([]);
  const [progress, setProgress] = useState<StepProgress>({
    completedSteps: [],
    currentStep: 1,
    hintsUsed: 0,
    attempts: 0
  });
  const [agentInstruction, setAgentInstruction] = useState<AgentInstruction | null>(null);
  const [conversationHistory, setConversationHistory] = useState<Array<{
    type: 'user' | 'agent';
    message: string;
    timestamp: Date;
  }>>([]);
  const [userCode, setUserCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Computed values
  const currentStep = steps.find(step => step.stepNumber === progress.currentStep) || null;

  /**
   * Start a new lesson session
   */
  const startLesson = async (newLessonId: number): Promise<void> => {
    setIsLoading(true);
    
    try {
      addBreadcrumb('Starting lesson session', 'lesson', {
        lessonId: newLessonId
      });

      const response = await fetch(`/api/lessons/${newLessonId}/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(localStorage.getItem('accessToken') && {
            'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
          })
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to start lesson: ${response.statusText}`);
      }

      const data = await response.json();
      
      console.log('Lesson data received:', data);
      
      if (!data.success) {
        throw new Error(data.error || 'Failed to start lesson');
      }
      
      if (!data.data || !data.data.lesson) {
        throw new Error('Invalid lesson data received');
      }
      
      setLessonId(newLessonId);
      setLessonTitle(data.data.lesson.title || 'Unknown Lesson');
      setSteps(data.data.steps || []);
      setProgress({
        completedSteps: [],
        currentStep: 1,
        hintsUsed: 0,
        attempts: 0,
        sessionId: data.data.sessionId
      });
      setUserCode(data.data.steps?.[0]?.codeTemplate || '');
      
      // Get initial AI instruction
      if (data.data.steps && data.data.steps.length > 0) {
        await generateStepInstruction(1, data.data.steps[0]);
      }

      addBreadcrumb('Lesson session started successfully', 'lesson', {
        lessonId: newLessonId,
        lessonTitle: data.data.lesson.title,
        totalSteps: data.data.steps.length
      });

    } catch (error) {
      const err = error as Error;
      captureError(err, {
        context: 'start_lesson',
        lessonId: newLessonId
      });
      
      console.error('Failed to start lesson:', err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Advance to the next step
   */
  const nextStep = async (): Promise<void> => {
    if (!lessonId || !currentStep) return;

    setIsLoading(true);

    try {
      addBreadcrumb('Advancing to next step', 'lesson', {
        lessonId,
        currentStepNumber: progress.currentStep,
        nextStepNumber: progress.currentStep + 1
      });

      const response = await fetch(`/api/lessons/${lessonId}/next-step`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
        },
        body: JSON.stringify({
          sessionId: progress.sessionId,
          currentStep: progress.currentStep,
          userCode
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to advance step: ${response.statusText}`);
      }

      await response.json();
      
      // Update progress
      const newProgress = {
        ...progress,
        completedSteps: [...progress.completedSteps, progress.currentStep],
        currentStep: progress.currentStep + 1,
        attempts: 0
      };
      setProgress(newProgress);

      // Update user code for new step
      const nextStep = steps.find(s => s.stepNumber === newProgress.currentStep);
      setUserCode(nextStep?.codeTemplate || '');

      // Get AI instruction for new step
      if (nextStep) {
        await generateStepInstruction(newProgress.currentStep, nextStep);
      }

      addBreadcrumb('Advanced to next step successfully', 'lesson', {
        lessonId,
        newStepNumber: newProgress.currentStep,
        completedSteps: newProgress.completedSteps.length
      });

    } catch (error) {
      const err = error as Error;
      captureError(err, {
        context: 'next_step',
        lessonId,
        currentStep: progress.currentStep
      });
      
      console.error('Failed to advance step:', err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Validate current step with user input
   */
  const validateStep = async (userInput: string): Promise<boolean> => {
    if (!lessonId || !currentStep) return false;

    try {
      addBreadcrumb('Validating step', 'lesson', {
        lessonId,
        stepNumber: progress.currentStep,
        inputLength: userInput.length
      });

      const response = await fetch(`/api/lessons/${lessonId}/validate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
        },
        body: JSON.stringify({
          sessionId: progress.sessionId,
          stepNumber: progress.currentStep,
          userInput,
          userCode
        })
      });

      if (!response.ok) {
        throw new Error(`Validation failed: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Update attempts
      setProgress(prev => ({
        ...prev,
        attempts: prev.attempts + 1
      }));

      // Update agent instruction with validation result
      setAgentInstruction(data.agentResponse);
      
      // Add to conversation history
      setConversationHistory(prev => [
        ...prev,
        {
          type: 'agent',
          message: data.agentResponse.instruction,
          timestamp: new Date()
        }
      ]);

      addBreadcrumb('Step validation completed', 'lesson', {
        lessonId,
        stepNumber: progress.currentStep,
        isCorrect: data.isCorrect,
        attempts: progress.attempts + 1
      });

      return data.isCorrect;

    } catch (error) {
      const err = error as Error;
      captureError(err, {
        context: 'validate_step',
        lessonId,
        stepNumber: progress.currentStep
      });
      
      console.error('Validation failed:', err.message);
      return false;
    }
  };

  /**
   * Request a hint from the AI agent
   */
  const requestHint = async (): Promise<void> => {
    if (!lessonId || !currentStep) return;

    try {
      addBreadcrumb('Requesting hint', 'lesson', {
        lessonId,
        stepNumber: progress.currentStep,
        hintsUsed: progress.hintsUsed
      });

      const response = await fetch(`/api/lessons/${lessonId}/hint`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
        },
        body: JSON.stringify({
          sessionId: progress.sessionId,
          stepNumber: progress.currentStep,
          userCode,
          struggle: 'User requested hint'
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to get hint: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Update hints used count
      setProgress(prev => ({
        ...prev,
        hintsUsed: prev.hintsUsed + 1
      }));

      // Add hint to conversation
      setConversationHistory(prev => [
        ...prev,
        {
          type: 'user',
          message: 'Can you give me a hint?',
          timestamp: new Date()
        },
        {
          type: 'agent',
          message: data.hint,
          timestamp: new Date()
        }
      ]);

      addBreadcrumb('Hint received', 'lesson', {
        lessonId,
        stepNumber: progress.currentStep,
        hintsUsed: progress.hintsUsed + 1
      });

    } catch (error) {
      const err = error as Error;
      captureError(err, {
        context: 'request_hint',
        lessonId,
        stepNumber: progress.currentStep
      });
      
      console.error('Failed to get hint:', err.message);
    }
  };

  /**
   * Update user code
   */
  const updateUserCode = (code: string): void => {
    setUserCode(code);
    
    addBreadcrumb('User code updated', 'lesson', {
      lessonId,
      stepNumber: progress.currentStep,
      codeLength: code.length
    });
  };

  /**
   * Play audio for current step
   */
  const playStepAudio = async (): Promise<void> => {
    if (!currentStep?.audioContentHash) return;

    try {
      addBreadcrumb('Playing step audio', 'lesson', {
        lessonId,
        stepNumber: progress.currentStep,
        audioHash: currentStep.audioContentHash
      });

      // Audio playback will be handled by AudioPlayer component
      // This function serves as a trigger for the audio player
      
    } catch (error) {
      const err = error as Error;
      captureError(err, {
        context: 'play_step_audio',
        lessonId,
        stepNumber: progress.currentStep
      });
      
      console.error('Failed to play audio:', err.message);
    }
  };

  /**
   * Generate AI instruction for a step
   */
  const generateStepInstruction = async (stepNumber: number, step: LessonStep): Promise<void> => {
    try {
      console.log('Generating instruction for step:', stepNumber, step);
      
      const requestBody = {
        lessonId,
        stepNumber,
        stepType: step.stepType,
        templateContent: step.templateContent,
        userProgress: progress,
        userCode
      };
      
      console.log('AI instruction request:', requestBody);
      
      const response = await fetch(`/api/agent/instruction`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`Failed to generate instruction: ${response.statusText}`);
      }

      const data = await response.json();
      console.log('AI instruction response:', data);
      
      setAgentInstruction(data.agentResponse);
      
      // Add to conversation history
      setConversationHistory(prev => [
        ...prev,
        {
          type: 'agent',
          message: data.agentResponse.instruction,
          timestamp: new Date()
        }
      ]);

    } catch (error) {
      const err = error as Error;
      console.error('Failed to generate instruction:', err.message);
      
      // Fallback instruction with better educational content
      let fallbackInstruction = '';
      let fallbackEncouragement = '';
      
      if (stepNumber === 1) {
        fallbackInstruction = `Welcome to your first JavaScript lesson! Today you'll learn how to create variables and display output. JavaScript is the programming language that powers websites and web applications. Ready to get started?`;
        
        fallbackEncouragement = "You're about to take your first step into programming!";
      } else if (stepNumber === 2) {
        fallbackInstruction = `Great! Now let's create a variable. Variables are like labeled boxes that store information. We'll use 'let' to create a variable called 'message' and store "Hello, World!" inside it.`;
        
        fallbackEncouragement = "Variables are essential building blocks in programming!";
      } else if (stepNumber === 3) {
        fallbackInstruction = `Excellent! Now let's display our variable using console.log(). Think of console.log() as a window to see what's happening in your program. When you use console.log(message), it will show the text stored in your variable.`;
        
        fallbackEncouragement = "You're learning how developers see what their code is doing!";
      } else {
        fallbackInstruction = `${step.title || 'Let\'s continue with the lesson.'}

${step.templateContent?.description || 'Follow the instructions to complete this step.'}`;
        fallbackEncouragement = "Keep going - you're making great progress!";
      }
      
      setAgentInstruction({
        instruction: fallbackInstruction,
        encouragement: fallbackEncouragement,
        nextAction: 'continue'
      });
    }
  };

  const contextValue: StepContextType = {
    lessonId,
    lessonTitle,
    steps,
    currentStep,
    progress,
    isLoading,
    agentInstruction,
    conversationHistory,
    userCode,
    startLesson,
    nextStep,
    validateStep,
    requestHint,
    updateUserCode,
    playStepAudio
  };

  return (
    <StepContext.Provider value={contextValue}>
      {children}
    </StepContext.Provider>
  );
};

export const useStepProgression = (): StepContextType => {
  const context = useContext(StepContext);
  if (!context) {
    throw new Error('useStepProgression must be used within a StepProvider');
  }
  return context;
};

export default StepContext;