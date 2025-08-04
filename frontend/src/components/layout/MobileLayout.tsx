import React, { type ReactNode } from 'react';

interface MobileLayoutProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBack?: () => void;
  headerActions?: ReactNode;
  bottomNavigation?: ReactNode;
}

export const MobileLayout: React.FC<MobileLayoutProps> = ({
  children,
  title,
  subtitle,
  showBackButton = false,
  onBack,
  headerActions,
  bottomNavigation
}) => {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Mobile Header */}
      {(title || showBackButton || headerActions) && (
        <div className="bg-white shadow-sm border-b sticky top-0 z-40">
          <div className="px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                {showBackButton && (
                  <button
                    onClick={onBack}
                    className="p-2 -ml-2 text-gray-600 hover:text-gray-900 transition-colors"
                    aria-label="Go back"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                )}
                {title && (
                  <div>
                    <h1 className="text-lg font-semibold text-gray-900 truncate">
                      {title}
                    </h1>
                    {subtitle && (
                      <p className="text-sm text-gray-500 truncate">
                        {subtitle}
                      </p>
                    )}
                  </div>
                )}
              </div>
              {headerActions && (
                <div className="flex items-center space-x-2">
                  {headerActions}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        {children}
      </main>

      {/* Bottom Navigation */}
      {bottomNavigation && (
        <div className="bg-white border-t border-gray-200 safe-area-bottom">
          {bottomNavigation}
        </div>
      )}
    </div>
  );
};

// Mobile-optimized card component
interface MobileCardProps {
  children: ReactNode;
  padding?: 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
}

export const MobileCard: React.FC<MobileCardProps> = ({
  children,
  padding = 'md',
  className = '',
  onClick
}) => {
  const paddingClasses = {
    sm: 'p-3',
    md: 'p-4',
    lg: 'p-6'
  };

  return (
    <div
      className={`bg-white rounded-lg shadow-sm border border-gray-200 ${paddingClasses[padding]} ${
        onClick ? 'cursor-pointer active:bg-gray-50' : ''
      } ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
};

// Mobile-optimized course card
interface MobileCourseCardProps {
  title: string;
  description: string;
  progress?: number;
  difficulty: string;
  duration: string;
  image?: string;
  onClick?: () => void;
}

export const MobileCourseCard: React.FC<MobileCourseCardProps> = ({
  title,
  description,
  progress,
  difficulty,
  duration,
  image,
  onClick
}) => {
  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty.toLowerCase()) {
      case 'beginner': return 'bg-green-100 text-green-800';
      case 'intermediate': return 'bg-yellow-100 text-yellow-800';
      case 'advanced': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <MobileCard onClick={onClick} className="active:scale-95 transition-transform">
      <div className="flex space-x-3">
        {/* Course Image/Icon */}
        <div className="flex-shrink-0">
          {image ? (
            <img
              src={image}
              alt={title}
              className="w-16 h-16 rounded-lg object-cover"
            />
          ) : (
            <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center">
              <span className="text-2xl">📚</span>
            </div>
          )}
        </div>

        {/* Course Info */}
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-gray-900 text-sm truncate mb-1">
            {title}
          </h3>
          <p className="text-xs text-gray-600 line-clamp-2 mb-2">
            {description}
          </p>
          
          {/* Meta Information */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getDifficultyColor(difficulty)}`}>
                {difficulty}
              </span>
              <span className="text-xs text-gray-500">
                {duration}
              </span>
            </div>
            
            {progress !== undefined && (
              <div className="text-xs text-blue-600 font-medium">
                {progress}%
              </div>
            )}
          </div>

          {/* Progress Bar */}
          {progress !== undefined && (
            <div className="mt-2">
              <div className="w-full bg-gray-200 rounded-full h-1.5">
                <div 
                  className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </MobileCard>
  );
};

// Mobile bottom navigation
interface BottomNavItem {
  icon: string;
  label: string;
  href: string;
  isActive?: boolean;
  badge?: number;
}

interface MobileBottomNavProps {
  items: BottomNavItem[];
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ items }) => {
  return (
    <div className="flex items-center justify-around py-2">
      {items.map((item, index) => (
        <a
          key={index}
          href={item.href}
          className={`flex flex-col items-center py-2 px-3 rounded-lg transition-colors ${
            item.isActive 
              ? 'text-blue-600 bg-blue-50' 
              : 'text-gray-600 hover:text-gray-900 active:bg-gray-100'
          }`}
        >
          <div className="relative">
            <span className="text-xl">{item.icon}</span>
            {item.badge && item.badge > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {item.badge > 99 ? '99+' : item.badge}
              </span>
            )}
          </div>
          <span className="text-xs mt-1 font-medium">
            {item.label}
          </span>
        </a>
      ))}
    </div>
  );
};

// Mobile floating action button
interface MobileFABProps {
  icon: string;
  onClick: () => void;
  position?: 'bottom-right' | 'bottom-center' | 'bottom-left';
  size?: 'sm' | 'md' | 'lg';
  color?: 'blue' | 'green' | 'red' | 'purple';
}

export const MobileFAB: React.FC<MobileFABProps> = ({
  icon,
  onClick,
  position = 'bottom-right',
  size = 'md',
  color = 'blue'
}) => {
  const positionClasses = {
    'bottom-right': 'bottom-6 right-6',
    'bottom-center': 'bottom-6 left-1/2 transform -translate-x-1/2',
    'bottom-left': 'bottom-6 left-6'
  };

  const sizeClasses = {
    sm: 'w-12 h-12 text-lg',
    md: 'w-14 h-14 text-xl',
    lg: 'w-16 h-16 text-2xl'
  };

  const colorClasses = {
    blue: 'bg-blue-600 hover:bg-blue-700 text-white',
    green: 'bg-green-600 hover:bg-green-700 text-white',
    red: 'bg-red-600 hover:bg-red-700 text-white',
    purple: 'bg-purple-600 hover:bg-purple-700 text-white'
  };

  return (
    <button
      onClick={onClick}
      className={`fixed z-50 rounded-full shadow-lg transition-all duration-200 active:scale-95 ${
        positionClasses[position]
      } ${sizeClasses[size]} ${colorClasses[color]}`}
    >
      <span>{icon}</span>
    </button>
  );
};

// Mobile pull-to-refresh component
interface MobilePullToRefreshProps {
  children: ReactNode;
  onRefresh: () => Promise<void>;
  isRefreshing?: boolean;
}

export const MobilePullToRefresh: React.FC<MobilePullToRefreshProps> = ({
  children,
  onRefresh,
  isRefreshing = false
}) => {
  const [pullDistance, setPullDistance] = React.useState(0);
  const [startY, setStartY] = React.useState(0);

  const handleTouchStart = (e: React.TouchEvent) => {
    setStartY(e.touches[0].clientY);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const currentY = e.touches[0].clientY;
    const distance = currentY - startY;
    
    if (distance > 0 && window.scrollY === 0) {
      setPullDistance(Math.min(distance, 100));
    }
  };

  const handleTouchEnd = async () => {
    if (pullDistance > 80) {
      await onRefresh();
    }
    setPullDistance(0);
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative"
    >
      {/* Pull to refresh indicator */}
      {pullDistance > 0 && (
        <div
          className="absolute top-0 left-0 right-0 flex justify-center items-center bg-blue-50 transition-all duration-200"
          style={{ height: `${pullDistance}px` }}
        >
          <div className="text-blue-600 text-sm">
            {pullDistance > 80 ? '🔄 Release to refresh' : '↓ Pull to refresh'}
          </div>
        </div>
      )}
      
      {/* Loading indicator */}
      {isRefreshing && (
        <div className="absolute top-0 left-0 right-0 h-16 flex justify-center items-center bg-blue-50">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
        </div>
      )}
      
      <div style={{ paddingTop: isRefreshing ? '64px' : `${pullDistance}px` }}>
        {children}
      </div>
    </div>
  );
};