import React, { useState } from 'react';
import LeftColumn from './LeftColumn';
import RightColumn from './RightColumn';

const SplitLayout: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <>
      {/* Mobile Layout */}
      <div className="min-h-screen bg-gray-100 dark:bg-gray-900 md:hidden">
        {/* Mobile Header with toggle */}
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between animate-slide-in-left">
          <h1 className="text-lg font-semibold text-gray-800 dark:text-white">
            AI Learning
          </h1>
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 transition-smooth hover-scale focus-ring"
          >
            {isMobileMenuOpen ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile Content - Stack vertically, toggle between agent panel and lesson content */}
        <div className="flex flex-col h-[calc(100vh-73px)]">
          {isMobileMenuOpen ? (
            /* Agent Panel - Full screen on mobile when open */
            <div className="flex-1 bg-white dark:bg-gray-800 animate-slide-in-left">
              <LeftColumn />
            </div>
          ) : (
            /* Lesson Content - Full screen on mobile when menu closed */
            <div className="flex-1 bg-gray-50 dark:bg-gray-900 animate-fade-in-up">
              <RightColumn />
            </div>
          )}
        </div>
      </div>

      {/* Desktop Layout - Original split screen */}
      <div className="min-h-screen bg-gray-100 dark:bg-gray-900 hidden md:flex">
        {/* Left Column - Agent, Tabs, and Navigation */}
        <div className="w-2/5 lg:w-1/3 border-r border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800">
          <LeftColumn />
        </div>
        
        {/* Right Column - Lesson Content */}
        <div className="w-3/5 lg:w-2/3 bg-gray-50 dark:bg-gray-900">
          <RightColumn />
        </div>
      </div>
    </>
  );
};

export default SplitLayout;