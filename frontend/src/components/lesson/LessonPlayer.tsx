import React, { useState, useEffect } from 'react';
import { type LessonSection, type LessonContent } from '../../types/lesson';
import { CodeEditor } from './CodeEditor';
import { QuizSection } from './QuizSection';
import { ProgressBar } from '../common/ProgressBar';

interface LessonPlayerProps {
  lessonId: number;
  lessonContent: LessonContent;
  userProgress?: {
    status: string;
    score: number;
    attempts: number;
    completedAt?: string;
  };
  onProgressUpdate: (progress: {
    status?: string;
    score?: number;
    timeSpent?: number;
    codeSubmission?: string;
  }) => void;
  onComplete: () => void;
}

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lessonId,
  lessonContent,
  userProgress,
  onProgressUpdate,
  onComplete
}) => {
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);
  const [sectionCompletions, setSectionCompletions] = useState<boolean[]>(
    new Array(lessonContent.sections.length).fill(false)
  );
  const [sessionStartTime] = useState(Date.now());
  const [totalTimeSpent, setTotalTimeSpent] = useState(0);

  const currentSection = lessonContent.sections[currentSectionIndex];
  const completedSections = sectionCompletions.filter(Boolean).length;
  const progressPercentage = (completedSections / lessonContent.sections.length) * 100;

  // Update time spent periodically
  useEffect(() => {
    const interval = setInterval(() => {
      const timeSpent = Math.floor((Date.now() - sessionStartTime) / 1000 / 60); // minutes
      setTotalTimeSpent(timeSpent);
    }, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [sessionStartTime]);

  const handleSectionComplete = (sectionIndex: number, score?: number, codeSubmission?: string) => {
    const newCompletions = [...sectionCompletions];
    newCompletions[sectionIndex] = true;
    setSectionCompletions(newCompletions);

    // Update progress
    const newCompletedSections = newCompletions.filter(Boolean).length;
    const newProgressPercentage = (newCompletedSections / lessonContent.sections.length) * 100;
    
    onProgressUpdate({
      status: newProgressPercentage === 100 ? 'completed' : 'in_progress',
      score: score || (userProgress?.score || 0),
      timeSpent: totalTimeSpent,
      codeSubmission
    });

    // Auto-advance to next section or complete lesson
    if (newProgressPercentage === 100) {
      onComplete();
    } else if (currentSectionIndex < lessonContent.sections.length - 1) {
      setTimeout(() => {
        setCurrentSectionIndex(currentSectionIndex + 1);
      }, 1000);
    }
  };

  const handleNavigateToSection = (index: number) => {
    setCurrentSectionIndex(index);
  };

  const renderSection = (section: LessonSection) => {
    switch (section.type) {
      case 'introduction':
      case 'explanation':
        return (
          <div className="prose max-w-none">
            <div className="bg-blue-50 border-l-4 border-blue-400 p-6 rounded-r-lg">
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <div className="flex items-center justify-center w-8 h-8 bg-blue-400 rounded-full">
                    <span className="text-white text-sm font-medium">ℹ</span>
                  </div>
                </div>
                <div className="ml-3 flex-1">
                  <h3 className="text-lg font-medium text-blue-800 mb-2">
                    {section.type === 'introduction' ? 'Introduction' : 'Explanation'}
                  </h3>
                  <div className="text-blue-700 whitespace-pre-wrap">
                    {section.content}
                  </div>
                  {section.duration && (
                    <div className="mt-3 text-sm text-blue-600">
                      Estimated time: {section.duration} minutes
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => handleSectionComplete(currentSectionIndex)}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Continue
              </button>
            </div>
          </div>
        );

      case 'code_example':
        return (
          <div className="space-y-4">
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
              <h3 className="text-lg font-medium text-gray-800 mb-3">Code Example</h3>
              {section.explanation && (
                <p className="text-gray-600 mb-4">{section.explanation}</p>
              )}
              <CodeEditor
                initialCode={section.code || ''}
                language="javascript"
                readOnly={true}
                showLineNumbers={true}
                theme="light"
                className="border rounded-lg"
              />
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => handleSectionComplete(currentSectionIndex)}
                className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                I understand
              </button>
            </div>
          </div>
        );

      case 'interactive_exercise':
        return (
          <div className="space-y-4">
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
              <h3 className="text-lg font-medium text-yellow-800 mb-3">Interactive Exercise</h3>
              <p className="text-yellow-700 mb-4">{section.instruction}</p>
              {section.hint && (
                <div className="bg-yellow-100 border border-yellow-300 rounded-lg p-3 mb-4">
                  <p className="text-sm text-yellow-800">
                    <strong>Hint:</strong> {section.hint}
                  </p>
                </div>
              )}
            </div>
            <CodeEditor
              initialCode={section.code || '// Write your code here\n'}
              language="javascript"
              readOnly={false}
              showLineNumbers={true}
              theme="dark"
              lessonId={lessonId}
              validationRules={section.validation}
              onSubmit={(code, validation) => {
                handleSectionComplete(currentSectionIndex, validation.score, code);
              }}
              className="border rounded-lg"
            />
          </div>
        );

      case 'quiz':
        return (
          <QuizSection
            question={section.question || ''}
            options={section.options || []}
            correctAnswer={section.correct}
            onSubmit={(_isCorrect, score) => {
              handleSectionComplete(currentSectionIndex, score);
            }}
          />
        );

      case 'challenge':
        return (
          <div className="space-y-4">
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-6">
              <h3 className="text-lg font-medium text-purple-800 mb-3">Challenge</h3>
              <p className="text-purple-700 mb-4">{section.instruction}</p>
              {section.hint && (
                <details className="mb-4">
                  <summary className="text-purple-600 cursor-pointer hover:text-purple-800">
                    Need a hint? Click here
                  </summary>
                  <div className="mt-2 p-3 bg-purple-100 rounded border">
                    <p className="text-sm text-purple-800">{section.hint}</p>
                  </div>
                </details>
              )}
            </div>
            <CodeEditor
              initialCode={section.code || '// Solve the challenge\n'}
              language="javascript"
              readOnly={false}
              showLineNumbers={true}
              theme="dark"
              lessonId={lessonId}
              validationRules={section.validation}
              onSubmit={(code, validation) => {
                handleSectionComplete(currentSectionIndex, validation.score, code);
              }}
              className="border rounded-lg"
            />
          </div>
        );

      default:
        return (
          <div className="p-6 bg-gray-100 rounded-lg">
            <p className="text-gray-600">Unknown section type: {section.type}</p>
          </div>
        );
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Lesson Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          {lessonContent.title}
        </h1>
        {lessonContent.description && (
          <p className="text-gray-600 mb-4">{lessonContent.description}</p>
        )}
        
        {/* Progress Bar */}
        <ProgressBar 
          progress={progressPercentage} 
          className="mb-4"
        />
        
        <div className="flex items-center justify-between text-sm text-gray-500">
          <span>
            Section {currentSectionIndex + 1} of {lessonContent.sections.length}
          </span>
          <span>
            {completedSections} / {lessonContent.sections.length} completed
          </span>
        </div>
      </div>

      {/* Section Navigation */}
      <div className="mb-6">
        <div className="flex space-x-2 overflow-x-auto pb-2">
          {lessonContent.sections.map((section, index) => (
            <button
              key={index}
              onClick={() => handleNavigateToSection(index)}
              className={`
                flex-shrink-0 px-3 py-2 rounded-lg text-sm font-medium transition-colors
                ${index === currentSectionIndex
                  ? 'bg-blue-600 text-white'
                  : sectionCompletions[index]
                  ? 'bg-green-100 text-green-800 hover:bg-green-200'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }
              `}
            >
              {index + 1}. {section.type.replace('_', ' ')}
              {sectionCompletions[index] && (
                <span className="ml-1">✓</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Current Section Content */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        {renderSection(currentSection)}
      </div>

      {/* Navigation Controls */}
      <div className="mt-6 flex justify-between items-center">
        <button
          onClick={() => setCurrentSectionIndex(Math.max(0, currentSectionIndex - 1))}
          disabled={currentSectionIndex === 0}
          className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Previous
        </button>
        
        <div className="text-sm text-gray-500">
          Time spent: {totalTimeSpent} minutes
        </div>
        
        <button
          onClick={() => setCurrentSectionIndex(Math.min(lessonContent.sections.length - 1, currentSectionIndex + 1))}
          disabled={currentSectionIndex === lessonContent.sections.length - 1}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Next
        </button>
      </div>
    </div>
  );
};