import React from 'react';

interface TypingIndicatorProps {
  show?: boolean;
  message?: string;
}

/**
 * Animated typing indicator for AI responses
 */
const TypingIndicator: React.FC<TypingIndicatorProps> = ({ 
  show = true, 
  message = "AI is thinking" 
}) => {
  if (!show) return null;

  return (
    <div className="flex items-start space-x-2 sm:space-x-3 animate-fade-in-up">
      <div className="w-6 h-6 sm:w-8 sm:h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
        <span className="text-white text-xs sm:text-sm">🤖</span>
      </div>
      <div className="flex-1 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2 sm:p-3 min-w-0">
        <div className="flex items-center space-x-2">
          <span className="text-gray-600 dark:text-gray-400 text-xs sm:text-sm">
            {message}
          </span>
          <div className="flex space-x-1">
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-loading-dots"></div>
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-loading-dots"></div>
            <div className="w-2 h-2 bg-blue-500 rounded-full animate-loading-dots"></div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TypingIndicator;