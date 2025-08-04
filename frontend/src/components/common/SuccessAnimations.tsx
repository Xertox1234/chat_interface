import React, { useState, useEffect } from 'react';

interface SuccessAnimationProps {
  show: boolean;
  message?: string;
  type?: 'success' | 'error' | 'info';
  onComplete?: () => void;
}

/**
 * Animated success/feedback notifications
 */
const SuccessAnimation: React.FC<SuccessAnimationProps> = ({
  show,
  message = 'Well done!',
  type = 'success',
  onComplete
}) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (show) {
      setIsVisible(true);
      const timer = setTimeout(() => {
        setIsVisible(false);
        setTimeout(() => onComplete?.(), 300);
      }, 2000);
      
      return () => clearTimeout(timer);
    }
  }, [show, onComplete]);

  if (!show && !isVisible) return null;

  const getIcon = () => {
    switch (type) {
      case 'success':
        return '🎉';
      case 'error':
        return '❌';
      case 'info':
        return 'ℹ️';
      default:
        return '✅';
    }
  };

  const getColors = () => {
    switch (type) {
      case 'success':
        return 'bg-green-500 text-white border-green-600';
      case 'error':
        return 'bg-red-500 text-white border-red-600';
      case 'info':
        return 'bg-blue-500 text-white border-blue-600';
      default:
        return 'bg-green-500 text-white border-green-600';
    }
  };

  return (
    <div className={`
      fixed top-4 right-4 z-50 transform transition-all duration-300 ease-out
      ${isVisible ? 'translate-x-0 opacity-100 scale-100' : 'translate-x-full opacity-0 scale-95'}
    `}>
      <div className={`
        ${getColors()}
        rounded-lg shadow-lg border px-4 py-3 flex items-center space-x-3
        animate-bounce-in
      `}>
        <span className="text-2xl">{getIcon()}</span>
        <span className="font-medium">{message}</span>
      </div>
    </div>
  );
};

interface ProgressCelebrationProps {
  show: boolean;
  stepNumber: number;
  totalSteps?: number;
}

/**
 * Celebration animation for step completion
 */
export const ProgressCelebration: React.FC<ProgressCelebrationProps> = ({
  show,
  stepNumber,
  totalSteps = 10
}) => {
  if (!show) return null;

  const progressPercentage = (stepNumber / totalSteps) * 100;

  return (
    <div className="fixed inset-0 z-40 pointer-events-none">
      {/* Confetti particles */}
      <div className="absolute inset-0">
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className={`
              absolute w-2 h-2 rounded-full animate-confetti
              ${i % 4 === 0 ? 'bg-yellow-400' : 
                i % 4 === 1 ? 'bg-blue-400' : 
                i % 4 === 2 ? 'bg-green-400' : 'bg-red-400'}
            `}
            style={{
              left: `${20 + (i * 6)}%`,
              animationDelay: `${i * 0.1}s`,
              animationDuration: '1.5s'
            }}
          />
        ))}
      </div>
      
      {/* Progress milestone */}
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
        <div className="bg-white dark:bg-gray-800 rounded-full p-8 shadow-2xl border-4 border-green-500 animate-pulse-scale">
          <div className="text-center">
            <div className="text-4xl mb-2">🏆</div>
            <div className="text-lg font-bold text-green-600 dark:text-green-400">
              Step {stepNumber} Complete!
            </div>
            <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {progressPercentage.toFixed(0)}% Progress
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuccessAnimation;