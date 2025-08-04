-- Migration: Add extended lesson system tables
-- Description: Adds lesson_steps, cached_audio, and user_lesson_sessions tables

-- Lesson Steps (for step-by-step lesson progression)
CREATE TABLE IF NOT EXISTS lesson_steps (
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
CREATE TABLE IF NOT EXISTS cached_audio (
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
CREATE TABLE IF NOT EXISTS user_lesson_sessions (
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

-- Indexes for new tables
CREATE INDEX IF NOT EXISTS idx_lesson_steps_lesson ON lesson_steps(lesson_id);
CREATE INDEX IF NOT EXISTS idx_lesson_steps_number ON lesson_steps(lesson_id, step_number);
CREATE INDEX IF NOT EXISTS idx_lesson_steps_type ON lesson_steps(step_type);
CREATE INDEX IF NOT EXISTS idx_cached_audio_hash ON cached_audio(content_hash);
CREATE INDEX IF NOT EXISTS idx_cached_audio_accessed ON cached_audio(last_accessed);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_lesson ON user_lesson_sessions(user_id, lesson_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON user_lesson_sessions(user_id, lesson_id) WHERE completed_at IS NULL;

-- Triggers for updated_at timestamps
CREATE TRIGGER update_lesson_steps_updated_at BEFORE UPDATE ON lesson_steps
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();