/**
 * Password validation utilities
 */

export interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
}

export const validatePassword = (password: string): PasswordValidationResult => {
  const errors: string[] = [];

  if (!password || typeof password !== 'string') {
    return {
      isValid: false,
      errors: ['Password is required']
    };
  }

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long');
  }

  if (password.length > 128) {
    errors.push('Password must be less than 128 characters long');
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }

  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    errors.push('Password must contain at least one special character (!@#$%^&*(),.?":{}|<>)');
  }

  // Check for common weak patterns
  if (/(.)\1{2,}/.test(password)) {
    errors.push('Password cannot contain more than 2 consecutive identical characters');
  }

  if (/123456|abcdef|qwerty|password|admin/i.test(password)) {
    errors.push('Password contains common patterns that are not allowed');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

export const getPasswordStrengthScore = (password: string): number => {
  let score = 0;
  
  // Length bonus
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  
  // Character variety bonus
  if (/[a-z]/.test(password)) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score += 1;
  
  // Additional complexity bonus
  if (/[^a-zA-Z0-9!@#$%^&*(),.?":{}|<>]/.test(password)) score += 1;
  
  return Math.min(score, 8); // Cap at 8
};

export const getPasswordStrengthLevel = (password: string): 'weak' | 'fair' | 'good' | 'strong' => {
  const score = getPasswordStrengthScore(password);
  
  if (score < 4) return 'weak';
  if (score < 6) return 'fair';
  if (score < 7) return 'good';
  return 'strong';
};