-- Migration: Add AI Module Generation System Tables
-- This extends the existing schema to support AI-generated step-based modules and courses

-- AI-generated module metadata table
CREATE TABLE ai_generated_modules (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    lesson_id INTEGER REFERENCES lessons(id) ON DELETE CASCADE,
    generation_topic TEXT NOT NULL,
    learning_objectives TEXT[] DEFAULT '{}',
    difficulty_level INTEGER DEFAULT 1 CHECK (difficulty_level BETWEEN 1 AND 5),
    total_steps INTEGER NOT NULL CHECK (total_steps > 0),
    generation_model VARCHAR(50) DEFAULT 'gpt-4',
    generation_prompts JSONB DEFAULT '{}', -- Store prompts used for each step
    quality_score DECIMAL(3,2) CHECK (quality_score >= 0 AND quality_score <= 1),
    review_status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'approved', 'needs_revision', 'rejected'
    reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMP,
    generation_time_ms INTEGER, -- Performance tracking
    token_usage JSONB DEFAULT '{}', -- OpenAI token usage tracking
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Step generation templates for reusable patterns
CREATE TABLE step_templates (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    template_name VARCHAR(255) NOT NULL,
    template_description TEXT,
    step_type VARCHAR(50) NOT NULL, -- 'instruction', 'code', 'quiz', 'validation', 'explanation'
    difficulty_level INTEGER DEFAULT 1 CHECK (difficulty_level BETWEEN 1 AND 5),
    subject_area VARCHAR(100), -- 'javascript', 'python', 'html', 'css', etc.
    template_structure JSONB NOT NULL, -- Base template structure
    validation_pattern JSONB DEFAULT '{}', -- Common validation rules for this template
    usage_count INTEGER DEFAULT 0,
    success_rate DECIMAL(3,2) DEFAULT 0, -- Based on user completion rates
    is_active BOOLEAN DEFAULT true,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Course generation sessions to track batch operations
CREATE TABLE course_generation_sessions (
    id SERIAL PRIMARY KEY,
    uuid UUID DEFAULT uuid_generate_v4() UNIQUE NOT NULL,
    course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
    session_name VARCHAR(255) NOT NULL,
    generation_parameters JSONB NOT NULL, -- Store generation configuration
    total_modules INTEGER DEFAULT 0,
    modules_generated INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'in_progress', -- 'in_progress', 'completed', 'failed', 'cancelled'
    error_log TEXT[],
    started_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    started_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    estimated_completion TIMESTAMP,
    total_generation_time_ms INTEGER DEFAULT 0
);

-- Module dependency mapping for intelligent sequencing
CREATE TABLE module_dependencies (
    id SERIAL PRIMARY KEY,
    prerequisite_module_id INTEGER REFERENCES ai_generated_modules(id) ON DELETE CASCADE,
    dependent_module_id INTEGER REFERENCES ai_generated_modules(id) ON DELETE CASCADE,
    dependency_type VARCHAR(50) DEFAULT 'prerequisite', -- 'prerequisite', 'recommended', 'related'
    strength DECIMAL(3,2) DEFAULT 0.5 CHECK (strength >= 0 AND strength <= 1), -- How critical this dependency is
    auto_generated BOOLEAN DEFAULT true, -- Whether AI detected this dependency
    verified_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(prerequisite_module_id, dependent_module_id)
);

-- Content quality metrics for AI-generated content
CREATE TABLE content_quality_metrics (
    id SERIAL PRIMARY KEY,
    module_id INTEGER REFERENCES ai_generated_modules(id) ON DELETE CASCADE,
    metric_type VARCHAR(50) NOT NULL, -- 'readability', 'accuracy', 'engagement', 'difficulty_progression'
    metric_value DECIMAL(5,3) NOT NULL,
    measurement_method VARCHAR(100), -- How this metric was calculated
    benchmark_comparison DECIMAL(5,3), -- How it compares to established benchmarks
    calculated_at TIMESTAMP DEFAULT NOW(),
    calculated_by VARCHAR(50) DEFAULT 'ai_system' -- 'ai_system', 'human_reviewer', 'user_feedback'
);

-- Performance indexes for new tables
CREATE INDEX idx_ai_modules_lesson ON ai_generated_modules(lesson_id);
CREATE INDEX idx_ai_modules_topic ON ai_generated_modules(generation_topic);
CREATE INDEX idx_ai_modules_difficulty ON ai_generated_modules(difficulty_level);
CREATE INDEX idx_ai_modules_review_status ON ai_generated_modules(review_status);
CREATE INDEX idx_ai_modules_quality ON ai_generated_modules(quality_score);
CREATE INDEX idx_ai_modules_uuid ON ai_generated_modules(uuid);

CREATE INDEX idx_step_templates_type ON step_templates(step_type);
CREATE INDEX idx_step_templates_subject ON step_templates(subject_area);
CREATE INDEX idx_step_templates_difficulty ON step_templates(difficulty_level);
CREATE INDEX idx_step_templates_active ON step_templates(is_active);
CREATE INDEX idx_step_templates_usage ON step_templates(usage_count);
CREATE INDEX idx_step_templates_success ON step_templates(success_rate);
CREATE INDEX idx_step_templates_uuid ON step_templates(uuid);

CREATE INDEX idx_generation_sessions_course ON course_generation_sessions(course_id);
CREATE INDEX idx_generation_sessions_status ON course_generation_sessions(status);
CREATE INDEX idx_generation_sessions_started ON course_generation_sessions(started_at);
CREATE INDEX idx_generation_sessions_uuid ON course_generation_sessions(uuid);

CREATE INDEX idx_dependencies_prerequisite ON module_dependencies(prerequisite_module_id);
CREATE INDEX idx_dependencies_dependent ON module_dependencies(dependent_module_id);
CREATE INDEX idx_dependencies_type ON module_dependencies(dependency_type);
CREATE INDEX idx_dependencies_strength ON module_dependencies(strength);

CREATE INDEX idx_quality_metrics_module ON content_quality_metrics(module_id);
CREATE INDEX idx_quality_metrics_type ON content_quality_metrics(metric_type);
CREATE INDEX idx_quality_metrics_value ON content_quality_metrics(metric_value);

-- Triggers for updated_at timestamps
CREATE TRIGGER update_ai_modules_updated_at BEFORE UPDATE ON ai_generated_modules
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_step_templates_updated_at BEFORE UPDATE ON step_templates
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate module quality score based on multiple metrics
CREATE OR REPLACE FUNCTION calculate_module_quality_score(module_id_param INTEGER)
RETURNS DECIMAL(3,2) AS $$
DECLARE
    quality_score DECIMAL(3,2) := 0;
    metric_count INTEGER := 0;
    avg_metric DECIMAL(5,3);
BEGIN
    -- Calculate average quality metrics for the module
    SELECT AVG(metric_value), COUNT(*) 
    INTO avg_metric, metric_count
    FROM content_quality_metrics 
    WHERE module_id = module_id_param;
    
    -- If we have metrics, use them; otherwise return default
    IF metric_count > 0 THEN
        quality_score := LEAST(1.0, GREATEST(0.0, avg_metric));
    ELSE
        quality_score := 0.5; -- Default neutral score
    END IF;
    
    -- Update the module with calculated score
    UPDATE ai_generated_modules 
    SET quality_score = quality_score, updated_at = NOW()
    WHERE id = module_id_param;
    
    RETURN quality_score;
END;
$$ LANGUAGE plpgsql;

-- Function to update template usage statistics
CREATE OR REPLACE FUNCTION update_template_usage_stats()
RETURNS TRIGGER AS $$
BEGIN
    -- Increment usage count when a lesson_step references a step template
    IF TG_OP = 'INSERT' AND NEW.template_content ? 'template_id' THEN
        UPDATE step_templates 
        SET usage_count = usage_count + 1,
            updated_at = NOW()
        WHERE id = (NEW.template_content->>'template_id')::INTEGER;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update template usage when steps are created
CREATE TRIGGER update_template_usage AFTER INSERT ON lesson_steps
    FOR EACH ROW EXECUTE FUNCTION update_template_usage_stats();

-- Add comments for documentation
COMMENT ON TABLE ai_generated_modules IS 'Metadata for AI-generated step-based learning modules';
COMMENT ON TABLE step_templates IS 'Reusable templates for generating different types of lesson steps';
COMMENT ON TABLE course_generation_sessions IS 'Tracks batch generation operations for entire courses';
COMMENT ON TABLE module_dependencies IS 'Maps prerequisite relationships between modules for intelligent sequencing';
COMMENT ON TABLE content_quality_metrics IS 'Quality assessment metrics for AI-generated educational content';

COMMENT ON COLUMN ai_generated_modules.generation_topic IS 'The main topic or learning objective the module was generated for';
COMMENT ON COLUMN ai_generated_modules.generation_prompts IS 'JSON object storing the prompts used to generate each step';
COMMENT ON COLUMN ai_generated_modules.quality_score IS 'Calculated quality score from 0.0 to 1.0 based on multiple metrics';
COMMENT ON COLUMN step_templates.template_structure IS 'JSON template with placeholders for AI-generated content';
COMMENT ON COLUMN step_templates.success_rate IS 'Success rate based on user completion and feedback data';
COMMENT ON COLUMN module_dependencies.strength IS 'How critical this dependency is (0.0 = optional, 1.0 = mandatory)';