import * as Sentry from '@sentry/node';
import { nodeProfilingIntegration } from '@sentry/profiling-node';
import logger from './logger';

export const initSentry = (): void => {
  if (!process.env.SENTRY_DSN) {
    logger.warn('Sentry DSN not configured. Error tracking disabled.');
    return;
  }

  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    integrations: [
      Sentry.httpIntegration(),
      Sentry.expressIntegration(),
      nodeProfilingIntegration(),
    ],
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    profilesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    beforeSend(event) {
      if (process.env.NODE_ENV === 'development') {
        logger.debug('Sentry Event:', { event });
      }
      return event;
    },
    beforeSendTransaction(event) {
      if (process.env.NODE_ENV === 'development') {
        logger.debug('Sentry Transaction:', { event });
      }
      return event;
    }
  });
};

export const captureError = (error: Error, context?: Record<string, any>, user?: { id: string; email?: string }): void => {
  Sentry.withScope((scope) => {
    if (context) {
      Object.keys(context).forEach(key => {
        scope.setContext(key, context[key]);
      });
    }
    
    if (user) {
      scope.setUser(user);
    }
    
    Sentry.captureException(error);
  });
};

export const captureMessage = (message: string, level: Sentry.SeverityLevel = 'info', context?: Record<string, any>): void => {
  Sentry.withScope((scope) => {
    if (context) {
      Object.keys(context).forEach(key => {
        scope.setContext(key, context[key]);
      });
    }
    
    Sentry.captureMessage(message, level);
  });
};

export { Sentry };
export default Sentry;