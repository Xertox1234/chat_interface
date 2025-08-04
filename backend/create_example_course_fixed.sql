-- Create an example course: "JavaScript Fundamentals for Beginners"
-- Fixed to match actual database schema

-- First, clear any existing test data
DELETE FROM lesson_steps WHERE lesson_id IN (SELECT id FROM lessons WHERE course_id IN (SELECT id FROM courses WHERE slug = 'javascript-fundamentals'));
DELETE FROM user_progress WHERE lesson_id IN (SELECT id FROM lessons WHERE course_id IN (SELECT id FROM courses WHERE slug = 'javascript-fundamentals'));
DELETE FROM lessons WHERE course_id IN (SELECT id FROM courses WHERE slug = 'javascript-fundamentals');
DELETE FROM courses WHERE slug = 'javascript-fundamentals';

-- Create the course (using correct column names)
INSERT INTO courses (title, description, slug, published, difficulty_level, estimated_hours) 
VALUES (
    'JavaScript Fundamentals for Beginners',
    'Learn JavaScript step-by-step with AI guidance. Master variables, functions, and basic programming concepts through interactive exercises.',
    'javascript-fundamentals',
    true,
    1, -- beginner level
    2 -- 2 hours
);

-- Get the course ID
DO $$
DECLARE
    course_uuid uuid;
    lesson_uuid uuid;
BEGIN
    -- Get the course UUID
    SELECT uuid INTO course_uuid FROM courses WHERE slug = 'javascript-fundamentals';
    
    -- Create the main lesson
    INSERT INTO lessons (
        course_id,
        title,
        slug,
        content,
        code_template,
        expected_output,
        validation_rules,
        order_index,
        duration_minutes,
        is_published
    ) VALUES (
        (SELECT id FROM courses WHERE slug = 'javascript-fundamentals'),
        'Your First JavaScript Program',
        'first-javascript-program',
        '{"description": "Learn to create your first JavaScript program by declaring variables and using console.log", "learning_objectives": ["Understand JavaScript syntax", "Learn to declare variables", "Use console.log to display output"]}',
        '// Welcome to JavaScript!\n// Let''s create your first program\n\n// TODO: Declare a variable called ''message'' with the value ''Hello, World!''\n\n// TODO: Use console.log to display the message\n',
        'Hello, World!',
        '{"type": "contains", "patterns": ["let", "const", "var", "message", "console.log", "Hello, World!"]}',
        1,
        30,
        true
    ) RETURNING uuid INTO lesson_uuid;

    -- Now create the step-by-step breakdown for this lesson
    -- Step 1: Introduction and Variable Declaration
    INSERT INTO lesson_steps (
        lesson_id,
        step_number,
        step_type,
        title,
        template_content,
        ai_prompt,
        validation_rules,
        code_template,
        expected_output,
        hints,
        order_index,
        is_active
    ) VALUES (
        (SELECT id FROM lessons WHERE uuid = lesson_uuid),
        1,
        'instruction',
        'Welcome to JavaScript!',
        '{"instruction": "Welcome to your first JavaScript lesson! Today we will learn the basics of programming.", "description": "JavaScript is a programming language that powers websites and applications worldwide.", "next_action": "Lets start by understanding what we are going to build."}',
        'Welcome the student to their first JavaScript lesson. Explain that they will be creating their first program step by step. Be encouraging and explain that programming is like giving instructions to a computer. Keep it simple and exciting.',
        '{}',
        '// Welcome to JavaScript!\n// Today we will create your first program together!\n',
        '',
        '["Programming is like writing a recipe for a computer", "JavaScript is used to make websites interactive", "We will go step by step together"]',
        1,
        true
    );

    -- Step 2: Variable Declaration
    INSERT INTO lesson_steps (
        lesson_id,
        step_number,
        step_type,
        title,
        template_content,
        ai_prompt,
        validation_rules,
        code_template,
        expected_output,
        hints,
        order_index,
        is_active
    ) VALUES (
        (SELECT id FROM lessons WHERE uuid = lesson_uuid),
        2,
        'code',
        'Declare Your First Variable',
        '{"instruction": "Let us create a variable to store our message.", "description": "Variables are like containers that hold information. We will create one called message.", "example": "let message = \"Hello, World!\";"}',
        'Guide the student to create their first variable. Explain what variables are (containers for data) and show them how to use let to declare a variable. Be encouraging and explain each part of the syntax clearly.',
        '{"rules": [{"type": "contains", "value": ["let", "message", "="], "required": true, "weight": 3}, {"type": "variable_exists", "value": "message", "required": true, "weight": 2}]}',
        '// Step 1: Create a variable to store our message\n// Use let to declare a variable called message\n// Set it equal to "Hello, World!"\n\nlet message = "Hello, World!";\n',
        '',
        '["Use the let keyword to declare a variable", "Variable names should be descriptive", "Strings (text) go inside quotes", "Do not forget the semicolon at the end"]',
        2,
        true
    );

    -- Step 3: Using console.log
    INSERT INTO lesson_steps (
        lesson_id,
        step_number,
        step_type,
        title,
        template_content,
        ai_prompt,
        validation_rules,
        code_template,
        expected_output,
        hints,
        order_index,
        is_active
    ) VALUES (
        (SELECT id FROM lessons WHERE uuid = lesson_uuid),
        3,
        'code',
        'Display Your Message',
        '{"instruction": "Now let us display our message using console.log().", "description": "console.log() is like a window that shows us what our program is doing.", "example": "console.log(message);"}',
        'Teach the student about console.log() and how it is used to display output. Explain that it is like a window into what the program is doing. Guide them to use their variable inside console.log(). Be encouraging about their progress.',
        '{"rules": [{"type": "contains", "value": ["console.log", "message"], "required": true, "weight": 3}, {"type": "output_match", "value": "Hello, World!", "required": true, "weight": 2}]}',
        '// Step 2: Display the message\n// Use console.log() to show our message\n\nlet message = "Hello, World!";\nconsole.log(message);',
        'Hello, World!',
        '["console.log() is used to display output", "Put the variable name inside the parentheses", "This will show the value stored in the variable", "Check the console to see your output"]',
        3,
        true
    );

    -- Step 4: Validation and Success
    INSERT INTO lesson_steps (
        lesson_id,
        step_number,
        step_type,
        title,
        template_content,
        ai_prompt,
        validation_rules,
        code_template,
        expected_output,
        hints,
        order_index,
        is_active
    ) VALUES (
        (SELECT id FROM lessons WHERE uuid = lesson_uuid),
        4,
        'validation',
        'Congratulations!',
        '{"instruction": "Excellent work! You have created your first JavaScript program.", "description": "You have learned to declare variables and display output - the foundation of programming!", "achievements": ["Variable declaration", "Using console.log", "First program complete"]}',
        'Congratulate the student on completing their first JavaScript program! Summarize what they learned: variables and console.log. Be very encouraging and excited about their progress. Mention what they will learn next.',
        '{}',
        'let message = "Hello, World!";\nconsole.log(message);',
        'Hello, World!',
        '["You have mastered the basics!", "Variables store information", "console.log displays output", "You are ready for the next challenge!"]',
        4,
        true
    );

END $$;

-- Success message
SELECT 'Example course "JavaScript Fundamentals for Beginners" created successfully!' as message,
       'Course ID: ' || id as course_info,
       'Total lessons: ' || (SELECT COUNT(*) FROM lessons WHERE course_id = courses.id) as lesson_count,
       'Total steps: ' || (SELECT COUNT(*) FROM lesson_steps WHERE lesson_id IN (SELECT id FROM lessons WHERE course_id = courses.id)) as step_count
FROM courses WHERE slug = 'javascript-fundamentals';