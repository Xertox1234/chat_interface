import React, { useState, useEffect } from 'react';
import { type LessonSection, type LessonContent } from '../../types/lesson';
import { CodeEditor } from '../lesson/CodeEditor';
import { useAuth } from '../../contexts/AuthContext';

interface LessonEditorProps {
  courseId: number;
  lessonId?: number;
  onSave?: (lesson: any) => void;
  onCancel?: () => void;
}

export const LessonEditor: React.FC<LessonEditorProps> = ({
  courseId,
  lessonId,
  onSave,
  onCancel
}) => {
  const { tokens } = useAuth();
  const [lessonData, setLessonData] = useState<{
    title: string;
    slug: string;
    order_index: number;
    duration_minutes: number;
    content: LessonContent;
  }>({
    title: '',
    slug: '',
    order_index: 1,
    duration_minutes: 15,
    content: {
      type: 'interactive_lesson',
      title: '',
      description: '',
      sections: []
    }
  });

  const [currentSectionIndex, setCurrentSectionIndex] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Load existing lesson if editing
  useEffect(() => {
    if (lessonId) {
      loadLessonData(lessonId);
    }
  }, [lessonId]);

  const loadLessonData = async (id: number) => {
    try {
      const response = await fetch(`http://localhost:9000/api/lessons/${id}`, {
        headers: {
          'Authorization': `Bearer ${tokens?.accessToken}`
        }
      });

      if (response.ok) {
        const result = await response.json();
        const lesson = result.data.lesson;
        setLessonData({
          title: lesson.title,
          slug: lesson.slug,
          order_index: lesson.orderIndex,
          duration_minutes: lesson.durationMinutes || 15,
          content: lesson.content
        });
      }
    } catch (error) {
      console.error('Failed to load lesson:', error);
    }
  };

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  };

  const updateLessonField = (field: string, value: any) => {
    setLessonData(prev => {
      const updated = { ...prev, [field]: value };
      
      // Auto-generate slug from title
      if (field === 'title' && !lessonId) {
        updated.slug = generateSlug(value);
        updated.content = { ...updated.content, title: value };
      }
      
      return updated;
    });
  };

  const addSection = (type: LessonSection['type']) => {
    const newSection: LessonSection = {
      type,
      id: `section-${Date.now()}`,
      content: type === 'introduction' ? 'Welcome to this lesson...' : '',
      instruction: type === 'interactive_exercise' || type === 'challenge' ? 'Complete the following task...' : undefined,
      question: type === 'quiz' ? 'What is the correct answer?' : undefined,
      options: type === 'quiz' ? ['Option A', 'Option B', 'Option C', 'Option D'] : undefined,
      correct: type === 'quiz' ? 0 : undefined,
      code: type === 'code_example' || type === 'interactive_exercise' || type === 'challenge' ? '// Your code here\n' : undefined,
    };

    setLessonData(prev => ({
      ...prev,
      content: {
        ...prev.content,
        sections: [...prev.content.sections, newSection]
      }
    }));

    setCurrentSectionIndex(lessonData.content.sections.length);
  };

  const updateSection = (index: number, updates: Partial<LessonSection>) => {
    setLessonData(prev => ({
      ...prev,
      content: {
        ...prev.content,
        sections: prev.content.sections.map((section, i) => 
          i === index ? { ...section, ...updates } : section
        )
      }
    }));
  };

  const removeSection = (index: number) => {
    setLessonData(prev => ({
      ...prev,
      content: {
        ...prev.content,
        sections: prev.content.sections.filter((_, i) => i !== index)
      }
    }));
    
    if (currentSectionIndex === index) {
      setCurrentSectionIndex(null);
    } else if (currentSectionIndex !== null && currentSectionIndex > index) {
      setCurrentSectionIndex(currentSectionIndex - 1);
    }
  };

  const moveSectionUp = (index: number) => {
    if (index > 0) {
      setLessonData(prev => {
        const sections = [...prev.content.sections];
        [sections[index - 1], sections[index]] = [sections[index], sections[index - 1]];
        return {
          ...prev,
          content: { ...prev.content, sections }
        };
      });
    }
  };

  const moveSectionDown = (index: number) => {
    if (index < lessonData.content.sections.length - 1) {
      setLessonData(prev => {
        const sections = [...prev.content.sections];
        [sections[index], sections[index + 1]] = [sections[index + 1], sections[index]];
        return {
          ...prev,
          content: { ...prev.content, sections }
        };
      });
    }
  };

  const handleSave = async () => {
    setIsLoading(true);

    try {
      const url = lessonId 
        ? `http://localhost:9000/api/lessons/${lessonId}`
        : 'http://localhost:9000/api/lessons';
      
      const method = lessonId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokens?.accessToken}`
        },
        body: JSON.stringify({
          course_id: courseId,
          title: lessonData.title,
          slug: lessonData.slug,
          content: lessonData.content,
          order_index: lessonData.order_index,
          duration_minutes: lessonData.duration_minutes
        })
      });

      const result = await response.json();

      if (result.success) {
        onSave?.(result.data.lesson);
      } else {
        throw new Error(result.error || 'Failed to save lesson');
      }
    } catch (error) {
      console.error('Lesson save error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const sectionTypes = [
    { type: 'introduction', label: 'Introduction', icon: '👋', description: 'Welcome and overview' },
    { type: 'explanation', label: 'Explanation', icon: '📝', description: 'Concept explanation' },
    { type: 'code_example', label: 'Code Example', icon: '💻', description: 'Show example code' },
    { type: 'interactive_exercise', label: 'Interactive Exercise', icon: '✏️', description: 'Hands-on coding' },
    { type: 'quiz', label: 'Quiz', icon: '❓', description: 'Multiple choice question' },
    { type: 'challenge', label: 'Challenge', icon: '🎯', description: 'Advanced coding task' }
  ];

  const renderSectionEditor = (section: LessonSection, index: number) => {
    switch (section.type) {
      case 'introduction':
      case 'explanation':
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Content</label>
              <textarea
                rows={4}
                value={section.content || ''}
                onChange={(e) => updateSection(index, { content: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter the lesson content..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Duration (minutes)</label>
              <input
                type="number"
                min="1"
                value={section.duration || 5}
                onChange={(e) => updateSection(index, { duration: parseInt(e.target.value) || 5 })}
                className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        );

      case 'code_example':
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Explanation</label>
              <textarea
                rows={2}
                value={section.explanation || ''}
                onChange={(e) => updateSection(index, { explanation: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Explain what this code demonstrates..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Code</label>
              <CodeEditor
                initialCode={section.code || ''}
                language="javascript"
                theme="dark"
                readOnly={false}
                onChange={(code) => updateSection(index, { code })}
                className="border rounded-lg"
              />
            </div>
          </div>
        );

      case 'interactive_exercise':
      case 'challenge':
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Instructions</label>
              <textarea
                rows={3}
                value={section.instruction || ''}
                onChange={(e) => updateSection(index, { instruction: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Describe what the student should do..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Starting Code Template</label>
              <CodeEditor
                initialCode={section.code || ''}
                language="javascript"
                theme="dark"
                readOnly={false}
                onChange={(code) => updateSection(index, { code })}
                className="border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Hint (optional)</label>
              <input
                type="text"
                value={section.hint || ''}
                onChange={(e) => updateSection(index, { hint: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Provide a helpful hint..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Solution (optional)</label>
              <CodeEditor
                initialCode={section.solution || ''}
                language="javascript"
                theme="dark"
                readOnly={false}
                onChange={(code) => updateSection(index, { solution: code })}
                className="border rounded-lg"
              />
            </div>
          </div>
        );

      case 'quiz':
        return (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Question</label>
              <textarea
                rows={2}
                value={section.question || ''}
                onChange={(e) => updateSection(index, { question: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter your question..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Options</label>
              {(section.options || []).map((option, optionIndex) => (
                <div key={optionIndex} className="flex items-center space-x-2 mb-2">
                  <input
                    type="radio"
                    name={`correct-${index}`}
                    checked={section.correct === optionIndex}
                    onChange={() => updateSection(index, { correct: optionIndex })}
                    className="text-blue-600"
                  />
                  <input
                    type="text"
                    value={option}
                    onChange={(e) => {
                      const newOptions = [...(section.options || [])];
                      newOptions[optionIndex] = e.target.value;
                      updateSection(index, { options: newOptions });
                    }}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder={`Option ${optionIndex + 1}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const newOptions = (section.options || []).filter((_, i) => i !== optionIndex);
                      updateSection(index, { options: newOptions });
                    }}
                    className="text-red-600 hover:text-red-800"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  const newOptions = [...(section.options || []), ''];
                  updateSection(index, { options: newOptions });
                }}
                className="text-blue-600 hover:text-blue-800 text-sm"
              >
                + Add Option
              </button>
            </div>
          </div>
        );

      default:
        return <div>Unknown section type</div>;
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="bg-white shadow rounded-lg">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                {lessonId ? 'Edit Lesson' : 'Create New Lesson'}
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                Build an interactive lesson with multiple sections
              </p>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                {showPreview ? 'Edit' : 'Preview'}
              </button>
              <button
                onClick={onCancel}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {isLoading ? 'Saving...' : 'Save Lesson'}
              </button>
            </div>
          </div>
        </div>

        <div className="p-6">
          {!showPreview ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Lesson Settings */}
              <div className="lg:col-span-1 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Lesson Title</label>
                  <input
                    type="text"
                    value={lessonData.title}
                    onChange={(e) => updateLessonField('title', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter lesson title..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">URL Slug</label>
                  <input
                    type="text"
                    value={lessonData.slug}
                    onChange={(e) => updateLessonField('slug', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="lesson-slug"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Order</label>
                    <input
                      type="number"
                      min="1"
                      value={lessonData.order_index}
                      onChange={(e) => updateLessonField('order_index', parseInt(e.target.value) || 1)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Duration (min)</label>
                    <input
                      type="number"
                      min="1"
                      value={lessonData.duration_minutes}
                      onChange={(e) => updateLessonField('duration_minutes', parseInt(e.target.value) || 15)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                  <textarea
                    rows={3}
                    value={lessonData.content.description || ''}
                    onChange={(e) => updateLessonField('content', { ...lessonData.content, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Brief lesson description..."
                  />
                </div>

                {/* Add Section Buttons */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Add Section</label>
                  <div className="grid grid-cols-2 gap-2">
                    {sectionTypes.map((sectionType) => (
                      <button
                        key={sectionType.type}
                        onClick={() => addSection(sectionType.type as LessonSection['type'])}
                        className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-left"
                        title={sectionType.description}
                      >
                        <div className="text-lg">{sectionType.icon}</div>
                        <div className="text-xs text-gray-600">{sectionType.label}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section List & Editor */}
              <div className="lg:col-span-2">
                <div className="space-y-4">
                  <h3 className="text-lg font-medium text-gray-900">Lesson Sections</h3>
                  
                  {lessonData.content.sections.length === 0 ? (
                    <div className="text-center py-8 bg-gray-50 rounded-lg">
                      <p className="text-gray-500">No sections yet. Add a section to get started.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {lessonData.content.sections.map((section, index) => (
                        <div
                          key={section.id}
                          className={`border rounded-lg p-4 ${
                            currentSectionIndex === index ? 'border-blue-500 bg-blue-50' : 'border-gray-200'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center space-x-2">
                              <span className="text-lg">
                                {sectionTypes.find(t => t.type === section.type)?.icon}
                              </span>
                              <span className="font-medium text-gray-900">
                                {sectionTypes.find(t => t.type === section.type)?.label} #{index + 1}
                              </span>
                              <button
                                onClick={() => setCurrentSectionIndex(
                                  currentSectionIndex === index ? null : index
                                )}
                                className="text-blue-600 text-sm hover:text-blue-800"
                              >
                                {currentSectionIndex === index ? 'Collapse' : 'Edit'}
                              </button>
                            </div>
                            <div className="flex items-center space-x-1">
                              <button
                                onClick={() => moveSectionUp(index)}
                                disabled={index === 0}
                                className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                              >
                                ↑
                              </button>
                              <button
                                onClick={() => moveSectionDown(index)}
                                disabled={index === lessonData.content.sections.length - 1}
                                className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
                              >
                                ↓
                              </button>
                              <button
                                onClick={() => removeSection(index)}
                                className="p-1 text-red-600 hover:text-red-800"
                              >
                                🗑️
                              </button>
                            </div>
                          </div>
                          
                          {currentSectionIndex === index && (
                            <div className="border-t pt-3">
                              {renderSectionEditor(section, index)}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div>
              {/* Preview mode - would render the lesson using LessonPlayer */}
              <div className="text-center py-8">
                <h3 className="text-lg font-medium text-gray-900 mb-2">Lesson Preview</h3>
                <p className="text-gray-600">Preview functionality would be implemented here</p>
                <p className="text-sm text-gray-500 mt-2">
                  This would show how the lesson appears to students
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};