import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';

interface CourseFormData {
  title: string;
  description: string;
  slug: string;
  difficulty_level: number;
  estimated_hours: number;
  cover_image_url: string;
  prerequisites: string[];
}

interface CourseCreatorProps {
  courseId?: number; // For editing existing courses
  onSave?: (course: any) => void;
  onCancel?: () => void;
}

export const CourseCreator: React.FC<CourseCreatorProps> = ({
  courseId,
  onSave,
  onCancel
}) => {
  const { tokens } = useAuth();
  const [formData, setFormData] = useState<CourseFormData>({
    title: '',
    description: '',
    slug: '',
    difficulty_level: 1,
    estimated_hours: 1,
    cover_image_url: '',
    prerequisites: []
  });
  const [prerequisiteInput, setPrerequisiteInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof CourseFormData, string>>>({});
  const [isEditMode, setIsEditMode] = useState(false);

  // Load existing course data if editing
  useEffect(() => {
    if (courseId) {
      setIsEditMode(true);
      loadCourseData(courseId);
    }
  }, [courseId]);

  const loadCourseData = async (id: number) => {
    try {
      const response = await fetch(`http://localhost:9000/api/courses/${id}`, {
        headers: {
          'Authorization': `Bearer ${tokens?.accessToken}`
        }
      });

      if (response.ok) {
        const result = await response.json();
        const course = result.data.course;
        setFormData({
          title: course.title || '',
          description: course.description || '',
          slug: course.slug || '',
          difficulty_level: course.difficultyLevel || 1,
          estimated_hours: course.estimatedHours || 1,
          cover_image_url: course.coverImageUrl || '',
          prerequisites: course.prerequisites || []
        });
      }
    } catch (error) {
      console.error('Failed to load course:', error);
    }
  };

  // Auto-generate slug from title
  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  };

  const handleInputChange = (field: keyof CourseFormData, value: any) => {
    const newFormData = { ...formData, [field]: value };
    
    // Auto-generate slug when title changes
    if (field === 'title' && !isEditMode) {
      newFormData.slug = generateSlug(value);
    }
    
    setFormData(newFormData);
    
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const addPrerequisite = () => {
    if (prerequisiteInput.trim() && !formData.prerequisites.includes(prerequisiteInput.trim())) {
      handleInputChange('prerequisites', [...formData.prerequisites, prerequisiteInput.trim()]);
      setPrerequisiteInput('');
    }
  };

  const removePrerequisite = (index: number) => {
    const newPrerequisites = formData.prerequisites.filter((_, i) => i !== index);
    handleInputChange('prerequisites', newPrerequisites);
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof CourseFormData, string>> = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    }

    if (!formData.slug.trim()) {
      newErrors.slug = 'Slug is required';
    } else if (!/^[a-z0-9-]+$/.test(formData.slug)) {
      newErrors.slug = 'Slug can only contain lowercase letters, numbers, and hyphens';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    }

    if (formData.difficulty_level < 1 || formData.difficulty_level > 5) {
      newErrors.difficulty_level = 'Difficulty level must be between 1 and 5';
    }

    if (formData.estimated_hours < 1) {
      newErrors.estimated_hours = 'Estimated hours must be at least 1';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const url = isEditMode 
        ? `http://localhost:9000/api/courses/${courseId}`
        : 'http://localhost:9000/api/courses';
      
      const method = isEditMode ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokens?.accessToken}`
        },
        body: JSON.stringify(formData)
      });

      const result = await response.json();

      if (result.success) {
        onSave?.(result.data.course);
      } else {
        throw new Error(result.error || 'Failed to save course');
      }
    } catch (error) {
      console.error('Course save error:', error);
      // You might want to show an error notification here
    } finally {
      setIsLoading(false);
    }
  };

  const difficultyLevels = [
    { value: 1, label: 'Beginner', color: 'bg-green-100 text-green-800' },
    { value: 2, label: 'Elementary', color: 'bg-blue-100 text-blue-800' },
    { value: 3, label: 'Intermediate', color: 'bg-yellow-100 text-yellow-800' },
    { value: 4, label: 'Advanced', color: 'bg-orange-100 text-orange-800' },
    { value: 5, label: 'Expert', color: 'bg-red-100 text-red-800' }
  ];

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-gray-900">
            {isEditMode ? 'Edit Course' : 'Create New Course'}
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            {isEditMode ? 'Update course information and settings' : 'Set up a new course for your students'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Title */}
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
              Course Title *
            </label>
            <input
              type="text"
              id="title"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.title ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="e.g., JavaScript Fundamentals"
            />
            {errors.title && (
              <p className="mt-1 text-sm text-red-600">{errors.title}</p>
            )}
          </div>

          {/* Slug */}
          <div>
            <label htmlFor="slug" className="block text-sm font-medium text-gray-700 mb-2">
              URL Slug *
            </label>
            <div className="flex items-center">
              <span className="text-sm text-gray-500 mr-2">example.com/courses/</span>
              <input
                type="text"
                id="slug"
                value={formData.slug}
                onChange={(e) => handleInputChange('slug', e.target.value)}
                className={`flex-1 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  errors.slug ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="javascript-fundamentals"
              />
            </div>
            {errors.slug && (
              <p className="mt-1 text-sm text-red-600">{errors.slug}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
              Description *
            </label>
            <textarea
              id="description"
              rows={4}
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.description ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="Describe what students will learn in this course..."
            />
            {errors.description && (
              <p className="mt-1 text-sm text-red-600">{errors.description}</p>
            )}
          </div>

          {/* Difficulty Level */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Difficulty Level *
            </label>
            <div className="grid grid-cols-5 gap-3">
              {difficultyLevels.map((level) => (
                <button
                  key={level.value}
                  type="button"
                  onClick={() => handleInputChange('difficulty_level', level.value)}
                  className={`p-3 rounded-lg border-2 text-center transition-all ${
                    formData.difficulty_level === level.value
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="text-lg font-bold">{level.value}</div>
                  <div className={`text-xs px-2 py-1 rounded-full mt-1 ${level.color}`}>
                    {level.label}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Estimated Hours */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="estimated_hours" className="block text-sm font-medium text-gray-700 mb-2">
                Estimated Hours
              </label>
              <input
                type="number"
                id="estimated_hours"
                min="1"
                max="1000"
                value={formData.estimated_hours}
                onChange={(e) => handleInputChange('estimated_hours', parseInt(e.target.value) || 1)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Cover Image URL */}
            <div>
              <label htmlFor="cover_image_url" className="block text-sm font-medium text-gray-700 mb-2">
                Cover Image URL
              </label>
              <input
                type="url"
                id="cover_image_url"
                value={formData.cover_image_url}
                onChange={(e) => handleInputChange('cover_image_url', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="https://example.com/image.jpg"
              />
            </div>
          </div>

          {/* Prerequisites */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Prerequisites
            </label>
            <div className="flex items-center space-x-2 mb-3">
              <input
                type="text"
                value={prerequisiteInput}
                onChange={(e) => setPrerequisiteInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addPrerequisite())}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Add a prerequisite course..."
              />
              <button
                type="button"
                onClick={addPrerequisite}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
              >
                Add
              </button>
            </div>
            {formData.prerequisites.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {formData.prerequisites.map((prereq, index) => (
                  <div
                    key={index}
                    className="flex items-center bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm"
                  >
                    <span>{prereq}</span>
                    <button
                      type="button"
                      onClick={() => removePrerequisite(index)}
                      className="ml-2 text-blue-600 hover:text-blue-800"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-4 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onCancel}
              className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {isLoading ? 'Saving...' : isEditMode ? 'Update Course' : 'Create Course'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};