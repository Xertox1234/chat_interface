import * as Sentry from '@sentry/react';

export const initSentry = (): void => {
  if (!import.meta.env.VITE_SENTRY_DSN) {
    console.warn('Sentry DSN not configured. Error tracking disabled.');
    return;
  }

  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE || 'development',
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: false,
        blockAllMedia: false,
      }),
    ],
    tracesSampleRate: import.meta.env.MODE === 'production' ? 0.1 : 1.0,
    replaysSessionSampleRate: import.meta.env.MODE === 'production' ? 0.1 : 1.0,
    replaysOnErrorSampleRate: 1.0,
    beforeSend(event, hint) {
      if (import.meta.env.MODE === 'development') {
        console.log('Sentry Event:', event, hint);
      }
      
      // Filter out low-priority errors
      if (event.exception) {
        const error = hint.originalException as Error;
        if (error?.message?.includes('ChunkLoadError') || 
            error?.message?.includes('Loading chunk')) {
          return null; // Don't send chunk loading errors
        }
      }
      
      return event;
    },
  });
};

export const captureError = (
  error: Error, 
  context?: Record<string, any>, 
  user?: { id: string; email?: string; username?: string }
): void => {
  Sentry.withScope((scope) => {
    if (context) {
      Object.keys(context).forEach(key => {
        scope.setContext(key, context[key]);
      });
    }
    
    if (user) {
      scope.setUser(user);
    }
    
    scope.setLevel('error');
    Sentry.captureException(error);
  });
};

export const captureMessage = (
  message: string, 
  level: Sentry.SeverityLevel = 'info', 
  context?: Record<string, any>
): void => {
  Sentry.withScope((scope) => {
    if (context) {
      Object.keys(context).forEach(key => {
        scope.setContext(key, context[key]);
      });
    }
    
    scope.setLevel(level);
    Sentry.captureMessage(message);
  });
};

export const setUserContext = (user: { id: string; email?: string; username?: string }): void => {
  Sentry.setUser(user);
};

export const addBreadcrumb = (message: string, category?: string, data?: Record<string, any>): void => {
  Sentry.addBreadcrumb({
    message,
    category: category || 'user-action',
    level: 'info',
    data
  });
};

export { Sentry };
export default Sentry;