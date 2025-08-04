-- Create Python Variables Demo Course
-- This course covers variables in Python for absolute beginners
-- Includes 3 instructional steps, 1 fill-in-the-blanks exercise, and 1 multiple choice quiz

-- First, create the course
INSERT INTO courses (title, description, slug, creator_id, published, difficulty_level, estimated_hours, cover_image_url) VALUES
(
    'Python Variables for Beginners',
    'Learn Python variables step-by-step with AI guidance. Master variable declaration, assignment, and different data types through interactive exercises. Perfect for absolute beginners starting their Python journey.',
    'python-variables-beginners',
    2, -- instructor user ID
    true,
    1, -- beginner level
    1, -- 45 minutes estimated
    '/images/courses/python-variables.jpg'
);

-- Create the main lesson (assuming course_id will be 2, adjust if needed)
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
    2, -- course_id (adjust based on your database)
    'Understanding Python Variables',
    'understanding-python-variables',
    '{
        "description": "Learn the fundamentals of Python variables through step-by-step guided instruction and hands-on practice.",
        "learning_objectives": [
            "Understand what variables are and why they are important",
            "Learn how to create and assign variables in Python",
            "Explore different data types (strings, numbers, booleans)",
            "Practice creating variables with proper naming conventions",
            "Test your knowledge with interactive exercises"
        ],
        "prerequisites": ["Basic computer literacy"],
        "difficulty": "beginner"
    }',
    '# Welcome to Python Variables!\n# Complete the exercises as you progress through each step\n\n# You will learn to create variables like this:\nname = "Your Name"\nage = 25\nis_student = True\n\nprint(f"Hello, {name}! You are {age} years old.")',
    'Hello, Your Name! You are 25 years old.',
    '{"type": "comprehensive", "language": "python"}',
    1,
    45,
    true
);

-- Now create the lesson steps
-- Step 1: Introduction to Variables (instruction)
INSERT INTO lesson_steps (
    lesson_id,
    step_number,
    step_type,
    title,
    content,
    code_template,
    expected_output,
    hints,
    validation_rules,
    audio_content_hash
) VALUES (
    (SELECT id FROM lessons WHERE slug = 'understanding-python-variables' LIMIT 1),
    1,
    'instruction',
    'What are Variables?',
    '{
        "instruction": "Welcome to Python! Let us start by understanding what variables are and why they are essential in programming.",
        "description": "Think of variables as labeled boxes that store different types of information. Just like you might have a box labeled ''Photos'' to store your pictures, variables have names and store data.",
        "key_concepts": [
            "Variables are containers that hold data",
            "Every variable has a name (like a label on a box)",
            "Variables can store different types of information",
            "Python makes creating variables very simple"
        ],
        "examples": [
            "A variable called ''name'' might store ''Alice''",
            "A variable called ''age'' might store the number 25",
            "A variable called ''is_student'' might store True or False"
        ],
        "next_action": "In the next step, we will learn exactly how to create our first variable in Python!"
    }',
    '# This is a comment in Python - it helps explain what the code does\n# Variables are like labeled containers that store information\n# We will learn to create them step by step!',
    '',
    '[
        "Variables are like labeled storage boxes",
        "They help us remember and reuse information",
        "Python variables are created with a simple = sign",
        "Good variable names describe what they contain"
    ]',
    '{}',
    NULL
);

-- Step 2: Creating Your First Variable (instruction)
INSERT INTO lesson_steps (
    lesson_id,
    step_number,
    step_type,
    title,
    content,
    code_template,
    expected_output,
    hints,
    validation_rules,
    audio_content_hash
) VALUES (
    (SELECT id FROM lessons WHERE slug = 'understanding-python-variables' LIMIT 1),
    2,
    'instruction',
    'Creating Variables in Python',
    '{
        "instruction": "Now let us learn how to create variables in Python. It is surprisingly simple!",
        "description": "In Python, creating a variable is as easy as choosing a name and using the equals sign (=) to assign a value. Unlike some other programming languages, you do not need any special keywords.",
        "syntax_explanation": {
            "format": "variable_name = value",
            "example": "message = \"Hello, World!\"",
            "parts": {
                "variable_name": "The name you choose (like ''message'')",
                "equals_sign": "The assignment operator that stores the value",
                "value": "The data you want to store (like \"Hello, World!\")"
            }
        },
        "examples": [
            {
                "code": "name = \"Alice\"",
                "explanation": "Creates a variable called ''name'' and stores the text ''Alice''"
            },
            {
                "code": "age = 25",
                "explanation": "Creates a variable called ''age'' and stores the number 25"
            },
            {
                "code": "temperature = 72.5",
                "explanation": "Creates a variable called ''temperature'' and stores the decimal number 72.5"
            }
        ],
        "naming_rules": [
            "Variable names can contain letters, numbers, and underscores",
            "They must start with a letter or underscore (not a number)",
            "Python is case-sensitive (''Name'' and ''name'' are different)",
            "Use descriptive names like ''student_name'' instead of just ''x''"
        ],
        "next_action": "Next, we will explore the different types of data that variables can store!"
    }',
    '# Creating variables in Python is easy!\n# Just use: variable_name = value\n\nname = "Alice"\nage = 25\ntemperature = 72.5\n\n# The variables are now created and ready to use!',
    '',
    '[
        "Use the equals sign (=) to assign values to variables",
        "Variable names should be descriptive",
        "No special keywords needed in Python",
        "Remember: name = value"
    ]',
    '{}',
    NULL
);

-- Step 3: Different Data Types (instruction)
INSERT INTO lesson_steps (
    lesson_id,
    step_number,
    step_type,
    title,
    content,
    code_template,
    expected_output,
    hints,
    validation_rules,
    audio_content_hash
) VALUES (
    (SELECT id FROM lessons WHERE slug = 'understanding-python-variables' LIMIT 1),
    3,
    'instruction',
    'Variable Data Types',
    '{
        "instruction": "Variables can store different types of data. Let us explore the most common types you will use in Python!",
        "description": "Just like real-world containers can hold different things (a jar can hold cookies or coins), Python variables can store different types of data. Understanding these types helps you choose the right tool for the job.",
        "data_types": {
            "string": {
                "description": "Text data - words, sentences, or any characters",
                "syntax": "Use quotes: ''text'' or \"text\"",
                "examples": ["name = \"Alice\"", "message = ''Hello, World!''", "city = \"New York\""],
                "when_to_use": "For names, messages, addresses, or any text"
            },
            "integer": {
                "description": "Whole numbers - positive, negative, or zero",
                "syntax": "Just write the number (no quotes)",
                "examples": ["age = 25", "score = 100", "temperature = -5"],
                "when_to_use": "For counting, ages, scores, or whole amounts"
            },
            "float": {
                "description": "Decimal numbers - numbers with fractional parts",
                "syntax": "Include a decimal point",
                "examples": ["price = 19.99", "height = 5.8", "pi = 3.14159"],
                "when_to_use": "For measurements, money, or precise calculations"
            },
            "boolean": {
                "description": "True or False values - like yes/no or on/off",
                "syntax": "Use True or False (capital letters)",
                "examples": ["is_student = True", "is_raining = False", "has_license = True"],
                "when_to_use": "For yes/no questions or conditions"
            }
        },
        "type_checking": {
            "explanation": "You can check what type of data a variable contains using the type() function",
            "examples": [
                "type(\"hello\") shows <class ''str''>",
                "type(42) shows <class ''int''>", 
                "type(3.14) shows <class ''float''>",
                "type(True) shows <class ''bool''>"
            ]
        },
        "next_action": "Now that you understand the basics, let us practice by creating some variables yourself!"
    }',
    '# Python variables can store different types of data\n\n# String (text)\nname = "Alice"\nfavorite_color = "blue"\n\n# Integer (whole numbers)\nage = 25\nscore = 95\n\n# Float (decimal numbers)\nheight = 5.6\nprice = 12.99\n\n# Boolean (True/False)\nis_student = True\nhas_pet = False\n\n# You can check the type of any variable\nprint(type(name))      # <class ''str''>\nprint(type(age))       # <class ''int''>\nprint(type(height))    # <class ''float''>\nprint(type(is_student)) # <class ''bool''>',
    '<class ''str''>\n<class ''int''>\n<class ''float''>\n<class ''bool''>',
    '[
        "Strings (text) use quotes: \"hello\" or ''hello''",
        "Integers are whole numbers: 42, -10, 0",
        "Floats have decimal points: 3.14, 99.9",
        "Booleans are True or False (capital letters)",
        "Use type() to check what type a variable is"
    ]',
    '{}',
    NULL
);

-- Step 4: Fill-in-the-Blanks Exercise (code)
INSERT INTO lesson_steps (
    lesson_id,
    step_number,
    step_type,
    title,
    content,
    code_template,
    expected_output,
    hints,
    validation_rules,
    audio_content_hash
) VALUES (
    (SELECT id FROM lessons WHERE slug = 'understanding-python-variables' LIMIT 1),
    4,
    'code',
    'Practice: Create a Student Profile',
    '{
        "instruction": "Now it is your turn! Create variables to represent a student profile using what you have learned.",
        "description": "You will create variables for a student named Maria who is 20 years old, has a GPA of 3.75, and is currently enrolled. Fill in the blanks to complete the student profile.",
        "requirements": [
            "Create a variable ''student_name'' with the value \"Maria\"",
            "Create a variable ''student_age'' with the value 20",
            "Create a variable ''gpa'' with the value 3.75",
            "Create a variable ''is_enrolled'' with the value True",
            "Print each variable to see the results"
        ],
        "example_output": "The completed code should display the student information when run."
    }',
    '# Create a student profile by filling in the blanks\n# Replace the _____ with the correct values\n\n# Student name (string)\nstudent_name = _____\n\n# Student age (integer) \nstudent_age = _____\n\n# Grade Point Average (float)\ngpa = _____\n\n# Enrollment status (boolean)\nis_enrolled = _____\n\n# Display the student profile\nprint("Student Name:", student_name)\nprint("Age:", student_age)\nprint("GPA:", gpa)\nprint("Enrolled:", is_enrolled)\n\n# Check the data types\nprint("\\nData Types:")\nprint("Name type:", type(student_name))\nprint("Age type:", type(student_age))\nprint("GPA type:", type(gpa))\nprint("Enrolled type:", type(is_enrolled))',
    'Student Name: Maria\nAge: 20\nGPA: 3.75\nEnrolled: True\n\nData Types:\nName type: <class ''str''>\nAge type: <class ''int''>\nGPA type: <class ''float''>\nEnrolled type: <class ''bool''>',
    '[
        "Replace each _____ with the correct value",
        "student_name should be \"Maria\" (with quotes)",
        "student_age should be 20 (no quotes)",
        "gpa should be 3.75 (with decimal point)",
        "is_enrolled should be True (capital T, no quotes)",
        "Make sure to match the exact values for the expected output"
    ]',
    '{
        "rules": [
            {
                "type": "contains",
                "value": ["student_name = \"Maria\"", "student_name = ''Maria''"],
                "required": true,
                "weight": 3,
                "message": "Set student_name to \"Maria\" (with quotes)"
            },
            {
                "type": "contains", 
                "value": ["student_age = 20"],
                "required": true,
                "weight": 3,
                "message": "Set student_age to 20 (no quotes)"
            },
            {
                "type": "contains",
                "value": ["gpa = 3.75"],
                "required": true,
                "weight": 3,
                "message": "Set gpa to 3.75 (decimal number)"
            },
            {
                "type": "contains",
                "value": ["is_enrolled = True"],
                "required": true,
                "weight": 3,
                "message": "Set is_enrolled to True (capital T, no quotes)"
            },
            {
                "type": "regex",
                "value": "student_name\\s*=\\s*[\"'']Maria[\"'']",
                "required": true,
                "weight": 2,
                "message": "Student name should be properly assigned"
            }
        ]
    }',
    NULL
);

-- Step 5: Multiple Choice Quiz (quiz)
INSERT INTO lesson_steps (
    lesson_id,
    step_number,
    step_type,
    title,
    content,
    code_template,
    expected_output,
    hints,
    validation_rules,
    audio_content_hash
) VALUES (
    (SELECT id FROM lessons WHERE slug = 'understanding-python-variables' LIMIT 1),
    5,
    'quiz',
    'Python Variables Knowledge Check',
    '{
        "instruction": "Test your understanding of Python variables with these questions!",
        "description": "Answer these multiple choice questions to check how well you have learned about Python variables.",
        "questions": [
            {
                "id": 1,
                "question": "How do you create a variable in Python?",
                "type": "multiple_choice",
                "options": [
                    "var name = \"value\"",
                    "name = \"value\"", 
                    "let name = \"value\"",
                    "create name = \"value\""
                ],
                "correct_answer": "name = \"value\"",
                "explanation": "Python uses simple assignment with the equals sign. No special keywords like ''var'' or ''let'' are needed."
            },
            {
                "id": 2,
                "question": "Which of these is a valid variable name in Python?",
                "type": "multiple_choice", 
                "options": [
                    "2student_name",
                    "student-name",
                    "student_name",
                    "student name"
                ],
                "correct_answer": "student_name",
                "explanation": "Variable names must start with a letter or underscore, can contain letters/numbers/underscores, but cannot contain spaces or hyphens, and cannot start with numbers."
            },
            {
                "id": 3,
                "question": "What data type is the value 42.5?",
                "type": "multiple_choice",
                "options": [
                    "string",
                    "integer", 
                    "float",
                    "boolean"
                ],
                "correct_answer": "float",
                "explanation": "Numbers with decimal points are called floats (floating-point numbers). Whole numbers would be integers."
            }
        ]
    }',
    '',
    '',
    '[
        "Remember: Python uses simple assignment with =",
        "Variable names follow specific rules",
        "Different data types store different kinds of information",
        "Review the previous steps if you need help"
    ]',
    '{
        "rules": [
            {
                "type": "quiz_answers",
                "value": {
                    "question_1": "name = \"value\"",
                    "question_2": "student_name", 
                    "question_3": "float"
                },
                "required": true,
                "weight": 5,
                "message": "Select the correct answers for all three questions"
            }
        ]
    }',
    NULL
);

-- Create sample enrollment for testing (optional)
-- INSERT INTO course_enrollments (user_id, course_id, enrolled_at) VALUES
-- (3, 2, NOW()); -- student user enrolled in Python Variables course

-- Create achievement for completing Python variables course (optional)
-- INSERT INTO achievements (name, description, icon_name, points, criteria, is_active) VALUES
-- ('Python Variables Master', 'Successfully completed the Python Variables for Beginners course', 'python', 75, '{"type": "course_completion", "course_slug": "python-variables-beginners"}', true);