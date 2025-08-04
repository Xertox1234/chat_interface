import React, { useEffect } from 'react';

/**
 * Component to handle mobile-specific optimizations and behaviors
 */
const MobileOptimizations: React.FC = () => {
  useEffect(() => {
    // Prevent zoom on input focus for iOS Safari
    const preventZoom = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        const viewport = document.querySelector('meta[name="viewport"]');
        if (viewport) {
          viewport.setAttribute('content', 
            'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no'
          );
          
          // Restore zoom capability after a delay
          setTimeout(() => {
            viewport.setAttribute('content', 
              'width=device-width, initial-scale=1.0'
            );
          }, 500);
        }
      }
    };

    // Handle touch events for better mobile interaction
    const handleTouchStart = (e: TouchEvent) => {
      // Add active state for touch feedback
      const target = e.target as HTMLElement;
      if (target.matches('button') || target.closest('button')) {
        target.style.opacity = '0.7';
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      // Remove active state
      const target = e.target as HTMLElement;
      if (target.matches('button') || target.closest('button')) {
        setTimeout(() => {
          target.style.opacity = '';
        }, 100);
      }
    };

    // Improve scrolling performance on mobile
    const improveScrolling = () => {
      (document.body.style as any).webkitOverflowScrolling = 'touch';
      (document.body.style as any).overscrollBehaviorY = 'contain';
    };

    // Add event listeners
    document.addEventListener('focusin', preventZoom);
    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });
    
    // Apply mobile optimizations
    improveScrolling();

    // Cleanup
    return () => {
      document.removeEventListener('focusin', preventZoom);
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  return null; // This component doesn't render anything
};

export default MobileOptimizations;