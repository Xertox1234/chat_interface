-- Example: Insert a lesson step with enhanced validation rules
-- This demonstrates the new pattern matching validation system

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
    order_index
) VALUES (
    1, -- lesson_id (adjust based on your lessons)
    1, -- step_number
    'code',
    'Create a greeting function',
    '{
        "instruction": "Create a JavaScript function that greets a user by name",
        "description": "Write a function called `greetUser` that takes a name parameter and returns a personalized greeting.",
        "examples": ["console.log(greetUser(\"Alice\"));", "// Should output: Hello, Alice!"]
    }',
    'Help the user create a simple JavaScript function that accepts a parameter and returns a greeting string. Guide them through function declaration syntax and string concatenation.',
    '{
        "rules": [
            {
                "type": "function_exists",
                "value": "greetUser",
                "required": true,
                "weight": 3
            },
            {
                "type": "contains",
                "value": ["function", "return", "Hello"],
                "required": true,
                "weight": 2
            },
            {
                "type": "regex",
                "value": "function\\s+greetUser\\s*\\(",
                "required": true,
                "weight": 2
            }
        ]
    }',
    'function greetUser(name) {\n    // Your code here\n    return;\n}',
    'Hello, Alice!',
    '[
        "Remember to use the `function` keyword",
        "Don''t forget the `return` statement",
        "Use string concatenation or template literals",
        "The function should accept one parameter called `name`"
    ]',
    1
);

-- Example: Code exercise with multiple validation types
INSERT INTO lesson_steps (
    lesson_id,
    step_number,
    step_type,
    title,
    template_content,
    validation_rules,
    code_template,
    expected_output,
    hints,
    order_index
) VALUES (
    1, -- lesson_id
    2, -- step_number  
    'code',
    'Array manipulation',
    '{
        "instruction": "Create a function that filters even numbers from an array",
        "description": "Write a function called `getEvenNumbers` that takes an array and returns only the even numbers."
    }',
    '{
        "rules": [
            {
                "type": "function_exists", 
                "value": "getEvenNumbers",
                "required": true,
                "weight": 3
            },
            {
                "type": "contains",
                "value": ["filter", "%", "2"],
                "required": true,
                "weight": 2  
            },
            {
                "type": "structure_check",
                "value": {
                    "hasFunction": true,
                    "hasReturn": true
                },
                "required": true,
                "weight": 2
            }
        ]
    }',
    'function getEvenNumbers(numbers) {\n    // Use the filter method to return only even numbers\n    return;\n}',
    '[2, 4, 6, 8]',
    '[
        "Use the array `filter()` method",
        "Check if a number is even using the modulo operator (%)",
        "Even numbers have no remainder when divided by 2",
        "Return the filtered array"
    ]',
    2
);

-- Example: Quiz question validation
INSERT INTO lesson_steps (
    lesson_id,
    step_number,
    step_type,
    title,
    template_content,
    validation_rules,
    hints,
    order_index
) VALUES (
    1, -- lesson_id
    3, -- step_number
    'quiz',
    'JavaScript fundamentals quiz',
    '{
        "question": "What keyword is used to declare a variable in modern JavaScript that can be reassigned?",
        "type": "multiple_choice",
        "options": ["const", "let", "var", "function"]
    }',
    '{
        "rules": [
            {
                "type": "exact_match",
                "value": "let",
                "required": true,
                "weight": 3
            }
        ]
    }',
    '[
        "Think about modern ES6+ syntax",
        "Consider which declaration allows reassignment",
        "const creates constants, var is older syntax"
    ]',
    3
);