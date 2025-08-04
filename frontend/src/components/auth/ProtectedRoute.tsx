import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { addBreadcrumb } from '../../config/sentry';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  requireAdmin?: boolean;
  requireInstructor?: boolean;
  fallback?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireAuth = true,
  requireAdmin = false,
  requireInstructor = false,
  fallback
}) => {
  const { isAuthenticated, isAdmin, isInstructor, isLoading, user } = useAuth();

  // Show loading spinner while checking auth
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Check authentication requirement
  if (requireAuth && !isAuthenticated) {
    addBreadcrumb('Access blocked - authentication required', 'auth', {
      component: 'ProtectedRoute',
      requireAuth: true,
      isAuthenticated: false,
      userId: user?.uuid
    });
    return fallback || <LoginRequired />;
  }

  // Check admin requirement
  if (requireAdmin && !isAdmin) {
    addBreadcrumb('Access blocked - admin role required', 'auth', {
      component: 'ProtectedRoute',
      requireAdmin: true,
      isAdmin: false,
      userRole: user?.role,
      userId: user?.uuid
    });
    return fallback || <AccessDenied requiredRole="admin" userRole={user?.role} />;
  }

  // Check instructor requirement
  if (requireInstructor && !isInstructor) {
    addBreadcrumb('Access blocked - instructor role required', 'auth', {
      component: 'ProtectedRoute',
      requireInstructor: true,
      isInstructor: false,
      userRole: user?.role,
      userId: user?.uuid
    });
    return fallback || <AccessDenied requiredRole="instructor" userRole={user?.role} />;
  }

  // Access granted - log successful navigation
  React.useEffect(() => {
    addBreadcrumb('Protected route access granted', 'navigation', {
      component: 'ProtectedRoute',
      requireAuth,
      requireAdmin,
      requireInstructor,
      userRole: user?.role,
      userId: user?.uuid
    });
  }, [requireAuth, requireAdmin, requireInstructor, user?.role, user?.uuid]);
  
  return <>{children}</>;
};

const LoginRequired: React.FC = () => {
  // Log when authentication required page is shown
  React.useEffect(() => {
    addBreadcrumb('Login required page displayed', 'auth', {
      component: 'LoginRequired',
      action: 'display_login_required'
    });
  }, []);
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 text-red-600">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            Authentication Required
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            You need to be logged in to access this page.
          </p>
          <div className="mt-8 space-y-4">
            <a
              href="/login"
              onClick={() => addBreadcrumb('User clicked sign in', 'user-action', {
                component: 'LoginRequired',
                action: 'click_sign_in'
              })}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Sign In
            </a>
            <a
              href="/register"
              onClick={() => addBreadcrumb('User clicked create account', 'user-action', {
                component: 'LoginRequired',
                action: 'click_register'
              })}
              className="group relative w-full flex justify-center py-2 px-4 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Create Account
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AccessDeniedProps {
  requiredRole?: string;
  userRole?: string;
}

const AccessDenied: React.FC<AccessDeniedProps> = ({ requiredRole, userRole }) => {
  // Log when access denied page is shown
  React.useEffect(() => {
    addBreadcrumb('Access denied page displayed', 'auth', {
      component: 'AccessDenied',
      requiredRole,
      userRole,
      action: 'display_access_denied'
    });
  }, [requiredRole, userRole]);
  
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 text-red-600">
            <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </div>
          <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
            Access Denied
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            You don't have permission to access this page.
          </p>
          {requiredRole && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">
                <strong>Required role:</strong> {requiredRole}
              </p>
              {userRole && (
                <p className="text-sm text-red-600 mt-1">
                  <strong>Your role:</strong> {userRole}
                </p>
              )}
            </div>
          )}
          <div className="mt-8">
            <a
              href="/"
              onClick={() => addBreadcrumb('User clicked return to home', 'user-action', {
                component: 'AccessDenied',
                action: 'click_return_home',
                requiredRole,
                userRole
              })}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Return to Home
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProtectedRoute;