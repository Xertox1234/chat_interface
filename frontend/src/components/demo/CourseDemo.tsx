import React from 'react';
import { useStepProgression } from '../../contexts/StepContext';
import StatusCheck from '../debug/StatusCheck';

/**
 * Demo component to start the example JavaScript course
 */
const CourseDemo: React.FC = () => {
  const { startLesson, lessonId, isLoading } = useStepProgression();

  const handleStartDemo = async () => {
    try {
      console.log('Starting demo lesson...');
      // Start the lesson using the StepContext
      await startLesson(7);
      console.log('Demo lesson started successfully!');
    } catch (error) {
      console.error('Failed to start demo lesson:', error);
      console.error('Error details:', (error as Error).message);
      
      // Test direct API call to help debug
      try {
        const testResponse = await fetch('/api/lessons/7/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        console.log('Direct API test response status:', testResponse.status);
        const testData = await testResponse.text();
        console.log('Direct API test response:', testData.substring(0, 200));
      } catch (testError) {
        console.error('Direct API test failed:', testError);
      }
      
      alert(`Failed to start demo lesson: ${(error as Error).message}\n\nPlease check the browser console for more details.`);
    }
  };

  if (lessonId) {
    // Lesson is already active, don't show the demo starter
    return null;
  }

  return (
    <div className="p-6 bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-800 dark:to-gray-900 rounded-lg border border-blue-200 dark:border-gray-700 animate-fade-in-up">
      <StatusCheck />
      <div className="text-center">
        <div className="text-6xl mb-4">🚀</div>
        <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-4">
          Try the AI-Guided Learning Demo!
        </h2>
        <p className="text-gray-600 dark:text-gray-400 mb-6 max-w-md mx-auto">
          Experience step-by-step JavaScript learning with AI guidance, interactive code editing, and smart validation.
        </p>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 mb-6 border border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-800 dark:text-white mb-2">
            📚 Demo Course: JavaScript Fundamentals
          </h3>
          <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
            <li>✅ Learn variables and console.log</li>
            <li>🤖 Get AI guidance at each step</li>
            <li>💡 Access hints when you need help</li>
            <li>🎯 Interactive code validation</li>
          </ul>
        </div>

        <button
          onClick={handleStartDemo}
          disabled={isLoading}
          className="px-8 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-smooth hover-scale focus-ring disabled:opacity-50"
        >
          {isLoading ? (
            <span className="flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              <span>Starting Demo...</span>
            </span>
          ) : (
            '🎮 Start Interactive Demo'
          )}
        </button>
        
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-4">
          No registration required • Takes ~5 minutes
        </p>
      </div>
    </div>
  );
};

export default CourseDemo;