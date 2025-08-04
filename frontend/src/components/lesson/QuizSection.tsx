import React, { useState } from 'react';

interface QuizSectionProps {
  question: string;
  options: string[];
  correctAnswer?: number | string;
  onSubmit: (isCorrect: boolean, score: number) => void;
}

export const QuizSection: React.FC<QuizSectionProps> = ({
  question,
  options,
  correctAnswer,
  onSubmit
}) => {
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);

  const handleSubmit = () => {
    if (selectedAnswer === null) return;

    const correct = selectedAnswer === correctAnswer;
    setIsCorrect(correct);
    setSubmitted(true);
    
    const score = correct ? 100 : 0;
    setTimeout(() => {
      onSubmit(correct, score);
    }, 2000); // Show result for 2 seconds before continuing
  };

  const handleReset = () => {
    setSelectedAnswer(null);
    setSubmitted(false);
    setIsCorrect(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-indigo-800 mb-4">Quiz Question</h3>
        <p className="text-indigo-700 text-lg mb-6">{question}</p>
        
        <div className="space-y-3">
          {options.map((option, index) => (
            <label
              key={index}
              className={`
                flex items-center p-4 rounded-lg border-2 cursor-pointer transition-all
                ${selectedAnswer === index
                  ? submitted
                    ? index === correctAnswer
                      ? 'border-green-500 bg-green-50'
                      : 'border-red-500 bg-red-50'
                    : 'border-indigo-500 bg-indigo-50'
                  : submitted && index === correctAnswer
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-25'
                }
                ${submitted ? 'cursor-default' : 'cursor-pointer'}
              `}
            >
              <input
                type="radio"
                name="quiz-option"
                value={index}
                checked={selectedAnswer === index}
                onChange={() => !submitted && setSelectedAnswer(index)}
                disabled={submitted}
                className="sr-only"
              />
              <div className={`
                flex items-center justify-center w-6 h-6 rounded-full border-2 mr-3
                ${selectedAnswer === index
                  ? submitted
                    ? index === correctAnswer
                      ? 'border-green-500 bg-green-500'
                      : 'border-red-500 bg-red-500'
                    : 'border-indigo-500 bg-indigo-500'
                  : submitted && index === correctAnswer
                  ? 'border-green-500 bg-green-500'
                  : 'border-gray-300'
                }
              `}>
                {selectedAnswer === index && (
                  <div className="w-2 h-2 bg-white rounded-full" />
                )}
                {submitted && index === correctAnswer && selectedAnswer !== index && (
                  <div className="w-2 h-2 bg-white rounded-full" />
                )}
              </div>
              
              <span className={`
                flex-1 text-left
                ${selectedAnswer === index
                  ? submitted
                    ? index === correctAnswer
                      ? 'text-green-800 font-medium'
                      : 'text-red-800 font-medium'
                    : 'text-indigo-800 font-medium'
                  : submitted && index === correctAnswer
                  ? 'text-green-800 font-medium'
                  : 'text-gray-700'
                }
              `}>
                {option}
              </span>
              
              {submitted && (
                <div className="ml-3">
                  {index === correctAnswer ? (
                    <span className="text-green-600 text-xl">✓</span>
                  ) : selectedAnswer === index ? (
                    <span className="text-red-600 text-xl">✗</span>
                  ) : null}
                </div>
              )}
            </label>
          ))}
        </div>
      </div>

      {/* Result feedback */}
      {submitted && (
        <div className={`
          p-4 rounded-lg border-2 text-center
          ${isCorrect 
            ? 'border-green-500 bg-green-50' 
            : 'border-red-500 bg-red-50'
          }
        `}>
          <div className={`text-2xl mb-2 ${isCorrect ? 'text-green-600' : 'text-red-600'}`}>
            {isCorrect ? '🎉' : '❌'}
          </div>
          <p className={`font-medium ${isCorrect ? 'text-green-800' : 'text-red-800'}`}>
            {isCorrect 
              ? 'Correct! Well done!' 
              : `Incorrect. The correct answer was: ${options[correctAnswer as number]}`
            }
          </p>
          <p className={`text-sm mt-1 ${isCorrect ? 'text-green-600' : 'text-red-600'}`}>
            Score: {isCorrect ? '100' : '0'}/100
          </p>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex justify-between">
        {submitted ? (
          <button
            onClick={handleReset}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Try Again
          </button>
        ) : (
          <div></div>
        )}
        
        <button
          onClick={handleSubmit}
          disabled={selectedAnswer === null || submitted}
          className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {submitted ? 'Submitted' : 'Submit Answer'}
        </button>
      </div>
    </div>
  );
};