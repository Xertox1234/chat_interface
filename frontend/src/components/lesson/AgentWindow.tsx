import React, { useState, useRef, useEffect } from 'react';
import { useStepProgression } from '../../contexts/StepContext';
import { addBreadcrumb } from '../../config/sentry';
import SuccessAnimation, { ProgressCelebration } from '../common/SuccessAnimations';
import TypingIndicator from '../common/TypingIndicator';
import AudioPlayer from '../audio/AudioPlayer';

const AgentWindow: React.FC = () => {
  const { 
    agentInstruction, 
    conversationHistory, 
    requestHint, 
    nextStep, 
    validateStep,
    userCode,
    currentStep,
    isLoading 
  } = useStepProgression();
  
  const [userInput, setUserInput] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [buttonPressed, setButtonPressed] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversationHistory, agentInstruction]);

  const handleSendMessage = async () => {
    if (!userInput.trim()) return;

    addBreadcrumb('User sent message to agent', 'lesson', {
      messageLength: userInput.length,
      stepNumber: currentStep?.stepNumber
    });

    // For now, we'll treat user messages as requests for hints
    // In a full implementation, this could be more sophisticated
    await requestHint();
    setUserInput('');
  };

  const handleValidateAndNext = async () => {
    setButtonPressed('next');
    const isValid = await validateStep(userCode);
    
    if (isValid) {
      setShowSuccess(true);
      setShowCelebration(true);
      
      setTimeout(() => {
        nextStep();
        setButtonPressed(null);
      }, 2000); // Give user time to see validation feedback and celebration
    } else {
      setButtonPressed(null);
    }
  };

  const handleHintClick = async () => {
    setButtonPressed('hint');
    await requestHint();
    setTimeout(() => setButtonPressed(null), 300);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-gray-800">
      {/* Header */}
      <div className="flex-shrink-0 p-3 sm:p-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-600 rounded-full flex items-center justify-center">
            <span className="text-white text-sm sm:text-lg">🤖</span>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-gray-800 dark:text-white text-sm sm:text-base truncate">
              AI Learning Agent
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isLoading ? 'Thinking...' : 'Ready to help'}
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4">
        {/* Current AI Instruction */}
        {agentInstruction && (
          <div className="flex items-start space-x-2 sm:space-x-3 animate-bubble-pop">
            <div className="w-6 h-6 sm:w-8 sm:h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-white text-xs sm:text-sm">🤖</span>
            </div>
            <div className="flex-1 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2 sm:p-3 min-w-0 transition-smooth">
              <p className="text-gray-800 dark:text-gray-200 text-xs sm:text-sm leading-relaxed break-words">
                {agentInstruction.instruction}
              </p>
              
              {/* Audio Narration */}
              <div className="mt-2">
                <AudioPlayer 
                  text={agentInstruction.instruction}
                  className="text-xs"
                />
              </div>
              
              {agentInstruction.encouragement && (
                <p className="text-blue-600 dark:text-blue-400 text-xs sm:text-sm mt-2 font-medium">
                  💪 {agentInstruction.encouragement}
                </p>
              )}
              {agentInstruction.nextAction && agentInstruction.nextAction !== 'continue' && (
                <div className="mt-2 sm:mt-3 flex flex-col sm:flex-row sm:items-center space-y-1 sm:space-y-0 sm:space-x-2">
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    Suggested action:
                  </span>
                  <span className="px-2 py-1 bg-blue-100 dark:bg-blue-800 text-blue-800 dark:text-blue-200 text-xs rounded self-start">
                    {agentInstruction.nextAction}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Conversation History */}
        <div className="stagger-animation">
          {conversationHistory.map((message, index) => (
            <div key={index} className="flex items-start space-x-2 sm:space-x-3 animate-fade-in-up">
              <div className={`
                w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-smooth
                ${message.type === 'agent' 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-600 text-white'
                }
              `}>
                <span className="text-xs sm:text-sm">
                  {message.type === 'agent' ? '🤖' : '👤'}
                </span>
              </div>
              <div className={`
                flex-1 rounded-lg p-2 sm:p-3 min-w-0 transition-smooth hover-lift
                ${message.type === 'agent'
                  ? 'bg-blue-50 dark:bg-blue-900/20'
                  : 'bg-gray-50 dark:bg-gray-700'
                }
              `}>
                <p className="text-gray-800 dark:text-gray-200 text-xs sm:text-sm leading-relaxed break-words">
                  {message.message}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {message.timestamp.toLocaleTimeString()}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Typing Indicator */}
        {isLoading && (
          <TypingIndicator message="Agent is processing your request" />
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Action Buttons */}
      <div className="flex-shrink-0 p-3 sm:p-4 border-t border-gray-200 dark:border-gray-700">
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            onClick={handleHintClick}
            disabled={isLoading}
            className={`
              px-2 sm:px-3 py-2 bg-yellow-100 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:hover:bg-yellow-900/50 
              text-yellow-800 dark:text-yellow-300 text-xs sm:text-sm font-medium rounded-lg 
              transition-smooth hover-scale focus-ring disabled:opacity-50
              ${buttonPressed === 'hint' ? 'animate-button-press' : ''}
            `}
          >
            <span className="hidden sm:inline">💡 Hint</span>
            <span className="sm:hidden">💡</span>
          </button>
          <button
            onClick={handleValidateAndNext}
            disabled={isLoading || !currentStep}
            className={`
              px-2 sm:px-3 py-2 bg-green-100 hover:bg-green-200 dark:bg-green-900/30 dark:hover:bg-green-900/50 
              text-green-800 dark:text-green-300 text-xs sm:text-sm font-medium rounded-lg 
              transition-smooth hover-scale focus-ring disabled:opacity-50
              ${buttonPressed === 'next' ? 'animate-button-press' : ''}
            `}
          >
            <span className="hidden sm:inline">✅ Next</span>
            <span className="sm:hidden">✅</span>
          </button>
        </div>

        {/* Chat Input */}
        <div className="flex space-x-2">
          <input
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Ask the agent..."
            disabled={isLoading}
            className="flex-1 px-2 sm:px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white text-xs sm:text-sm focus-ring transition-smooth disabled:opacity-50"
          />
          <button
            onClick={handleSendMessage}
            disabled={isLoading || !userInput.trim()}
            className="px-3 sm:px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-smooth hover-scale focus-ring disabled:opacity-50"
          >
            <span className="text-xs sm:text-sm">Send</span>
          </button>
        </div>
      </div>

      {/* Success Animation */}
      <SuccessAnimation 
        show={showSuccess}
        message="Great job! Moving to next step..."
        type="success"
        onComplete={() => setShowSuccess(false)}
      />

      {/* Progress Celebration */}
      <ProgressCelebration 
        show={showCelebration}
        stepNumber={currentStep?.stepNumber || 1}
        totalSteps={10}
      />
    </div>
  );
};

export default AgentWindow;