import { useState, useCallback } from 'react';
import { captureError, addBreadcrumb } from '../config/sentry';

export interface ApiError {
  message: string;
  status?: number;
  code?: string;
  details?: any;
}

export interface UseErrorHandlingReturn {
  error: ApiError | null;
  isError: boolean;
  setError: (error: ApiError | string | null) => void;
  clearError: () => void;
  handleApiError: (error: any) => void;
  retryWithErrorHandling: <T>(fn: () => Promise<T>) => Promise<T | null>;
}

export const useErrorHandling = (): UseErrorHandlingReturn => {
  const [error, setErrorState] = useState<ApiError | null>(null);

  const setError = useCallback((error: ApiError | string | null) => {
    if (error === null) {
      setErrorState(null);
    } else if (typeof error === 'string') {
      const errorObj = { message: error };
      setErrorState(errorObj);
      
      // Capture string errors as messages
      addBreadcrumb('Error set via useErrorHandling', 'error', {
        errorMessage: error,
        errorType: 'string'
      });
    } else {
      setErrorState(error);
      
      // Capture structured errors with context
      addBreadcrumb('API error set via useErrorHandling', 'error', {
        errorMessage: error.message,
        errorStatus: error.status,
        errorCode: error.code,
        errorType: 'structured'
      });
    }
  }, []);

  const clearError = useCallback(() => {
    addBreadcrumb('Error cleared via useErrorHandling', 'user-action', {
      action: 'clear_error',
      hadError: !!error
    });
    setErrorState(null);
  }, [error]);

  const handleApiError = useCallback((error: any) => {
    let apiError: ApiError;
    
    if (error.response) {
      // Server responded with error status
      apiError = {
        message: error.response.data?.message || error.response.data?.error || 'Server error occurred',
        status: error.response.status,
        code: error.response.data?.code,
        details: error.response.data
      };
      
      // Capture server errors with full context
      captureError(new Error(apiError.message), {
        api_error: {
          status: error.response.status,
          statusText: error.response.statusText,
          url: error.config?.url,
          method: error.config?.method,
          headers: error.config?.headers,
          data: error.response.data
        },
        request_config: {
          baseURL: error.config?.baseURL,
          timeout: error.config?.timeout
        }
      });
      
      addBreadcrumb('API server error handled', 'error', {
        status: error.response.status,
        url: error.config?.url,
        method: error.config?.method
      });
    } else if (error.request) {
      // Network error
      apiError = {
        message: 'Network error. Please check your connection and try again.',
        code: 'NETWORK_ERROR'
      };
      
      // Capture network errors
      captureError(new Error('Network error'), {
        network_error: {
          requestConfig: error.config,
          requestData: error.request
        }
      });
      
      addBreadcrumb('Network error handled', 'error', {
        url: error.config?.url,
        method: error.config?.method
      });
    } else {
      // Other error
      apiError = {
        message: error.message || 'An unexpected error occurred',
        code: 'UNKNOWN_ERROR'
      };
      
      // Capture unknown errors
      captureError(error instanceof Error ? error : new Error(error.message || 'Unknown error'), {
        unknown_error: {
          originalError: error,
          errorType: typeof error
        }
      });
      
      addBreadcrumb('Unknown error handled', 'error', {
        errorMessage: error.message || 'Unknown',
        errorType: typeof error
      });
    }
    
    setErrorState(apiError);
  }, []);

  const retryWithErrorHandling = useCallback(async <T>(fn: () => Promise<T>): Promise<T | null> => {
    try {
      clearError();
      addBreadcrumb('Retry operation started', 'user-action', {
        action: 'retry_with_error_handling'
      });
      
      const result = await fn();
      
      addBreadcrumb('Retry operation succeeded', 'user-action', {
        action: 'retry_success'
      });
      
      return result;
    } catch (error) {
      addBreadcrumb('Retry operation failed', 'error', {
        action: 'retry_failed',
        errorMessage: (error as Error).message
      });
      
      handleApiError(error);
      return null;
    }
  }, [clearError, handleApiError]);

  return {
    error,
    isError: error !== null,
    setError,
    clearError,
    handleApiError,
    retryWithErrorHandling
  };
};