import validator from 'validator';
import { AppError, createValidationError } from './errorHandling';

/**
 * Validation result interface
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Email validation with comprehensive checks
 */
export const validateEmail = (email: string): ValidationResult => {
  const errors: string[] = [];

  if (!email || typeof email !== 'string') {
    return {
      isValid: false,
      errors: ['Email is required and must be a string']
    };
  }

  const trimmedEmail = email.trim();

  if (trimmedEmail.length === 0) {
    errors.push('Email cannot be empty');
  }

  if (trimmedEmail.length > 254) {
    errors.push('Email must be less than 254 characters');
  }

  if (!validator.isEmail(trimmedEmail)) {
    errors.push('Email format is invalid');
  }

  // Additional checks for suspicious patterns
  if (trimmedEmail.includes('..')) {
    errors.push('Email cannot contain consecutive dots');
  }

  if (trimmedEmail.startsWith('.') || trimmedEmail.endsWith('.')) {
    errors.push('Email cannot start or end with a dot');
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Sanitize and validate email
 */
export const sanitizeEmail = (email: string): string => {
  if (!email || typeof email !== 'string') {
    throw createValidationError('email', 'Email must be a valid string');
  }

  const sanitized = validator.normalizeEmail(email.trim().toLowerCase()) || '';
  
  if (!sanitized) {
    throw createValidationError('email', 'Unable to normalize email address');
  }

  const validation = validateEmail(sanitized);
  if (!validation.isValid) {
    throw createValidationError('email', validation.errors.join(', '));
  }

  return sanitized;
};

/**
 * Name validation (for first name, last name)
 */
export const validateName = (name: string, fieldName: string): ValidationResult => {
  const errors: string[] = [];

  if (typeof name !== 'string') {
    return {
      isValid: false,
      errors: [`${fieldName} must be a string`]
    };
  }

  const trimmedName = name.trim();

  if (trimmedName.length === 0) {
    errors.push(`${fieldName} cannot be empty`);
  }

  if (trimmedName.length > 100) {
    errors.push(`${fieldName} must be less than 100 characters`);
  }

  if (!/^[a-zA-Z\s\-'\.]+$/.test(trimmedName)) {
    errors.push(`${fieldName} can only contain letters, spaces, hyphens, apostrophes, and periods`);
  }

  if (/^\s|\s$/.test(name)) {
    errors.push(`${fieldName} cannot start or end with whitespace`);
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Sanitize name field
 */
export const sanitizeName = (name: string, fieldName: string): string => {
  if (!name || typeof name !== 'string') {
    throw createValidationError(fieldName, `${fieldName} must be a valid string`);
  }

  const sanitized = name.trim();
  
  const validation = validateName(sanitized, fieldName);
  if (!validation.isValid) {
    throw createValidationError(fieldName, validation.errors.join(', '));
  }

  return sanitized;
};

/**
 * UUID validation
 */
export const validateUUID = (uuid: string): boolean => {
  return validator.isUUID(uuid, 4);
};

/**
 * Positive integer validation
 */
export const validatePositiveInteger = (value: any, fieldName: string): number => {
  const num = parseInt(value, 10);
  
  if (isNaN(num) || num <= 0) {
    throw createValidationError(fieldName, `${fieldName} must be a positive integer`);
  }
  
  return num;
};

/**
 * Non-negative integer validation
 */
export const validateNonNegativeInteger = (value: any, fieldName: string): number => {
  const num = parseInt(value, 10);
  
  if (isNaN(num) || num < 0) {
    throw createValidationError(fieldName, `${fieldName} must be a non-negative integer`);
  }
  
  return num;
};

/**
 * String length validation
 */
export const validateStringLength = (
  str: string,
  fieldName: string,
  minLength: number = 0,
  maxLength: number = 1000
): ValidationResult => {
  const errors: string[] = [];

  if (typeof str !== 'string') {
    return {
      isValid: false,
      errors: [`${fieldName} must be a string`]
    };
  }

  if (str.length < minLength) {
    errors.push(`${fieldName} must be at least ${minLength} characters long`);
  }

  if (str.length > maxLength) {
    errors.push(`${fieldName} must be less than ${maxLength} characters long`);
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Enum validation
 */
export const validateEnum = <T>(
  value: any,
  enumValues: T[],
  fieldName: string
): T => {
  if (!enumValues.includes(value)) {
    throw createValidationError(
      fieldName,
      `${fieldName} must be one of: ${enumValues.join(', ')}`
    );
  }
  
  return value;
};

/**
 * URL validation
 */
export const validateURL = (url: string, fieldName: string = 'URL'): ValidationResult => {
  const errors: string[] = [];

  if (!url || typeof url !== 'string') {
    return {
      isValid: false,
      errors: [`${fieldName} is required and must be a string`]
    };
  }

  if (!validator.isURL(url, {
    protocols: ['http', 'https'],
    require_protocol: true,
    require_valid_protocol: true
  })) {
    errors.push(`${fieldName} must be a valid HTTP or HTTPS URL`);
  }

  return {
    isValid: errors.length === 0,
    errors
  };
};

/**
 * Sanitize HTML content (basic)
 */
export const sanitizeHTML = (html: string): string => {
  if (!html || typeof html !== 'string') {
    return '';
  }

  // Basic HTML sanitization - remove script tags and on* attributes
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+="[^"]*"/g, '')
    .replace(/on\w+='[^']*'/g, '')
    .replace(/javascript:/gi, '');
};

/**
 * Validate JSON structure
 */
export const validateJSON = (jsonString: string, fieldName: string = 'JSON'): any => {
  try {
    return JSON.parse(jsonString);
  } catch (error) {
    throw createValidationError(fieldName, `${fieldName} must be valid JSON`);
  }
};

/**
 * Validate file extension
 */
export const validateFileExtension = (
  filename: string,
  allowedExtensions: string[],
  fieldName: string = 'file'
): boolean => {
  if (!filename || typeof filename !== 'string') {
    throw createValidationError(fieldName, `${fieldName} name is required`);
  }

  const extension = filename.toLowerCase().split('.').pop();
  
  if (!extension || !allowedExtensions.includes(extension)) {
    throw createValidationError(
      fieldName,
      `${fieldName} must have one of the following extensions: ${allowedExtensions.join(', ')}`
    );
  }

  return true;
};