-- Create an example course: "JavaScript Fundamentals for Beginners"
-- This will demonstrate the AI-guided step-based learning system

-- First, create the course
INSERT INTO courses (title, description, difficulty_level, estimated_duration, is_published) 
VALUES (
    'JavaScript Fundamentals for Beginners',
    'Learn JavaScript step-by-step with AI guidance. Master variables, functions, and basic programming concepts through interactive exercises.',
    'beginner',
    120, -- 2 hours
    true
) RETURNING id;

-- Get the course ID (assuming it's 1 for this example)
-- In practice, you'd use the returned ID from above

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
    lesson_type,
    is_published
) VALUES (
    1, -- course_id
    'Your First JavaScript Program',
    'first-javascript-program',
    '{
        "description": "Learn to create your first JavaScript program by declaring variables and using console.log",
        "learning_objectives": [
            "Understand JavaScript syntax",
            "Learn to declare variables",
            "Use console.log to display output"
        ]
    }',
    '// Welcome to JavaScript!\n// Let''s create your first program\n\n// TODO: Declare a variable called ''message'' with the value ''Hello, World!''\n\n// TODO: Use console.log to display the message\n',
    'Hello, World!',
    '{
        "type": "contains",
        "patterns": ["let", "const", "var", "message", "console.log", "Hello, World!"]
    }',
    1,
    30,
    'guided_steps',
    true
) RETURNING id;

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
    1, -- lesson_id
    1, -- step_number
    'instruction',
    'Welcome to JavaScript!',
    '{
        "instruction": "Welcome to your first JavaScript lesson! Today we''ll learn the basics of programming.",
        "description": "JavaScript is a programming language that powers websites and applications worldwide.",
        "next_action": "Let''s start by understanding what we''re going to build."
    }',
    'Welcome the student to their first JavaScript lesson. Explain that they''ll be creating their first program step by step. Be encouraging and explain that programming is like giving instructions to a computer. Keep it simple and exciting.',
    '{}',
    '// Welcome to JavaScript!\n// Today we''ll create your first program together!\n',
    '',
    '[
        "Programming is like writing a recipe for a computer",
        "JavaScript is used to make websites interactive",
        "We''ll go step by step together"
    ]',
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
    1, -- lesson_id
    2, -- step_number
    'code',
    'Declare Your First Variable',
    '{
        "instruction": "Let''s create a variable to store our message.",
        "description": "Variables are like containers that hold information. We''ll create one called ''message''.",
        "example": "let message = \"Hello, World!\";"
    }',
    'Guide the student to create their first variable. Explain what variables are (containers for data) and show them how to use ''let'' to declare a variable. Be encouraging and explain each part of the syntax clearly.',
    '{
        "rules": [
            {
                "type": "contains",
                "value": ["let", "message", "="],
                "required": true,
                "weight": 3
            },
            {
                "type": "variable_exists",
                "value": "message",
                "required": true,
                "weight": 2
            }
        ]
    }',
    '// Step 1: Create a variable to store our message\n// Use ''let'' to declare a variable called ''message''\n// Set it equal to "Hello, World!"\n\nlet message = "Hello, World!";\n',
    '',
    '[
        "Use the ''let'' keyword to declare a variable",
        "Variable names should be descriptive",
        "Strings (text) go inside quotes",
        "Don''t forget the semicolon at the end"
    ]',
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
    1, -- lesson_id
    3, -- step_number
    'code',
    'Display Your Message',
    '{
        "instruction": "Now let''s display our message using console.log().",
        "description": "console.log() is like a window that shows us what our program is doing.",
        "example": "console.log(message);"
    }',
    'Teach the student about console.log() and how it''s used to display output. Explain that it''s like a window into what the program is doing. Guide them to use their variable inside console.log(). Be encouraging about their progress.',
    '{
        "rules": [
            {
                "type": "contains",
                "value": ["console.log", "message"],
                "required": true,
                "weight": 3
            },
            {
                "type": "output_match",
                "value": "Hello, World!",
                "required": true,
                "weight": 2
            }
        ]
    }',
    '// Step 2: Display the message\n// Use console.log() to show our message\n\nlet message = "Hello, World!";\nconsole.log(message);',
    'Hello, World!',
    '[
        "console.log() is used to display output",
        "Put the variable name inside the parentheses",
        "This will show the value stored in the variable",
        "Check the console to see your output"
    ]',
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
    1, -- lesson_id
    4, -- step_number
    'validation',
    'Congratulations!',
    '{
        "instruction": "Excellent work! You''ve created your first JavaScript program.",
        "description": "You''ve learned to declare variables and display output - the foundation of programming!",
        "achievements": ["Variable declaration", "Using console.log", "First program complete"]
    }',
    'Congratulate the student on completing their first JavaScript program! Summarize what they learned: variables and console.log. Be very encouraging and excited about their progress. Mention what they''ll learn next.',
    '{}',
    'let message = "Hello, World!";\nconsole.log(message);',
    'Hello, World!',
    '[
        "You''ve mastered the basics!",
        "Variables store information",
        "console.log displays output",
        "You''re ready for the next challenge!"
    ]',
    4,
    true
);

-- Create a second lesson for the course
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
    lesson_type,
    is_published
) VALUES (
    1, -- course_id
    'Working with Functions',
    'working-with-functions',
    '{
        "description": "Learn to create and use functions in JavaScript",
        "learning_objectives": [
            "Understand what functions are",
            "Create your first function",
            "Call functions with parameters"
        ]
    }',
    '// Functions are reusable blocks of code\n// Let''s create a function that greets people\n\nfunction greetUser(name) {\n    // TODO: Return a greeting message\n}\n\n// TODO: Call the function with your name\n',
    'Hello, Alice!',
    '{
        "type": "function_call",
        "function_name": "greetUser"
    }',
    2,
    45,
    'guided_steps',
    true
);

-- Add steps for the second lesson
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
    2, -- lesson_id
    1, -- step_number
    'instruction',
    'Introduction to Functions',
    '{
        "instruction": "Now let''s learn about functions - powerful tools that make code reusable!",
        "description": "Functions are like mini-programs that you can use over and over again.",
        "next_action": "We''ll create a function that can greet anyone by name."
    }',
    'Introduce functions as reusable blocks of code. Use analogies like recipes or machines that take inputs and produce outputs. Be excited about this next step in their programming journey.',
    '{}',
    '// Functions are like recipes - they take ingredients (parameters)\n// and create something useful (return values)\n',
    '',
    '[
        "Functions help avoid repeating code",
        "They can take inputs called parameters",
        "They can return outputs",
        "Think of them like mini-programs"
    ]',
    1,
    true
);

-- Add a sample user progress entry
INSERT INTO user_progress (
    user_id,
    lesson_id,
    status,
    current_step,
    step_data,
    score,
    attempts,
    time_spent_minutes
) VALUES (
    1, -- user_id (assuming user with ID 1 exists)
    1, -- lesson_id
    'not_started',
    1,
    '{}',
    0,
    0,
    0
);

-- Success message
SELECT 'Example course "JavaScript Fundamentals for Beginners" created successfully!' as message;