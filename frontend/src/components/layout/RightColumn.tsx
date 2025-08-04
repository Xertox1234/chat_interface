import React from 'react';
import { useStepProgression } from '../../contexts/StepContext';
import InteractiveCodeEditor from '../lesson/InteractiveCodeEditor';
import StepContent from '../lesson/StepContent';
import NarratedText from '../lesson/NarratedText';
import CourseDemo from '../demo/CourseDemo';

const RightColumn: React.FC = () => {
  const { currentStep, agentInstruction, lessonTitle, isLoading } = useStepProgression();

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 sm:h-12 sm:w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400 text-sm sm:text-base">Loading lesson content...</p>
        </div>
      </div>
    );
  }

  if (!currentStep) {
    return (
      <div className="h-full flex items-center justify-center p-4 sm:p-8">
        <div className="max-w-lg w-full">
          <CourseDemo />
        </div>
      </div>
    );
  }

  const renderStepContent = () => {
    console.log('Rendering step content for:', currentStep);
    
    switch (currentStep.stepType) {
      case 'instruction':
        // For instruction steps, show code editor with read-only template
        return (
          <div className="space-y-6">
            <InteractiveCodeEditor 
              highlights={[]}
              readOnly={true}
            />
          </div>
        );
      
      case 'explanation':
        return (
          <div className="space-y-6">
            <InteractiveCodeEditor 
              highlights={agentInstruction?.codeHighlights || []}
              readOnly={true}
            />
          </div>
        );
      
      case 'code':
        return (
          <div className="space-y-6">
            <NarratedText 
              content={agentInstruction?.instruction || 'Loading instruction...'}
              audioHash={currentStep.audioContentHash}
            />
            <InteractiveCodeEditor 
              highlights={agentInstruction?.codeHighlights || []}
            />
            {currentStep.expectedOutput && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-3 sm:p-4">
                <h4 className="text-xs sm:text-sm font-medium text-green-800 dark:text-green-300 mb-2">
                  Expected Output:
                </h4>
                <pre className="text-xs sm:text-sm text-green-700 dark:text-green-400 overflow-x-auto">
                  {currentStep.expectedOutput}
                </pre>
              </div>
            )}
          </div>
        );
      
      case 'quiz':
        return (
          <div className="space-y-6">
            <NarratedText 
              content={agentInstruction?.instruction || 'Loading question...'}
              audioHash={currentStep.audioContentHash}
            />
            <div className="bg-white dark:bg-gray-800 rounded-lg p-4 sm:p-6 border border-gray-200 dark:border-gray-700">
              <h3 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-white mb-4">
                ❓ Quiz Question
              </h3>
              {/* Quiz component would go here */}
              <p className="text-gray-600 dark:text-gray-400 text-sm sm:text-base">
                Quiz component coming soon...
              </p>
            </div>
          </div>
        );
      
      case 'validation':
        return (
          <div className="space-y-6">
            <NarratedText 
              content={agentInstruction?.instruction || 'Validating your work...'}
              audioHash={currentStep.audioContentHash}
            />
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-4 sm:p-6">
              <h3 className="text-base sm:text-lg font-semibold text-blue-800 dark:text-blue-300 mb-4">
                ✅ Validation Results
              </h3>
              {agentInstruction?.encouragement && (
                <p className="text-blue-700 dark:text-blue-400 text-sm sm:text-base">
                  {agentInstruction.encouragement}
                </p>
              )}
            </div>
          </div>
        );
      
      default:
        return (
          <div className="text-center py-12">
            <p className="text-gray-500 dark:text-gray-400">
              Unknown step type: {currentStep.stepType}
            </p>
          </div>
        );
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 sm:p-6">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-xl font-bold text-gray-800 dark:text-white truncate">
              {lessonTitle}
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 truncate">
              Step {currentStep.stepNumber}: {currentStep.title || currentStep.stepType}
            </p>
          </div>
          <div className="flex items-center space-x-2 ml-4">
            <span className="px-2 py-1 sm:px-3 sm:py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 text-xs font-medium rounded-full">
              {currentStep.stepType}
            </span>
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        <StepContent>
          {renderStepContent()}
        </StepContent>
      </div>
    </div>
  );
};

export default RightColumn;