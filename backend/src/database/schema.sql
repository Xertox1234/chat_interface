-- Learning Platform Database Schema
-- PostgreSQL Database Schema for MVP

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Custom Types
CREATE TYPE user_role AS ENUM ('student', 'instructor', 'admin');
CREATE TYPE progress_status AS ENUM ('not_started', 'in_progress', 'completed', 'needs_review');

-- Users and Authentication
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    role user_role DEFAULT 'student',
    avatar_url TEXT,
    email_verified BOOLEAN DEFAULT false,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Course Structure
CREATE TABLE courses (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    slug VARCHAR(255) UNIQUE NOT NULL,
    creator_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    published BOOLEAN DEFAULT false,
    difficulty_level INTEGER DEFAULT 1 CHECK (difficulty_level BETWEEN 1 AND 5),
    estimated_hours INTEGER CHECK (estimated_hours > 0),
    cover_image_url TEXT,
    prerequisites TEXT[], -- Array of prerequisite course slugs
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Lessons within courses
CREATE TABLE lessons (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    content JSONB NOT NULL, -- Rich lesson content structure
    code_template TEXT,
    expected_output TEXT,
    validation_rules JSONB, -- Flexible validation criteria
    order_index INTEGER NOT NULL,
    duration_minutes INTEGER CHECK (duration_minutes > 0),
    is_published BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(course_id, slug),
    UNIQUE(course_id, order_index)
);

-- Progress Tracking
CREATE TABLE user_progress (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
    status progress_status DEFAULT 'not_started',
    score INTEGER DEFAULT 0 CHECK (score >= 0 AND score <= 100),
    attempts INTEGER DEFAULT 0 CHECK (attempts >= 0),
    time_spent_minutes INTEGER DEFAULT 0 CHECK (time_spent_minutes >= 0),
    last_code_submission TEXT,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, lesson_id)
);

-- Course Enrollment
CREATE TABLE course_enrollments (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    progress_percentage DECIMAL(5,2) DEFAULT 0.00 CHECK (progress_percentage >= 0 AND progress_percentage <= 100),
    UNIQUE(user_id, course_id)
);

-- Gamification - Achievements
CREATE TABLE achievements (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    icon_name VARCHAR(100),
    points INTEGER DEFAULT 0 CHECK (points >= 0),
    criteria JSONB, -- Flexible achievement criteria
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);

-- User Achievements
CREATE TABLE user_achievements (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    achievement_id INTEGER REFERENCES achievements(id) ON DELETE CASCADE,
    earned_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, achievement_id)
);

-- User Sessions (for JWT token management)
CREATE TABLE user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    refresh_token VARCHAR(500) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    last_used TIMESTAMP DEFAULT NOW(),
    user_agent TEXT,
    ip_address INET
);

-- Performance Indexes
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_uuid ON users(uuid);

CREATE INDEX idx_courses_published ON courses(published);
CREATE INDEX idx_courses_creator ON courses(creator_id);
CREATE INDEX idx_courses_slug ON courses(slug);
CREATE INDEX idx_courses_uuid ON courses(uuid);

CREATE INDEX idx_lessons_course_order ON lessons(course_id, order_index);
CREATE INDEX idx_lessons_slug ON lessons(course_id, slug);
CREATE INDEX idx_lessons_published ON lessons(is_published);
CREATE INDEX idx_lessons_uuid ON lessons(uuid);

CREATE INDEX idx_progress_user ON user_progress(user_id);
CREATE INDEX idx_progress_lesson ON user_progress(lesson_id);
CREATE INDEX idx_progress_status ON user_progress(status);
CREATE INDEX idx_progress_user_lesson ON user_progress(user_id, lesson_id);

CREATE INDEX idx_enrollments_user ON course_enrollments(user_id);
CREATE INDEX idx_enrollments_course ON course_enrollments(course_id);
CREATE INDEX idx_enrollments_user_course ON course_enrollments(user_id, course_id);

CREATE INDEX idx_achievements_active ON achievements(is_active);
CREATE INDEX idx_user_achievements_user ON user_achievements(user_id);

CREATE INDEX idx_sessions_user ON user_sessions(user_id);
CREATE INDEX idx_sessions_token ON user_sessions(refresh_token);
CREATE INDEX idx_sessions_expires ON user_sessions(expires_at);

-- Triggers for updated_at timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON courses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_lessons_updated_at BEFORE UPDATE ON lessons
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_progress_updated_at BEFORE UPDATE ON user_progress
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Extended lesson system tables (referenced in CLAUDE.md)

-- Lesson Steps (for step-by-step lesson progression)
CREATE TABLE lesson_steps (
    id SERIAL PRIMARY KEY,
    lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
    step_number INTEGER NOT NULL,
    step_type VARCHAR(50) NOT NULL CHECK (step_type IN ('instruction', 'code', 'quiz', 'validation', 'explanation')),
    title VARCHAR(255),
    content JSONB NOT NULL,
    code_template TEXT,
    expected_output TEXT,
    hints TEXT[],
    validation_rules JSONB,
    audio_content_hash VARCHAR(64),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(lesson_id, step_number)
);

-- Cached Audio (for TTS narration)
CREATE TABLE cached_audio (
    id SERIAL PRIMARY KEY,
    content_hash VARCHAR(64) UNIQUE NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    content_text TEXT NOT NULL,
    voice_model VARCHAR(100) DEFAULT 'nova',
    created_at TIMESTAMP DEFAULT NOW(),
    last_accessed TIMESTAMP DEFAULT NOW(),
    file_size_bytes INTEGER
);

-- User Lesson Sessions (for detailed progress tracking)
CREATE TABLE user_lesson_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
    session_id UUID DEFAULT uuid_generate_v4(),
    current_step INTEGER DEFAULT 1,
    completed_steps INTEGER[] DEFAULT '{}',
    hints_used INTEGER DEFAULT 0,
    attempts INTEGER DEFAULT 0,
    started_at TIMESTAMP DEFAULT NOW(),
    last_activity TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    UNIQUE(user_id, lesson_id, session_id)
);

-- Additional indexes for new tables
CREATE INDEX idx_lesson_steps_lesson ON lesson_steps(lesson_id);
CREATE INDEX idx_lesson_steps_number ON lesson_steps(lesson_id, step_number);
CREATE INDEX idx_lesson_steps_type ON lesson_steps(step_type);
CREATE INDEX idx_cached_audio_hash ON cached_audio(content_hash);
CREATE INDEX idx_cached_audio_accessed ON cached_audio(last_accessed);
CREATE INDEX idx_user_sessions_user_lesson ON user_lesson_sessions(user_id, lesson_id);
CREATE INDEX idx_user_sessions_active ON user_lesson_sessions(user_id, lesson_id) WHERE completed_at IS NULL;

-- Triggers for updated_at timestamps on new tables
CREATE TRIGGER update_lesson_steps_updated_at BEFORE UPDATE ON lesson_steps
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();