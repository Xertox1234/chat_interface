import React, { useState, useEffect } from 'react';
import { useStepProgression } from '../../contexts/StepContext';

interface AnimatedTransitionsProps {
  children: React.ReactNode;
}

/**
 * Component that adds smooth transitions and animations for step changes
 */
const AnimatedTransitions: React.FC<AnimatedTransitionsProps> = ({ children }) => {
  const { currentStep, isLoading } = useStepProgression();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [previousStepNumber, setPreviousStepNumber] = useState<number | null>(null);

  useEffect(() => {
    if (currentStep?.stepNumber !== previousStepNumber && previousStepNumber !== null) {
      setIsTransitioning(true);
      
      // Reset transition state after animation completes
      const timer = setTimeout(() => {
        setIsTransitioning(false);
      }, 300);

      return () => clearTimeout(timer);
    }
    setPreviousStepNumber(currentStep?.stepNumber || null);
  }, [currentStep?.stepNumber, previousStepNumber]);

  return (
    <div className={`
      transition-all duration-300 ease-in-out
      ${isTransitioning ? 'opacity-50 transform scale-[0.98]' : 'opacity-100 transform scale-100'}
      ${isLoading ? 'pointer-events-none' : 'pointer-events-auto'}
    `}>
      {children}
      
      {/* Loading overlay for step transitions */}
      {isTransitioning && (
        <div className="fixed inset-0 bg-blue-500/10 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 shadow-xl border border-gray-200 dark:border-gray-700">
            <div className="flex items-center space-x-3">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="text-gray-700 dark:text-gray-300 font-medium">
                Loading next step...
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnimatedTransitions;