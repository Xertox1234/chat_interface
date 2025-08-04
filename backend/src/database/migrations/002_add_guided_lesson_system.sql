-- Migration: Add AI-Guided Lesson System Tables
-- This extends the existing schema to support step-based lessons with AI guidance

-- Add new lesson types and AI context to existing lessons table
ALTER TABLE lessons ADD COLUMN lesson_type VARCHAR(50) DEFAULT 'traditional';
ALTER TABLE lessons ADD COLUMN ai_context JSONB DEFAULT '{}';

-- Create lesson steps table for step-by-step guided lessons
CREATE TABLE lesson_steps (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
    step_number INTEGER NOT NULL,
    step_type VARCHAR(50) NOT NULL, -- 'instruction', 'code', 'quiz', 'validation', 'explanation'
    title VARCHAR(255),
    template_content JSONB NOT NULL, -- Base content template
    ai_prompt TEXT, -- Prompt for AI to generate dynamic content
    validation_rules JSONB DEFAULT '{}', -- Code validation rules for this step
    code_template TEXT, -- Starting code for this step
    expected_output TEXT, -- Expected result for validation
    hints JSONB DEFAULT '[]', -- Array of hints for this step
    audio_content_hash VARCHAR(64), -- Hash for cached audio file
    order_index INTEGER NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(lesson_id, step_number),
    UNIQUE(lesson_id, order_index)
);

-- Cached audio files for TTS
CREATE TABLE cached_audio (
    id SERIAL PRIMARY KEY,
    content_hash VARCHAR(64) UNIQUE NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    file_size INTEGER,
    duration_seconds DECIMAL(8,2), -- Audio duration for UI
    voice_model VARCHAR(50), -- OpenAI voice model used
    content_preview TEXT, -- First 100 chars for debugging
    access_count INTEGER DEFAULT 0, -- Track usage for cleanup
    last_accessed TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW()
);

-- Enhanced user progress for step tracking
ALTER TABLE user_progress ADD COLUMN current_step INTEGER DEFAULT 1;
ALTER TABLE user_progress ADD COLUMN step_data JSONB DEFAULT '{}'; -- Per-step progress data
ALTER TABLE user_progress ADD COLUMN session_id UUID; -- Track learning sessions

-- User lesson sessions for detailed tracking
CREATE TABLE user_lesson_sessions (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
    started_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    current_step INTEGER DEFAULT 1,
    steps_completed INTEGER[] DEFAULT '{}', -- Array of completed step numbers
    total_time_minutes INTEGER DEFAULT 0,
    ai_interactions_count INTEGER DEFAULT 0,
    hints_used INTEGER DEFAULT 0,
    session_data JSONB DEFAULT '{}', -- Session-specific data
    is_active BOOLEAN DEFAULT true
);

-- Agent conversation history
CREATE TABLE agent_conversations (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    session_id UUID REFERENCES user_lesson_sessions(uuid) ON DELETE CASCADE,
    step_id INTEGER REFERENCES lesson_steps(id) ON DELETE SET NULL,
    user_message TEXT,
    agent_response TEXT NOT NULL,
    response_type VARCHAR(50) DEFAULT 'instruction', -- 'instruction', 'hint', 'validation', 'encouragement'
    ai_model VARCHAR(50), -- Track which AI model was used
    generation_time_ms INTEGER, -- Performance tracking
    created_at TIMESTAMP DEFAULT NOW()
);

-- Performance indexes for new tables
CREATE INDEX idx_lesson_steps_lesson ON lesson_steps(lesson_id);
CREATE INDEX idx_lesson_steps_order ON lesson_steps(lesson_id, order_index);
CREATE INDEX idx_lesson_steps_active ON lesson_steps(is_active);
CREATE INDEX idx_lesson_steps_uuid ON lesson_steps(uuid);

CREATE INDEX idx_cached_audio_hash ON cached_audio(content_hash);
CREATE INDEX idx_cached_audio_accessed ON cached_audio(last_accessed);
CREATE INDEX idx_cached_audio_usage ON cached_audio(access_count);

CREATE INDEX idx_progress_current_step ON user_progress(current_step);
CREATE INDEX idx_progress_session ON user_progress(session_id);

CREATE INDEX idx_sessions_user_lesson ON user_lesson_sessions(user_id, lesson_id);
CREATE INDEX idx_sessions_active ON user_lesson_sessions(is_active);
CREATE INDEX idx_sessions_uuid ON user_lesson_sessions(uuid);
CREATE INDEX idx_sessions_started ON user_lesson_sessions(started_at);

CREATE INDEX idx_conversations_session ON agent_conversations(session_id);
CREATE INDEX idx_conversations_step ON agent_conversations(step_id);
CREATE INDEX idx_conversations_type ON agent_conversations(response_type);
CREATE INDEX idx_conversations_uuid ON agent_conversations(uuid);

-- Triggers for updated_at timestamps on new tables
CREATE TRIGGER update_lesson_steps_updated_at BEFORE UPDATE ON lesson_steps
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Update cached audio last_accessed timestamp
CREATE OR REPLACE FUNCTION update_audio_access()
RETURNS TRIGGER AS $$
BEGIN
    NEW.last_accessed = NOW();
    NEW.access_count = NEW.access_count + 1;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Function to cleanup old cached audio files
CREATE OR REPLACE FUNCTION cleanup_old_audio_cache()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    -- Delete audio files older than 30 days with low access count
    DELETE FROM cached_audio 
    WHERE created_at < NOW() - INTERVAL '30 days' 
    AND access_count < 5;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ language 'plpgsql';

-- Add comments for documentation
COMMENT ON TABLE lesson_steps IS 'Individual steps within guided lessons for AI-driven instruction';
COMMENT ON TABLE cached_audio IS 'Cached TTS audio files to avoid regeneration';
COMMENT ON TABLE user_lesson_sessions IS 'Detailed tracking of user learning sessions';
COMMENT ON TABLE agent_conversations IS 'AI agent conversation history for each lesson session';

COMMENT ON COLUMN lessons.lesson_type IS 'Type of lesson: traditional, guided, interactive';
COMMENT ON COLUMN lessons.ai_context IS 'Context information for AI agent instruction generation';
COMMENT ON COLUMN lesson_steps.step_type IS 'instruction, code, quiz, validation, explanation';
COMMENT ON COLUMN lesson_steps.template_content IS 'Base content template with AI injection points';
COMMENT ON COLUMN lesson_steps.ai_prompt IS 'Prompt for AI to generate contextual content';
COMMENT ON COLUMN cached_audio.content_hash IS 'SHA-256 hash of the text content for caching';
COMMENT ON COLUMN user_progress.step_data IS 'JSON data tracking progress within individual steps';