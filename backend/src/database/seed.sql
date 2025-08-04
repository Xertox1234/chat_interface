-- Learning Platform Seed Data
-- Initial data for development and testing

-- Insert default achievements
INSERT INTO achievements (name, description, icon_name, points, criteria, is_active) VALUES
('First Steps', 'Complete your first lesson', 'trophy', 10, '{"type": "lesson_completion", "count": 1}', true),
('Getting Started', 'Complete 5 lessons', 'star', 25, '{"type": "lesson_completion", "count": 5}', true),
('Dedicated Learner', 'Complete 10 lessons', 'medal', 50, '{"type": "lesson_completion", "count": 10}', true),
('Course Master', 'Complete your first course', 'graduation-cap', 100, '{"type": "course_completion", "count": 1}', true),
('Code Explorer', 'Submit code in 20 different lessons', 'code', 75, '{"type": "code_submission", "count": 20}', true),
('Perfect Score', 'Get 100% on 5 lessons', 'target', 150, '{"type": "perfect_score", "count": 5}', true);

-- Insert admin user (password: admin123 - hashed with bcrypt)
INSERT INTO users (email, password_hash, first_name, last_name, role, email_verified) VALUES
('admin@learningplatform.com', '$2b$10$21vP4RqYnpgO.gt36bXVIOlDbxBA30GnEZZUQ04d5BWivh6F45qxG', 'Admin', 'User', 'admin', true);

-- Insert sample instructor (password: instructor123)
INSERT INTO users (email, password_hash, first_name, last_name, role, email_verified) VALUES
('instructor@learningplatform.com', '$2b$10$Y9lKw.Lo6uRs0WrHK3cDivK7eS1LZ9qFuLqZsCyxO3PrT8xMmnX7H', 'Jane', 'Instructor', 'instructor', true);

-- Insert sample student (password: student123)
INSERT INTO users (email, password_hash, first_name, last_name, role, email_verified) VALUES
('student@learningplatform.com', '$2b$10$Z0mLx.Mp7vSt1XsIL4dEjwL8fT2MZ0qGvMrAtDyxP4QsU9yNnoY8I', 'John', 'Student', 'student', true);

-- Insert sample course
INSERT INTO courses (title, description, slug, creator_id, published, difficulty_level, estimated_hours, cover_image_url) VALUES
(
    'JavaScript Fundamentals',
    'Learn the basics of JavaScript programming including variables, functions, and control structures. Perfect for beginners who want to start their programming journey.',
    'javascript-fundamentals',
    2, -- instructor user
    true,
    1,
    8,
    '/images/courses/javascript-fundamentals.jpg'
);

-- Get the course ID for lesson insertion
-- Insert sample lessons for JavaScript Fundamentals course
INSERT INTO lessons (course_id, title, slug, content, code_template, expected_output, validation_rules, order_index, duration_minutes, is_published) VALUES
(
    1, -- course_id
    'Variables and Data Types',
    'variables-and-data-types',
    '{
        "type": "interactive_lesson",
        "sections": [
            {
                "type": "introduction",
                "content": "Welcome to JavaScript! In this lesson, we will learn about variables and data types. Variables are containers that store data values.",
                "duration": 3
            },
            {
                "type": "explanation",
                "content": "JavaScript has several data types: strings, numbers, booleans, and more. Let us start with creating variables using the `let` keyword."
            },
            {
                "type": "code_example",
                "code": "let message = \"Hello, World!\";\nlet age = 25;\nlet isStudent = true;\n\nconsole.log(message);\nconsole.log(age);\nconsole.log(isStudent);",
                "explanation": "Here we create three variables: a string, a number, and a boolean."
            },
            {
                "type": "interactive_exercise",
                "instruction": "Create a variable named `name` and assign it your name as a string.",
                "hint": "Use the let keyword followed by the variable name and assignment."
            }
        ]
    }',
    '// Create a variable named \"name\" and assign it your name\nlet name = "Your Name Here";\n\n// Print the variable\nconsole.log(name);',
    'Your Name Here',
    '{"type": "contains", "patterns": ["let name", "console.log"]}',
    1,
    15,
    true
),
(
    1, -- course_id
    'Functions Basics',
    'functions-basics',
    '{
        "type": "interactive_lesson",
        "sections": [
            {
                "type": "introduction",
                "content": "Functions are reusable blocks of code that perform specific tasks. They help organize code and avoid repetition.",
                "duration": 2
            },
            {
                "type": "code_example",
                "code": "function greet(name) {\n    return \"Hello, \" + name + \"!\";\n}\n\nlet greeting = greet(\"Alice\");\nconsole.log(greeting);",
                "explanation": "This function takes a name parameter and returns a greeting message."
            },
            {
                "type": "interactive_exercise",
                "instruction": "Create a function called `add` that takes two numbers and returns their sum.",
                "hint": "Use the function keyword, give it two parameters, and return their sum."
            }
        ]
    }',
    '// Create a function called \"add\" that takes two numbers and returns their sum\nfunction add(a, b) {\n    // Your code here\n    return ;\n}\n\n// Test your function\nconsole.log(add(5, 3));',
    '8',
    '{"type": "function_call", "function_name": "add", "expected_return": "sum"}',
    2,
    20,
    true
),
(
    1, -- course_id
    'Conditional Statements',
    'conditional-statements',
    '{
        "type": "interactive_lesson",
        "sections": [
            {
                "type": "introduction",
                "content": "Conditional statements allow your code to make decisions. The most common conditional statement is the if statement.",
                "duration": 3
            },
            {
                "type": "code_example",
                "code": "let temperature = 75;\n\nif (temperature > 70) {\n    console.log(\"It is warm outside!\");\n} else {\n    console.log(\"It is cool outside!\");\n}",
                "explanation": "This code checks the temperature and prints different messages based on the condition."
            },
            {
                "type": "interactive_exercise",
                "instruction": "Write an if statement that checks if a number is positive, negative, or zero.",
                "hint": "Use if, else if, and else to handle all three cases."
            }
        ]
    }',
    '// Check if a number is positive, negative, or zero\nlet number = 42;\n\n// Your if statement here\nif () {\n    console.log(\"The number is positive\");\n} else if () {\n    console.log(\"The number is negative\");\n} else {\n    console.log(\"The number is zero\");\n}',
    'The number is positive',
    '{"type": "conditional", "checks": ["positive", "negative", "zero"]}',
    3,
    18,
    true
);

-- Enroll the sample student in the course
INSERT INTO course_enrollments (user_id, course_id, enrolled_at) VALUES
(3, 1, NOW()); -- student user enrolled in JavaScript Fundamentals

-- Add some progress for the sample student
INSERT INTO user_progress (user_id, lesson_id, status, score, attempts, time_spent_minutes, completed_at) VALUES
(3, 1, 'completed', 85, 2, 12, NOW() - INTERVAL '1 day'),
(3, 2, 'in_progress', 0, 1, 8, NULL);

-- Grant some achievements to the sample student
INSERT INTO user_achievements (user_id, achievement_id, earned_at) VALUES
(3, 1, NOW() - INTERVAL '1 day'); -- First Steps achievement