import React, { Component, type ReactNode } from 'react';
import { captureError, addBreadcrumb } from '../../config/sentry';

// Error boundary component
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
  errorInfo?: React.ErrorInfo;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ error, errorInfo });
    
    // Capture error with Sentry
    captureError(error, {
      react_error_boundary: {
        componentStack: errorInfo.componentStack,
        errorBoundary: this.constructor.name
      }
    });
    
    // Add breadcrumb for error boundary activation
    addBreadcrumb('Error boundary caught an error', 'error', {
      errorMessage: error.message,
      errorStack: error.stack,
      componentStack: errorInfo.componentStack
    });
    
    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      
      return (
        <ErrorFallback 
          error={this.state.error}
          resetError={() => this.setState({ hasError: false, error: undefined })}
        />
      );
    }

    return this.props.children;
  }
}

// Default error fallback component
interface ErrorFallbackProps {
  error?: Error;
  resetError: () => void;
}

export const ErrorFallback: React.FC<ErrorFallbackProps> = ({ error, resetError }) => {
  // Add breadcrumb when error fallback is displayed
  React.useEffect(() => {
    if (error) {
      addBreadcrumb('Error fallback displayed to user', 'ui', {
        errorMessage: error.message,
        errorStack: error.stack
      });
    }
  }, [error]);
  
  const handleReset = () => {
    addBreadcrumb('User attempted error recovery', 'user-action', {
      action: 'reset_error',
      errorMessage: error?.message
    });
    resetError();
  };
  
  const handleReload = () => {
    addBreadcrumb('User triggered page reload', 'user-action', {
      action: 'reload_page',
      errorMessage: error?.message
    });
    window.location.reload();
  };
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 text-center">
        <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
          <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Oops! Something went wrong
        </h3>
        <p className="text-sm text-gray-500 mb-6">
          We're sorry, but something unexpected happened. Please try again.
        </p>
        {error && import.meta.env.DEV && (
          <div className="bg-gray-100 rounded p-3 mb-4 text-left">
            <p className="text-xs font-mono text-gray-800">{error.message}</p>
          </div>
        )}
        <div className="flex space-x-3">
          <button
            onClick={handleReset}
            className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
          >
            Try Again
          </button>
          <button
            onClick={handleReload}
            className="flex-1 bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition-colors"
          >
            Reload Page
          </button>
        </div>
      </div>
    </div>
  );
};

// API error component
interface ApiErrorProps {
  error: {
    message: string;
    status?: number;
    code?: string;
  };
  onRetry?: () => void;
  onDismiss?: () => void;
}

export const ApiError: React.FC<ApiErrorProps> = ({ error, onRetry, onDismiss }) => {
  // Log API error display
  React.useEffect(() => {
    addBreadcrumb('API error displayed to user', 'error', {
      errorMessage: error.message,
      errorStatus: error.status,
      errorCode: error.code
    });
  }, [error]);
  
  const handleRetry = () => {
    addBreadcrumb('User retried failed API call', 'user-action', {
      action: 'retry_api_call',
      errorStatus: error.status,
      errorCode: error.code
    });
    onRetry?.();
  };
  
  const handleDismiss = () => {
    addBreadcrumb('User dismissed API error', 'user-action', {
      action: 'dismiss_error',
      errorStatus: error.status,
      errorCode: error.code
    });
    onDismiss?.();
  };
  const getErrorIcon = () => {
    if (error.status === 404) return '🔍';
    if (error.status === 403) return '🔒';
    if (error.status === 500) return '🔧';
    return '⚠️';
  };

  const getErrorTitle = () => {
    switch (error.status) {
      case 404: return 'Not Found';
      case 403: return 'Access Denied';
      case 500: return 'Server Error';
      case 429: return 'Too Many Requests';
      default: return 'Something went wrong';
    }
  };

  const getErrorDescription = () => {
    switch (error.status) {
      case 404: return 'The content you\'re looking for doesn\'t exist.';
      case 403: return 'You don\'t have permission to access this resource.';
      case 500: return 'Our servers are experiencing issues. Please try again later.';
      case 429: return 'You\'re making too many requests. Please wait a moment.';
      default: return error.message || 'An unexpected error occurred.';
    }
  };

  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
      <div className="flex items-start">
        <div className="text-2xl mr-3">{getErrorIcon()}</div>
        <div className="flex-1">
          <h3 className="text-sm font-medium text-red-800">
            {getErrorTitle()}
          </h3>
          <p className="text-sm text-red-700 mt-1">
            {getErrorDescription()}
          </p>
          {error.code && (
            <p className="text-xs text-red-600 mt-1 font-mono">
              Error Code: {error.code}
            </p>
          )}
          <div className="mt-3 flex space-x-2">
            {onRetry && (
              <button
                onClick={handleRetry}
                className="text-sm bg-red-100 text-red-800 px-3 py-1 rounded hover:bg-red-200 transition-colors"
              >
                Try Again
              </button>
            )}
            {onDismiss && (
              <button
                onClick={handleDismiss}
                className="text-sm text-red-600 hover:text-red-800 px-3 py-1"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Form validation error component
interface FormErrorProps {
  errors: { [key: string]: string };
  field?: string;
}

export const FormError: React.FC<FormErrorProps> = ({ errors, field }) => {
  const errorMessage = field ? errors[field] : Object.values(errors)[0];
  
  if (!errorMessage) return null;

  return (
    <div className="flex items-center space-x-2 text-red-600 text-sm mt-1">
      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
      </svg>
      <span>{errorMessage}</span>
    </div>
  );
};

// Network error component
export const NetworkError: React.FC<{ onRetry?: () => void }> = ({ onRetry }) => {
  // Log network error display
  React.useEffect(() => {
    addBreadcrumb('Network error displayed to user', 'error', {
      errorType: 'network_error'
    });
  }, []);
  
  const handleRetry = () => {
    addBreadcrumb('User retried after network error', 'user-action', {
      action: 'retry_network_operation'
    });
    onRetry?.();
  };
  
  return (
    <div className="text-center py-8">
      <div className="text-6xl mb-4">📡</div>
      <h3 className="text-lg font-medium text-gray-900 mb-2">
        Connection Problem
      </h3>
      <p className="text-gray-500 mb-4">
        Please check your internet connection and try again.
      </p>
      {onRetry && (
        <button
          onClick={handleRetry}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
        >
          Try Again
        </button>
      )}
    </div>
  );
};

// Empty state component
interface EmptyStateProps {
  icon?: string;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
}

export const EmptyState: React.FC<EmptyStateProps> = ({ 
  icon = '📭', 
  title, 
  description, 
  action 
}) => {
  return (
    <div className="text-center py-12">
      <div className="text-6xl mb-4">{icon}</div>
      <h3 className="text-lg font-medium text-gray-900 mb-2">
        {title}
      </h3>
      <p className="text-gray-500 mb-6 max-w-sm mx-auto">
        {description}
      </p>
      {action && (
        <button
          onClick={action.onClick}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
        >
          {action.label}
        </button>
      )}
    </div>
  );
};

// Toast notification component
interface ToastProps {
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  onClose?: () => void;
  autoClose?: boolean;
  duration?: number;
}

export const Toast: React.FC<ToastProps> = ({ 
  type, 
  title, 
  message, 
  onClose,
  autoClose = true,
  duration = 5000
}) => {
  const [isVisible, setIsVisible] = React.useState(true);

  React.useEffect(() => {
    if (autoClose) {
      const timer = setTimeout(() => {
        setIsVisible(false);
        setTimeout(() => onClose?.(), 300);
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [autoClose, duration, onClose]);

  const getToastStyles = () => {
    const baseStyles = "fixed top-4 right-4 max-w-sm w-full bg-white border-l-4 rounded-lg shadow-lg p-4 transition-all duration-300 z-50";
    
    switch (type) {
      case 'success':
        return `${baseStyles} border-green-500`;
      case 'error':
        return `${baseStyles} border-red-500`;
      case 'warning':
        return `${baseStyles} border-yellow-500`;
      case 'info':
        return `${baseStyles} border-blue-500`;
      default:
        return `${baseStyles} border-gray-500`;
    }
  };

  const getIcon = () => {
    switch (type) {
      case 'success': return '✅';
      case 'error': return '❌';
      case 'warning': return '⚠️';
      case 'info': return 'ℹ️';
      default: return '📝';
    }
  };

  if (!isVisible) return null;

  return (
    <div className={getToastStyles()}>
      <div className="flex items-start">
        <div className="text-xl mr-3">{getIcon()}</div>
        <div className="flex-1">
          <h4 className="text-sm font-medium text-gray-900">{title}</h4>
          {message && (
            <p className="text-sm text-gray-500 mt-1">{message}</p>
          )}
        </div>
        {onClose && (
          <button
            onClick={() => {
              setIsVisible(false);
              setTimeout(() => onClose(), 300);
            }}
            className="ml-3 text-gray-400 hover:text-gray-600"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

// Global error handler hook
export const useErrorHandler = () => {
  const [error, setError] = React.useState<Error | null>(null);

  const handleError = React.useCallback((error: Error) => {
    // Capture error with Sentry
    captureError(error, {
      context: 'useErrorHandler',
      errorHandler: 'hook'
    });
    
    setError(error);
    
    addBreadcrumb('Error handled by useErrorHandler hook', 'error', {
      errorMessage: error.message,
      errorStack: error.stack
    });
  }, []);

  const clearError = React.useCallback(() => {
    addBreadcrumb('Error cleared by user', 'user-action', {
      action: 'clear_error'
    });
    setError(null);
  }, []);

  return { error, handleError, clearError };
};

// Retry wrapper component
interface RetryWrapperProps {
  children: ReactNode;
  maxRetries?: number;
  retryDelay?: number;
  onRetry?: (attempt: number) => void;
}

export const RetryWrapper: React.FC<RetryWrapperProps> = ({
  children,
  maxRetries = 3,
  retryDelay = 1000,
  onRetry
}) => {
  const [retryCount, setRetryCount] = React.useState(0);
  const [error, setError] = React.useState<Error | null>(null);

  const handleRetry = React.useCallback(() => {
    if (retryCount < maxRetries) {
      setError(null);
      setRetryCount(prev => prev + 1);
      onRetry?.(retryCount + 1);
      
      setTimeout(() => {
        // Retry logic would go here
      }, retryDelay);
    }
  }, [retryCount, maxRetries, retryDelay, onRetry]);

  if (error && retryCount >= maxRetries) {
    return (
      <div className="text-center py-8">
        <div className="text-red-600 text-4xl mb-4">⚠️</div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Maximum Retries Exceeded
        </h3>
        <p className="text-gray-500">
          We've tried {maxRetries} times but couldn't complete the operation.
        </p>
      </div>
    );
  }

  return (
    <ErrorBoundary
      onError={(error) => {
        setError(error);
        handleRetry();
      }}
      fallback={
        <div className="text-center py-8">
          <div className="text-4xl mb-4">🔄</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Retrying... ({retryCount}/{maxRetries})
          </h3>
          <button
            onClick={handleRetry}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors"
          >
            Retry Now
          </button>
        </div>
      }
    >
      {children}
    </ErrorBoundary>
  );
};