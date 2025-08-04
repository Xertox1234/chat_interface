import React, { useState, useEffect } from 'react';
import { Zap, BookOpen, Clock, Target, Users, CheckCircle, AlertCircle } from 'lucide-react';
import { apiRequest } from '../../utils/api';

interface CourseGenerationForm {
  courseId: string;
  courseTitle: string;
  learningGoals: string[];
  targetAudience: string;
  difficultyLevel: number;
  subjectArea: string;
  estimatedLessons: number;
  prerequisites: string[];
  planningMode: 'comprehensive' | 'outline' | 'adaptive';
}

interface CoursePlan {
  modules: Array<{
    title: string;
    objectives: string[];
    estimatedSteps: number;
    difficultyLevel: number;
    position: number;
    dependencies: string[];
    keyTopics: string[];
  }>;
  estimatedCompletionTime: number;
  recommendedPacing: {
    beginner: number;
    intermediate: number;
    advanced: number;
  };
  qualityAssessment: {
    contentCoverage: number;
    difficultyProgression: number;
    learningObjectiveAlignment: number;
    pedagogicalSoundness: number;
  };
}

interface GenerationStatus {
  sessionId: string;
  status: 'planning' | 'generating' | 'reviewing' | 'completed' | 'failed';
  progress: {
    totalModules: number;
    completedModules: number;
    currentModule?: string;
    errors: string[];
  };
}

const CourseGenerator: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<'form' | 'plan' | 'generating' | 'completed'>('form');
  const [form, setForm] = useState<CourseGenerationForm>({
    courseId: '',
    courseTitle: '',
    learningGoals: [''],
    targetAudience: 'beginners',
    difficultyLevel: 2,
    subjectArea: 'javascript',
    estimatedLessons: 8,
    prerequisites: [],
    planningMode: 'comprehensive'
  });
  const [coursePlan, setCoursePlan] = useState<CoursePlan | null>(null);
  const [generationStatus, setGenerationStatus] = useState<GenerationStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availableCourses, setAvailableCourses] = useState<Array<{ id: number; title: string }>>([]);


  useEffect(() => {
    loadAvailableCourses();
  }, []);

  useEffect(() => {
    if (generationStatus && generationStatus.status === 'generating') {
      const interval = setInterval(() => {
        checkGenerationStatus(generationStatus.sessionId);
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [generationStatus]);

  const loadAvailableCourses = async () => {
    try {
      const data = await apiRequest('/api/courses', {
        method: 'GET'
      });
      setAvailableCourses(data.data?.courses || []);
    } catch (err) {
      console.error('CourseGenerator: Failed to load courses:', err);
      setError(`Failed to load courses: ${(err as Error).message}`);
    }
  };

  const handleInputChange = (field: keyof CourseGenerationForm, value: any) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const addLearningGoal = () => {
    setForm(prev => ({
      ...prev,
      learningGoals: [...prev.learningGoals, '']
    }));
  };

  const updateLearningGoal = (index: number, value: string) => {
    setForm(prev => ({
      ...prev,
      learningGoals: prev.learningGoals.map((goal, i) => i === index ? value : goal)
    }));
  };

  const removeLearningGoal = (index: number) => {
    setForm(prev => ({
      ...prev,
      learningGoals: prev.learningGoals.filter((_, i) => i !== index)
    }));
  };

  const generateCoursePlan = async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await apiRequest('/api/ai-generation/courses/plan', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          learningGoals: form.learningGoals.filter(goal => goal.trim() !== '')
        })
      });

      setCoursePlan(data.data);
      setCurrentStep('plan');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate course plan');
    } finally {
      setLoading(false);
    }
  };

  const startCourseGeneration = async () => {
    if (!coursePlan) return;

    try {
      setLoading(true);
      setError(null);

      const data = await apiRequest('/api/ai-generation/courses/generate', {
        method: 'POST',
        body: JSON.stringify({
          coursePlan,
          planningRequest: form
        })
      });

      setGenerationStatus(data.data);
      setCurrentStep('generating');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start course generation');
    } finally {
      setLoading(false);
    }
  };

  const checkGenerationStatus = async (sessionId: string) => {
    try {
      const data = await apiRequest(`/api/ai-generation/courses/status/${sessionId}`, {
        method: 'GET'
      });

      setGenerationStatus(data.data);

      if (data.data.status === 'completed') {
        setCurrentStep('completed');
      } else if (data.data.status === 'failed') {
        setError('Course generation failed. Please check the logs for details.');
      }
    } catch (err) {
      console.warn('Failed to check generation status:', err);
    }
  };

  const resetForm = () => {
    setCurrentStep('form');
    setForm({
      courseId: '',
      courseTitle: '',
      learningGoals: [''],
      targetAudience: 'beginners',
      difficultyLevel: 2,
      subjectArea: 'javascript',
      estimatedLessons: 8,
      prerequisites: [],
      planningMode: 'comprehensive'
    });
    setCoursePlan(null);
    setGenerationStatus(null);
    setError(null);
  };

  const renderFormStep = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Course Configuration</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Target Course
            </label>
            <select
              value={form.courseId}
              onChange={(e) => {
                const selectedCourse = availableCourses.find(c => c.id.toString() === e.target.value);
                handleInputChange('courseId', e.target.value);
                if (selectedCourse) {
                  handleInputChange('courseTitle', selectedCourse.title);
                }
              }}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
              required
            >
              <option value="">Select a course</option>
              {availableCourses.map(course => (
                <option key={course.id} value={course.id}>{course.title}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Subject Area
            </label>
            <select
              value={form.subjectArea}
              onChange={(e) => handleInputChange('subjectArea', e.target.value)}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            >
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="react">React</option>
              <option value="nodejs">Node.js</option>
              <option value="html">HTML/CSS</option>
              <option value="database">Database</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Target Audience
            </label>
            <select
              value={form.targetAudience}
              onChange={(e) => handleInputChange('targetAudience', e.target.value)}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            >
              <option value="beginners">Beginners</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="professionals">Professionals</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Difficulty Level (1-5)
            </label>
            <select
              value={form.difficultyLevel}
              onChange={(e) => handleInputChange('difficultyLevel', parseInt(e.target.value))}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            >
              {[1, 2, 3, 4, 5].map(level => (
                <option key={level} value={level}>Level {level}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Estimated Lessons
            </label>
            <input
              type="number"
              min="3"
              max="20"
              value={form.estimatedLessons}
              onChange={(e) => handleInputChange('estimatedLessons', parseInt(e.target.value))}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Planning Mode
            </label>
            <select
              value={form.planningMode}
              onChange={(e) => handleInputChange('planningMode', e.target.value)}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            >
              <option value="comprehensive">Comprehensive</option>
              <option value="outline">Outline Only</option>
              <option value="adaptive">Adaptive</option>
            </select>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Learning Goals
        </label>
        {form.learningGoals.map((goal, index) => (
          <div key={index} className="flex mb-2">
            <input
              type="text"
              value={goal}
              onChange={(e) => updateLearningGoal(index, e.target.value)}
              placeholder="Enter a learning goal..."
              className="flex-1 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
            />
            {form.learningGoals.length > 1 && (
              <button
                type="button"
                onClick={() => removeLearningGoal(index)}
                className="ml-2 px-3 py-2 text-red-600 hover:text-red-500"
              >
                Remove
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={addLearningGoal}
          className="mt-2 text-sm text-blue-600 hover:text-blue-500"
        >
          + Add Learning Goal
        </button>
      </div>

      <div className="flex justify-between">
        <div></div>
        <button
          onClick={generateCoursePlan}
          disabled={loading || !form.courseId || form.learningGoals.every(g => !g.trim())}
          className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
        >
          {loading ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              Generating Plan...
            </>
          ) : (
            <>
              <Zap className="w-4 h-4 mr-2" />
              Generate Course Plan
            </>
          )}
        </button>
      </div>
    </div>
  );

  const renderPlanStep = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Generated Course Plan</h3>
        <div className="flex space-x-2">
          <button
            onClick={() => setCurrentStep('form')}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Back to Form
          </button>
          <button
            onClick={startCourseGeneration}
            disabled={loading}
            className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 flex items-center"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Starting...
              </>
            ) : (
              <>
                <BookOpen className="w-4 h-4 mr-2" />
                Generate Course Content
              </>
            )}
          </button>
        </div>
      </div>

      {coursePlan && (
        <div className="space-y-6">
          {/* Overview Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="flex items-center">
                <BookOpen className="w-8 h-8 text-blue-600" />
                <div className="ml-3">
                  <p className="text-sm font-medium text-blue-600">Total Modules</p>
                  <p className="text-2xl font-bold text-blue-900">{coursePlan.modules.length}</p>
                </div>
              </div>
            </div>
            
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="flex items-center">
                <Clock className="w-8 h-8 text-green-600" />
                <div className="ml-3">
                  <p className="text-sm font-medium text-green-600">Est. Time</p>
                  <p className="text-2xl font-bold text-green-900">{Math.round(coursePlan.estimatedCompletionTime / 60)}h</p>
                </div>
              </div>
            </div>

            <div className="bg-purple-50 p-4 rounded-lg">
              <div className="flex items-center">
                <Target className="w-8 h-8 text-purple-600" />
                <div className="ml-3">
                  <p className="text-sm font-medium text-purple-600">Quality Score</p>
                  <p className="text-2xl font-bold text-purple-900">
                    {Math.round(Object.values(coursePlan.qualityAssessment).reduce((a, b) => a + b, 0) / 4 * 100)}%
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-orange-50 p-4 rounded-lg">
              <div className="flex items-center">
                <Users className="w-8 h-8 text-orange-600" />
                <div className="ml-3">
                  <p className="text-sm font-medium text-orange-600">Pacing</p>
                  <p className="text-2xl font-bold text-orange-900">{coursePlan.recommendedPacing.intermediate}w</p>
                </div>
              </div>
            </div>
          </div>

          {/* Modules List */}
          <div>
            <h4 className="text-md font-medium text-gray-900 mb-4">Course Modules</h4>
            <div className="space-y-3">
              {coursePlan.modules.map((module, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h5 className="font-medium text-gray-900">{module.title}</h5>
                      <p className="text-sm text-gray-600 mt-1">
                        {module.estimatedSteps} steps • Difficulty Level {module.difficultyLevel}
                      </p>
                      <div className="mt-2">
                        <p className="text-sm text-gray-700 font-medium">Learning Objectives:</p>
                        <ul className="text-sm text-gray-600 list-disc list-inside mt-1">
                          {module.objectives.map((objective, objIndex) => (
                            <li key={objIndex}>{objective}</li>
                          ))}
                        </ul>
                      </div>
                      {module.dependencies.length > 0 && (
                        <div className="mt-2">
                          <p className="text-sm text-gray-700 font-medium">Prerequisites:</p>
                          <p className="text-sm text-gray-600">{module.dependencies.join(', ')}</p>
                        </div>
                      )}
                    </div>
                    <div className="text-right text-sm text-gray-500">
                      Module {module.position}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderGeneratingStep = () => (
    <div className="text-center space-y-6">
      <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto"></div>
      
      <div>
        <h3 className="text-lg font-medium text-gray-900">Generating Course Content</h3>
        <p className="text-gray-600 mt-2">This may take several minutes...</p>
      </div>

      {generationStatus && (
        <div className="bg-gray-50 rounded-lg p-6 max-w-md mx-auto">
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-sm text-gray-600 mb-2">
                <span>Progress</span>
                <span>{generationStatus.progress.completedModules} / {generationStatus.progress.totalModules}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{
                    width: `${(generationStatus.progress.completedModules / generationStatus.progress.totalModules) * 100}%`
                  }}
                ></div>
              </div>
            </div>

            {generationStatus.progress.currentModule && (
              <div>
                <p className="text-sm text-gray-600">Currently generating:</p>
                <p className="text-sm font-medium text-gray-900">{generationStatus.progress.currentModule}</p>
              </div>
            )}

            {generationStatus.progress.errors.length > 0 && (
              <div>
                <p className="text-sm text-red-600 font-medium">Errors:</p>
                <ul className="text-sm text-red-600 list-disc list-inside">
                  {generationStatus.progress.errors.map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  const renderCompletedStep = () => (
    <div className="text-center space-y-6">
      <CheckCircle className="w-16 h-16 text-green-600 mx-auto" />
      
      <div>
        <h3 className="text-lg font-medium text-gray-900">Course Generation Complete!</h3>
        <p className="text-gray-600 mt-2">
          Your course has been successfully generated with {generationStatus?.progress.totalModules} modules.
        </p>
      </div>

      <div className="flex justify-center space-x-4">
        <button
          onClick={resetForm}
          className="px-6 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Generate Another Course
        </button>
        <button
          onClick={() => window.location.href = `/courses/${form.courseId}`}
          className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          View Course
        </button>
      </div>
    </div>
  );

  return (
    <div className="bg-white shadow rounded-lg">
      <div className="px-6 py-4 border-b border-gray-200">
        <div className="flex items-center">
          <Zap className="w-6 h-6 text-blue-600 mr-3" />
          <div>
            <h2 className="text-xl font-semibold text-gray-900">AI Course Generator</h2>
            <p className="text-sm text-gray-600">Generate complete courses with AI-powered content creation</p>
          </div>
        </div>
      </div>

      {error && (
        <div className="px-6 py-4 bg-red-50 border-l-4 border-red-400">
          <div className="flex">
            <AlertCircle className="h-5 w-5 text-red-400" />
            <div className="ml-3">
              <p className="text-sm text-red-700">{error}</p>
              <button
                onClick={() => setError(null)}
                className="mt-2 text-sm text-red-600 underline hover:text-red-500"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="px-6 py-6">
        {currentStep === 'form' && renderFormStep()}
        {currentStep === 'plan' && renderPlanStep()}
        {currentStep === 'generating' && renderGeneratingStep()}
        {currentStep === 'completed' && renderCompletedStep()}
      </div>
    </div>
  );
};

export default CourseGenerator;