import logger from '../config/logger';

export interface ValidationRule {
  type: 'exact_match' | 'contains' | 'regex' | 'function_exists' | 'variable_exists' | 'output_match' | 'structure_check';
  value: string | string[] | { [key: string]: any };
  weight?: number; // For partial scoring
  required?: boolean; // Must pass for overall success
}

export interface ValidationResult {
  isValid: boolean;
  score: number; // 0-100
  feedback: string;
  errors: string[];
  hints: string[];
  passedRules: string[];
  failedRules: string[];
}

export interface CodeValidationRequest {
  userCode: string;
  expectedOutput?: string;
  validationRules: ValidationRule[];
  stepType: 'code' | 'quiz' | 'instruction' | 'validation' | 'explanation';
  codeTemplate?: string;
}

class CodeValidationService {
  /**
   * Validate user code against defined rules
   */
  async validateCode(request: CodeValidationRequest): Promise<ValidationResult> {
    const { userCode, expectedOutput, validationRules, stepType } = request;
    
    logger.info('Starting code validation', {
      stepType,
      codeLength: userCode.length,
      rulesCount: validationRules.length
    });

    const result: ValidationResult = {
      isValid: false,
      score: 0,
      feedback: '',
      errors: [],
      hints: [],
      passedRules: [],
      failedRules: []
    };

    // Quick validation for non-code steps
    if (stepType !== 'code') {
      return this.validateNonCodeStep(userCode, validationRules);
    }

    // Validate each rule
    let totalWeight = 0;
    let achievedWeight = 0;
    let requiredRulesPassed = true;

    for (const rule of validationRules) {
      const weight = rule.weight || 1;
      totalWeight += weight;

      const ruleResult = await this.validateRule(userCode, rule, expectedOutput);
      
      if (ruleResult.passed) {
        result.passedRules.push(ruleResult.ruleName);
        achievedWeight += weight;
      } else {
        result.failedRules.push(ruleResult.ruleName);
        result.errors.push(ruleResult.error);
        result.hints.push(ruleResult.hint);
        
        if (rule.required) {
          requiredRulesPassed = false;
        }
      }
    }

    // Calculate final score and validity
    result.score = totalWeight > 0 ? Math.round((achievedWeight / totalWeight) * 100) : 0;
    result.isValid = requiredRulesPassed && result.score >= 70; // 70% threshold for passing

    // Generate feedback
    result.feedback = this.generateFeedback(result);

    logger.info('Code validation completed', {
      isValid: result.isValid,
      score: result.score,
      passedRules: result.passedRules.length,
      failedRules: result.failedRules.length
    });

    return result;
  }

  /**
   * Validate individual rule against user code
   */
  private async validateRule(
    userCode: string, 
    rule: ValidationRule, 
    expectedOutput?: string
  ): Promise<{
    passed: boolean;
    ruleName: string;
    error: string;
    hint: string;
  }> {
    const trimmedCode = userCode.trim();
    
    switch (rule.type) {
      case 'exact_match':
        return this.validateExactMatch(trimmedCode, rule.value as string);
        
      case 'contains':
        return this.validateContains(trimmedCode, rule.value as string[]);
        
      case 'regex':
        return this.validateRegex(trimmedCode, rule.value as string);
        
      case 'function_exists':
        return this.validateFunctionExists(trimmedCode, rule.value as string);
        
      case 'variable_exists':
        return this.validateVariableExists(trimmedCode, rule.value as string);
        
      case 'output_match':
        return this.validateOutputMatch(trimmedCode, expectedOutput, rule.value as string);
        
      case 'structure_check':
        return this.validateStructure(trimmedCode, rule.value as { [key: string]: any });
        
      default:
        return {
          passed: false,
          ruleName: 'unknown_rule',
          error: `Unknown validation rule type: ${rule.type}`,
          hint: 'Please check the lesson configuration.'
        };
    }
  }

  /**
   * Validate exact string match
   */
  private validateExactMatch(userCode: string, expected: string): {
    passed: boolean;
    ruleName: string;
    error: string;
    hint: string;
  } {
    const passed = userCode === expected.trim();
    
    return {
      passed,
      ruleName: 'exact_match',
      error: passed ? '' : 'Code does not match expected solution exactly',
      hint: passed ? '' : 'Make sure your code matches the expected format precisely, including spacing and punctuation.'
    };
  }

  /**
   * Validate that code contains required elements
   */
  private validateContains(userCode: string, requiredElements: string[]): {
    passed: boolean;
    ruleName: string;
    error: string;
    hint: string;
  } {
    const missingElements = requiredElements.filter(element => !userCode.includes(element));
    const passed = missingElements.length === 0;
    
    return {
      passed,
      ruleName: 'contains',
      error: passed ? '' : `Missing required elements: ${missingElements.join(', ')}`,
      hint: passed ? '' : `Make sure to include: ${missingElements.join(', ')}`
    };
  }

  /**
   * Validate using regular expression
   */
  private validateRegex(userCode: string, pattern: string): {
    passed: boolean;
    ruleName: string;
    error: string;
    hint: string;
  } {
    try {
      const regex = new RegExp(pattern, 'i'); // Case-insensitive by default
      const passed = regex.test(userCode);
      
      return {
        passed,
        ruleName: 'regex',
        error: passed ? '' : 'Code does not match the required pattern',
        hint: passed ? '' : 'Check the syntax and structure of your code.'
      };
    } catch (error) {
      return {
        passed: false,
        ruleName: 'regex',
        error: `Invalid regex pattern: ${pattern}`,
        hint: 'Please contact support - there may be an issue with the lesson configuration.'
      };
    }
  }

  /**
   * Validate that a function is defined
   */
  private validateFunctionExists(userCode: string, functionName: string): {
    passed: boolean;
    ruleName: string;
    error: string;
    hint: string;
  } {
    // Check for function declaration patterns
    const patterns = [
      new RegExp(`function\\s+${functionName}\\s*\\(`, 'i'),
      new RegExp(`const\\s+${functionName}\\s*=\\s*function`, 'i'),
      new RegExp(`const\\s+${functionName}\\s*=\\s*\\(`, 'i'),
      new RegExp(`let\\s+${functionName}\\s*=\\s*function`, 'i'),
      new RegExp(`let\\s+${functionName}\\s*=\\s*\\(`, 'i'),
      new RegExp(`var\\s+${functionName}\\s*=\\s*function`, 'i'),
      new RegExp(`var\\s+${functionName}\\s*=\\s*\\(`, 'i')
    ];
    
    const passed = patterns.some(pattern => pattern.test(userCode));
    
    return {
      passed,
      ruleName: 'function_exists',
      error: passed ? '' : `Function '${functionName}' not found`,
      hint: passed ? '' : `Make sure to define a function named '${functionName}'.`
    };
  }

  /**
   * Validate that a variable is declared
   */
  private validateVariableExists(userCode: string, variableName: string): {
    passed: boolean;
    ruleName: string;
    error: string;
    hint: string;
  } {
    // Check for variable declaration patterns
    const patterns = [
      new RegExp(`const\\s+${variableName}\\s*=`, 'i'),
      new RegExp(`let\\s+${variableName}\\s*=`, 'i'),
      new RegExp(`var\\s+${variableName}\\s*=`, 'i')
    ];
    
    const passed = patterns.some(pattern => pattern.test(userCode));
    
    return {
      passed,
      ruleName: 'variable_exists',
      error: passed ? '' : `Variable '${variableName}' not found`,
      hint: passed ? '' : `Make sure to declare a variable named '${variableName}'.`
    };
  }

  /**
   * Validate expected output (simplified - in production would actually execute code safely)
   */
  private validateOutputMatch(userCode: string, expectedOutput?: string, ruleOutput?: string): {
    passed: boolean;
    ruleName: string;
    error: string;
    hint: string;
  } {
    const targetOutput = ruleOutput || expectedOutput;
    
    if (!targetOutput) {
      return {
        passed: true,
        ruleName: 'output_match',
        error: '',
        hint: ''
      };
    }

    // Simple heuristic - check if code contains console.log with expected output
    const hasConsoleLog = /console\.log\s*\(/i.test(userCode);
    const containsExpected = targetOutput ? userCode.includes(targetOutput) : true;
    
    const passed = hasConsoleLog && containsExpected;
    
    return {
      passed,
      ruleName: 'output_match',
      error: passed ? '' : `Expected output '${targetOutput}' not found`,
      hint: passed ? '' : `Make sure your code outputs: ${targetOutput}`
    };
  }

  /**
   * Validate code structure (basic implementation)
   */
  private validateStructure(userCode: string, requirements: { [key: string]: any }): {
    passed: boolean;
    ruleName: string;
    error: string;
    hint: string;
  } {
    const errors: string[] = [];
    const hints: string[] = [];

    // Check for required structures
    if (requirements.hasIf && !/if\s*\(/i.test(userCode)) {
      errors.push('Missing if statement');
      hints.push('Add an if statement to handle conditions.');
    }

    if (requirements.hasLoop && !/for\s*\(|while\s*\(/i.test(userCode)) {
      errors.push('Missing loop structure');
      hints.push('Add a for or while loop.');
    }

    if (requirements.hasFunction && !/function\s+\w+|const\s+\w+\s*=\s*function|const\s+\w+\s*=\s*\(/i.test(userCode)) {
      errors.push('Missing function declaration');
      hints.push('Define a function.');
    }

    const passed = errors.length === 0;
    
    return {
      passed,
      ruleName: 'structure_check',
      error: errors.join(', '),
      hint: hints.join(' ')
    };
  }

  /**
   * Validate non-code steps (quiz, etc.)
   */
  private validateNonCodeStep(userInput: string, rules: ValidationRule[]): ValidationResult {
    for (const rule of rules) {
      if (rule.type === 'exact_match' && userInput.trim() === (rule.value as string).trim()) {
        return {
          isValid: true,
          score: 100,
          feedback: 'Correct!',
          errors: [],
          hints: [],
          passedRules: ['correct_answer'],
          failedRules: []
        };
      }
    }

    return {
      isValid: false,
      score: 0,
      feedback: 'Not quite right. Try again!',
      errors: ['Incorrect answer'],
      hints: ['Review the lesson content and try again.'],
      passedRules: [],
      failedRules: ['correct_answer']
    };
  }

  /**
   * Generate human-readable feedback
   */
  private generateFeedback(result: ValidationResult): string {
    if (result.isValid) {
      return result.score === 100 
        ? 'Perfect! Your solution is exactly right.' 
        : `Great job! Your solution works (${result.score}% correct).`;
    }

    if (result.score === 0) {
      return 'Keep trying! Here are some hints to help you improve your solution.';
    }

    return `You're on the right track (${result.score}% correct)! A few more adjustments and you'll have it.`;
  }
}

export default new CodeValidationService();