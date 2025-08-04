import React, { useState } from 'react';
import AgentWindow from '../lesson/AgentWindow';
import { useStepProgression } from '../../contexts/StepContext';

type TabType = 'hints' | 'progress' | 'notes';

const LeftColumn: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('hints');
  const { progress, currentStep } = useStepProgression();

  const tabs = [
    { 
      id: 'hints' as TabType, 
      name: 'Hints', 
      icon: '💡',
      badge: progress.hintsUsed > 0 ? progress.hintsUsed : null
    },
    { 
      id: 'progress' as TabType, 
      name: 'Progress', 
      icon: '📊',
      badge: progress.completedSteps.length
    },
    { 
      id: 'notes' as TabType, 
      name: 'Notes', 
      icon: '📝',
      badge: null
    }
  ];

  const renderTabContent = () => {
    switch (activeTab) {
      case 'hints':
        return (
          <div className="p-4">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">
              Available Hints
            </h3>
            {currentStep?.hints && currentStep.hints.length > 0 ? (
              <div className="space-y-3">
                {currentStep.hints.map((hint, index) => (
                  <div 
                    key={index}
                    className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg"
                  >
                    <div className="flex items-start space-x-2">
                      <span className="text-blue-500 dark:text-blue-400 text-sm font-medium">
                        Hint {index + 1}:
                      </span>
                      <span className="text-gray-700 dark:text-gray-300 text-sm">
                        {hint}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                No hints available for this step. Try asking the agent for help!
              </p>
            )}
            
            {progress.hintsUsed > 0 && (
              <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-lg">
                <p className="text-yellow-700 dark:text-yellow-300 text-sm">
                  💡 You've used {progress.hintsUsed} hint{progress.hintsUsed !== 1 ? 's' : ''} so far.
                </p>
              </div>
            )}
          </div>
        );
      
      case 'progress':
        return (
          <div className="p-4">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">
              Learning Progress
            </h3>
            
            {/* Current Step Info */}
            <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-green-700 dark:text-green-300 font-medium">
                  Current Step
                </span>
                <span className="text-green-600 dark:text-green-400 text-sm font-mono">
                  {progress.currentStep}
                </span>
              </div>
              <p className="text-gray-700 dark:text-gray-300 text-sm">
                {currentStep?.title || `Step ${progress.currentStep}`}
              </p>
            </div>

            {/* Completed Steps */}
            <div className="mb-6">
              <h4 className="text-md font-medium text-gray-700 dark:text-gray-300 mb-3">
                Completed Steps ({progress.completedSteps.length})
              </h4>
              {progress.completedSteps.length > 0 ? (
                <div className="grid grid-cols-4 gap-2">
                  {progress.completedSteps.map((stepNum) => (
                    <div 
                      key={stepNum}
                      className="w-8 h-8 bg-green-500 text-white rounded-full flex items-center justify-center text-sm font-medium"
                    >
                      {stepNum}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 dark:text-gray-400 text-sm">
                  Complete your first step to see progress here!
                </p>
              )}
            </div>

            {/* Stats */}
            <div className="space-y-3">
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <span className="text-gray-600 dark:text-gray-400 text-sm">Attempts this step:</span>
                <span className="text-gray-800 dark:text-white font-medium">{progress.attempts}</span>
              </div>
              <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <span className="text-gray-600 dark:text-gray-400 text-sm">Hints used:</span>
                <span className="text-gray-800 dark:text-white font-medium">{progress.hintsUsed}</span>
              </div>
            </div>
          </div>
        );
      
      case 'notes':
        return (
          <div className="p-4">
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-4">
              My Notes
            </h3>
            <textarea
              className="w-full h-64 p-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Take notes about what you're learning..."
            />
            <div className="mt-3 flex justify-between items-center text-xs text-gray-500 dark:text-gray-400">
              <span>Auto-saved</span>
              <span>Use Ctrl+S to save manually</span>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Agent Window - Always visible at top for step instructions */}
      <div className="flex-shrink-0 h-1/2 md:h-2/5 lg:h-1/2 border-b border-gray-200 dark:border-gray-700">
        <AgentWindow />
      </div>
      
      {/* Tabbed Interface - Bottom half */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Tab Headers */}
        <div className="flex border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex-1 px-2 sm:px-3 py-2 text-xs font-medium transition-smooth relative hover-scale focus-ring
                ${activeTab === tab.id
                  ? 'text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-700 border-b-2 border-blue-600 dark:border-blue-400 animate-slide-in-right'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                }
              `}
            >
              <span className="mr-1">{tab.icon}</span>
              <span className="hidden sm:inline md:hidden lg:inline">{tab.name}</span>
              {tab.badge !== null && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center animate-bounce-in">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
        
        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="animate-fade-in-up">
            {renderTabContent()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LeftColumn;