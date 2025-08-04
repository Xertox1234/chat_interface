// Lesson content types for the learning platform

export interface ValidationRule {
  type: 'contains' | 'exact' | 'function_call' | 'output_match' | 'regex' | 'custom';
  patterns?: string[];
  expected_output?: string;
  function_name?: string;
  expected_return?: string;
  regex?: string;
  custom_validator?: string;
}

export interface LessonSection {
  type: 'introduction' | 'explanation' | 'code_example' | 'interactive_exercise' | 'quiz' | 'challenge';
  id: string;
  content?: string;
  duration?: number;
  code?: string;
  explanation?: string;
  instruction?: string;
  hint?: string;
  solution?: string;
  question?: string;
  options?: string[];
  correct?: number | string;
  validation?: ValidationRule;
}

export interface LessonContent {
  type: 'interactive_lesson';
  title: string;
  description?: string;
  learning_objectives?: string[];
  prerequisites?: string[];
  sections: LessonSection[];
  estimated_time?: number;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
}

export interface Lesson {
  id: number;
  uuid: string;
  title: string;
  slug: string;
  content: LessonContent;
  codeTemplate?: string;
  expectedOutput?: string;
  validationRules?: ValidationRule;
  orderIndex: number;
  durationMinutes?: number;
  courseInfo?: {
    title: string;
    slug: string;
    difficulty_level: number;
  };
  userProgress?: UserProgress;
}

export interface UserProgress {
  id?: number;
  user_id: number;
  lesson_id: number;
  status: 'not_started' | 'in_progress' | 'completed' | 'needs_review';
  score: number;
  attempts: number;
  time_spent_minutes: number;
  last_code_submission?: string;
  completed_at?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Course {
  id: number;
  uuid: string;
  title: string;
  description?: string;
  slug: string;
  difficultyLevel: number;
  estimatedHours?: number;
  coverImageUrl?: string;
  prerequisites?: string[];
  instructorName?: string;
  lessonCount?: number;
  createdAt: string;
  isEnrolled?: boolean;
  enrollmentInfo?: {
    enrolledAt: string;
    progressPercentage: number;
    completedAt?: string;
  };
}

export interface CourseEnrollment {
  id: number;
  user_id: number;
  course_id: number;
  enrolled_at: string;
  completed_at?: string;
  progress_percentage: number;
}

// API Response types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface LessonApiResponse {
  lesson: Lesson;
}

export interface CoursesApiResponse {
  courses: Course[];
}

export interface ProgressUpdateRequest {
  status?: 'not_started' | 'in_progress' | 'completed' | 'needs_review';
  score?: number;
  timeSpent?: number;
  codeSubmission?: string;
}

export interface ValidationResult {
  isValid: boolean;
  feedback: string;
  score: number;
  hints?: Array<{from: number, to: number, message: string}>;
  errors?: Array<{from: number, to: number, message: string}>;
}