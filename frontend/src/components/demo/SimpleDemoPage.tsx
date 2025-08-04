import React, { useState } from 'react';

interface DemoStep {
  id: number;
  title: string;
  instruction: string;
  codeTemplate: string;
  expectedCode: string;
  hints: string[];
}

const demoSteps: DemoStep[] = [
  {
    id: 1,
    title: "Welcome to JavaScript!",
    instruction: "🎉 Welcome to your first JavaScript lesson! Today we're going to create your very first program together. Programming is like giving instructions to a computer - and JavaScript is one of the most popular languages for building websites and apps. Let's start this exciting journey!",
    codeTemplate: "// Welcome to JavaScript!\n// Today we will create your first program together!\n",
    expectedCode: "",
    hints: ["This is an introduction step - just click 'Next' to continue learning about JavaScript!"]
  },
  {
    id: 2,
    title: "Declare Your First Variable",
    instruction: "Perfect! Now let's create a variable. Think of a variable as a labeled box that stores information. We'll use the 'let' keyword to create a variable called 'message' and store the text 'Hello, World!' inside it. This is a programming tradition - your first program should greet the world!",
    codeTemplate: "// Step 1: Create a variable to store our message\n// Use let to declare a variable called message\n// Set it equal to \"Hello, World!\"\n\nlet message = \"Hello, World!\";",
    expectedCode: 'let message = "Hello, World!";',
    hints: ["Use 'let' followed by the variable name", "Put text in quotes", "Don't forget the semicolon"]
  },
  {
    id: 3,
    title: "Display Your Message",
    instruction: "Excellent work on creating your variable! Now let's display it using console.log(). Think of console.log() as a window that shows us what's happening in our program. When we put our 'message' variable inside console.log(), it will display the text we stored!",
    codeTemplate: "// Step 2: Display the message\n// Use console.log() to show our message\n\nlet message = \"Hello, World!\";\nconsole.log(message);",
    expectedCode: 'console.log(message);',
    hints: ["Use console.log()", "Put the variable name inside the parentheses", "Check the output in the console"]
  },
  {
    id: 4,
    title: "Congratulations!",
    instruction: "🎊 Congratulations! You've just written your first JavaScript program! You learned how to create a variable with 'let' and display output with 'console.log()'. These are fundamental building blocks that you'll use in every program you write. You should be proud - many professional developers started exactly where you are now!",
    codeTemplate: "let message = \"Hello, World!\";\nconsole.log(message);",
    expectedCode: "",
    hints: ["Great job! You've completed the basics. Feel free to experiment with different text in your variable."]
  }
];

const SimpleDemoPage: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [userCode, setUserCode] = useState(demoSteps[0].codeTemplate);
  const [showHint, setShowHint] = useState(false);

  const currentStepData = demoSteps.find(step => step.id === currentStep) || demoSteps[0];

  const handleNext = () => {
    if (currentStep < demoSteps.length) {
      const nextStep = currentStep + 1;
      setCurrentStep(nextStep);
      const nextStepData = demoSteps.find(step => step.id === nextStep);
      if (nextStepData) {
        setUserCode(nextStepData.codeTemplate);
      }
      setShowHint(false);
    }
  };

  const handleCodeChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setUserCode(e.target.value);
  };

  const toggleHint = () => {
    setShowHint(!showHint);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
          🚀 AI-Guided Learning Demo
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          JavaScript Fundamentals for Beginners • Step {currentStep} of {demoSteps.length}
        </p>
      </div>

      {/* Main Content */}
      <div className="flex flex-col lg:flex-row h-[calc(100vh-80px)]">
        {/* Left Panel - Instructions */}
        <div className="lg:w-2/5 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 p-6">
          <div className="space-y-6">
            {/* Agent Window */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-700 dark:to-gray-800 rounded-lg p-6 border border-blue-200 dark:border-gray-600">
              <div className="flex items-start space-x-3">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white font-bold">
                  AI
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-800 dark:text-white mb-2">
                    {currentStepData.title}
                  </h3>
                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    {currentStepData.instruction}
                  </p>
                </div>
              </div>
            </div>

            {/* Hint Section */}
            <div className="space-y-3">
              <button
                onClick={toggleHint}
                className="flex items-center space-x-2 text-amber-600 hover:text-amber-700 font-medium"
              >
                <span>💡</span>
                <span>Need a hint?</span>
              </button>
              
              {showHint && (
                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
                  <p className="text-amber-800 dark:text-amber-200">
                    {currentStepData.hints[0]}
                  </p>
                </div>
              )}
            </div>

            {/* Progress */}
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
              <h4 className="font-semibold text-gray-800 dark:text-white mb-2">Progress</h4>
              <div className="flex space-x-2">
                {demoSteps.map((step) => (
                  <div
                    key={step.id}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                      step.id <= currentStep
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-300 dark:bg-gray-600 text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    {step.id <= currentStep ? '✓' : step.id}
                  </div>
                ))}
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                {currentStep - 1} of {demoSteps.length} steps completed
              </p>
            </div>
          </div>
        </div>

        {/* Right Panel - Code Editor */}
        <div className="lg:w-3/5 bg-gray-50 dark:bg-gray-900 p-6">
          <div className="h-full flex flex-col space-y-4">
            <div className="flex-1 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
              <div className="bg-gray-100 dark:bg-gray-700 px-4 py-2 border-b border-gray-200 dark:border-gray-600">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                  script.js
                </span>
              </div>
              <textarea
                value={userCode}
                onChange={handleCodeChange}
                className="w-full h-full p-4 bg-transparent text-gray-800 dark:text-gray-200 font-mono text-sm resize-none focus:outline-none"
                placeholder="Write your JavaScript code here..."
                style={{ minHeight: '300px' }}
              />
            </div>

            {/* Console Output */}
            <div className="bg-black text-green-400 rounded-lg p-4 font-mono text-sm">
              <div className="mb-2 text-gray-400">Console Output:</div>
              {userCode.includes('console.log') && userCode.includes('message') && (
                <div>Hello, World!</div>
              )}
            </div>

            {/* Next Button */}
            <div className="flex justify-end">
              <button
                onClick={handleNext}
                disabled={currentStep >= demoSteps.length}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium rounded-lg transition-colors"
              >
                {currentStep >= demoSteps.length ? 'Demo Complete! 🎉' : 'Next Step →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimpleDemoPage;