import React, { useState } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { StepProvider } from './contexts/StepContext'
import SplitLayout from './components/layout/SplitLayout'
import { AdminDashboard } from './components/admin/AdminDashboard'
import MobileOptimizations from './components/common/MobileOptimizations'
import AnimatedTransitions from './components/common/AnimatedTransitions'
import { addBreadcrumb } from './config/sentry'
import './styles/responsive.css'
import './styles/animations.css'

// Login component
const LoginPage: React.FC = () => {
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            AI Learning Platform
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Sign in to access the admin dashboard
          </p>
        </div>
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div className="rounded-md shadow-sm -space-y-px">
            <div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="Email address"
              />
            </div>
            <div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="Password"
              />
            </div>
          </div>

          {error && (
            <div className="text-red-600 text-sm text-center">{error}</div>
          )}

          <div>
            <button
              type="submit"
              disabled={isLoading}
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
            >
              {isLoading ? 'Signing in...' : 'Sign in'}
            </button>
          </div>

          <div className="text-center">
            <div className="text-sm text-gray-600">
              Demo Admin Credentials:
            </div>
            <div className="text-xs text-gray-500 mt-1">
              Email: admin@test.com<br />
              Password: TestPass123!
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

// Main app content
const AppContent: React.FC = () => {
  const { isAuthenticated, isLoading, isAdmin } = useAuth();

  React.useEffect(() => {
    addBreadcrumb('AI Learning Interface loaded', 'navigation', {
      component: 'App',
      interface: 'split_screen_guided_learning'
    });
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  // Show admin dashboard for admin users
  if (isAdmin) {
    return <AdminDashboard />;
  }

  // Show learning interface for regular users
  return (
    <StepProvider>
      <MobileOptimizations />
      <AnimatedTransitions>
        <SplitLayout />
      </AnimatedTransitions>
    </StepProvider>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App