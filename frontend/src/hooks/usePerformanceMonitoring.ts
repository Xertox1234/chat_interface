import { useEffect, useCallback } from 'react';
import { addBreadcrumb, captureMessage } from '../config/sentry';

interface PerformanceMetrics {
  startTime: number;
  endTime?: number;
  duration?: number;
  operation: string;
  metadata?: Record<string, any>;
}

export const usePerformanceMonitoring = () => {
  const startPerformanceTimer = useCallback((operation: string, metadata?: Record<string, any>): PerformanceMetrics => {
    const startTime = performance.now();
    
    addBreadcrumb(`Performance: ${operation} started`, 'performance', {
      operation,  
      startTime,
      ...metadata
    });

    return {
      startTime,
      operation,
      metadata
    };
  }, []);

  const endPerformanceTimer = useCallback((metrics: PerformanceMetrics): void => {
    const endTime = performance.now();
    const duration = endTime - metrics.startTime;

    addBreadcrumb(`Performance: ${metrics.operation} completed`, 'performance', {
      operation: metrics.operation,
      duration: Math.round(duration),
      endTime,
      ...metrics.metadata
    });

    // Log slow operations as warnings
    if (duration > 1000) { // > 1 second
      captureMessage(`Slow operation detected: ${metrics.operation}`, 'warning', {
        operation: metrics.operation,
        duration,
        metadata: metrics.metadata
      });
    }
  }, []);

  const measureApiCall = useCallback(async <T>(
    operation: string, 
    apiCall: () => Promise<T>,
    metadata?: Record<string, any>
  ): Promise<T> => {
    const metrics = startPerformanceTimer(`API: ${operation}`, metadata);
    
    try {
      const result = await apiCall();
      endPerformanceTimer(metrics);
      return result;
    } catch (error) {
      endPerformanceTimer(metrics);
      throw error;
    }
  }, [startPerformanceTimer, endPerformanceTimer]);

  const measureRender = useCallback((componentName: string, renderTime?: number): void => {
    if (renderTime) {
      addBreadcrumb(`Render: ${componentName}`, 'performance', {
        component: componentName,
        renderTime: Math.round(renderTime)
      });

      if (renderTime > 16) { // > 1 frame at 60fps
        captureMessage(`Slow render detected: ${componentName}`, 'warning', {
          component: componentName,
          renderTime
        });
      }
    }
  }, []);

  // Monitor page load performance
  useEffect(() => {
    if (typeof window !== 'undefined' && window.performance) {
      const loadComplete = () => {
        const navTiming = window.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
        
        if (navTiming) {
          const metrics = {
            domContentLoaded: Math.round(navTiming.domContentLoadedEventEnd - navTiming.startTime),
            loadComplete: Math.round(navTiming.loadEventEnd - navTiming.startTime),
            firstContentfulPaint: 0
          };

          // Get First Contentful Paint if available
          const paintEntries = window.performance.getEntriesByType('paint');
          const fcp = paintEntries.find(entry => entry.name === 'first-contentful-paint');
          if (fcp) {
            metrics.firstContentfulPaint = Math.round(fcp.startTime);
          }

          addBreadcrumb('Page load performance', 'performance', metrics);

          // Log slow page loads
          if (metrics.loadComplete > 3000) { // > 3 seconds
            captureMessage('Slow page load detected', 'warning', { metrics });
          }
        }
      };

      if (document.readyState === 'complete') {
        loadComplete();
      } else {
        window.addEventListener('load', loadComplete);
        return () => window.removeEventListener('load', loadComplete);
      }
    }
  }, []);

  return {
    startPerformanceTimer,
    endPerformanceTimer,
    measureApiCall,
    measureRender
  };
};

export default usePerformanceMonitoring;