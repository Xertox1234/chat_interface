// Database Types for Learning Platform

export type UserRole = 'student' | 'instructor' | 'admin';
export type ProgressStatus = 'not_started' | 'in_progress' | 'completed' | 'needs_review';

export interface User {
  id: number;
  uuid: string;
  email: string;
  password_hash: string;
  first_name?: string;
  last_name?: string;
  role: UserRole;
  avatar_url?: string;
  email_verified: boolean;
  last_login?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface Course {
  id: number;
  uuid: string;
  title: string;
  description?: string;
  slug: string;
  creator_id?: number;
  published: boolean;
  difficulty_level: number;
  estimated_hours?: number;
  cover_image_url?: string;
  prerequisites?: string[];
  created_at: Date;
  updated_at: Date;
}

export interface Lesson {
  id: number;
  uuid: string;
  course_id: number;
  title: string;
  slug: string;
  content: any; // JSONB content
  code_template?: string;
  expected_output?: string;
  validation_rules?: any; // JSONB validation rules
  order_index: number;
  duration_minutes?: number;
  is_published: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface UserProgress {
  id: number;
  user_id: number;
  lesson_id: number;
  status: ProgressStatus;
  score: number;
  attempts: number;
  time_spent_minutes: number;
  last_code_submission?: string;
  completed_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface CourseEnrollment {
  id: number;
  user_id: number;
  course_id: number;
  enrolled_at: Date;
  completed_at?: Date;
  progress_percentage: number;
}

export interface Achievement {
  id: number;
  uuid: string;
  name: string;
  description?: string;
  icon_name?: string;
  points: number;
  criteria?: any; // JSONB criteria
  is_active: boolean;
  created_at: Date;
}

export interface UserAchievement {
  id: number;
  user_id: number;
  achievement_id: number;
  earned_at: Date;
}

export interface UserSession {
  id: number;
  user_id: number;
  refresh_token: string;
  expires_at: Date;
  created_at: Date;
  last_used: Date;
  user_agent?: string;
  ip_address?: string;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T = any> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Authentication Types
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface JWTPayload {
  userId: number;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

// Request Types
export interface CreateUserRequest {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  role?: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CreateCourseRequest {
  title: string;
  description?: string;
  slug: string;
  difficulty_level?: number;
  estimated_hours?: number;
  cover_image_url?: string;
  prerequisites?: string[];
}

export interface CreateLessonRequest {
  course_id: number;
  title: string;
  slug: string;
  content: any;
  code_template?: string;
  expected_output?: string;
  validation_rules?: any;
  order_index: number;
  duration_minutes?: number;
}

export interface UpdateProgressRequest {
  lesson_id: number;
  status?: ProgressStatus;
  score?: number;
  time_spent_minutes?: number;
  code_submission?: string;
}