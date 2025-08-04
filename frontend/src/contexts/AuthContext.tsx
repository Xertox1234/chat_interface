import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { captureError, setUserContext, addBreadcrumb } from '../config/sentry';
import { usePerformanceMonitoring } from '../hooks/usePerformanceMonitoring';
import api, { ApiError } from '../utils/api';

interface User {
  id: number;
  uuid: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role: 'student' | 'instructor' | 'admin';
  avatarUrl?: string;
  emailVerified: boolean;
  lastLogin?: string;
}

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface AuthContextType {
  user: User | null;
  tokens: AuthTokens | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isInstructor: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, firstName?: string, lastName?: string) => Promise<void>;
  logout: () => void;
  refreshAuth: () => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { measureApiCall } = usePerformanceMonitoring();

  const isAuthenticated = !!user && !!tokens;
  const isAdmin = user?.role === 'admin';
  const isInstructor = user?.role === 'instructor' || user?.role === 'admin';

  // Load stored auth data on mount
  useEffect(() => {
    const storedTokens = localStorage.getItem('authTokens');
    const storedUser = localStorage.getItem('authUser');

    if (storedTokens && storedUser) {
      try {
        const parsedTokens = JSON.parse(storedTokens);
        const parsedUser = JSON.parse(storedUser);
        
        setTokens(parsedTokens);
        setUser(parsedUser);
        
        // Verify token is still valid
        verifyToken(parsedTokens.accessToken);
      } catch (error) {
        captureError(error as Error, {
          context: 'auth_initialization',
          storedTokens: !!storedTokens,
          storedUser: !!storedUser
        });
        clearAuthData();
      }
    }
    
    setIsLoading(false);
  }, []);

  const saveAuthData = (user: User, tokens: AuthTokens) => {
    localStorage.setItem('authUser', JSON.stringify(user));
    localStorage.setItem('authTokens', JSON.stringify(tokens));
    setUser(user);
    setTokens(tokens);
  };

  const clearAuthData = () => {
    localStorage.removeItem('authUser');
    localStorage.removeItem('authTokens');
    setUser(null);
    setTokens(null);
  };

  const verifyToken = async (token: string) => {
    try {
      const result = await api.auth.me();
      if (result.success) {
        setUser(result.data.user);
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        // Token invalid, try to refresh
        if (tokens?.refreshToken) {
          await refreshAuth();
        } else {
          clearAuthData();
        }
      } else {
        captureError(error as Error, {
          context: 'token_verification',
          token: token ? 'present' : 'missing',
          hasRefreshToken: !!tokens?.refreshToken
        });
        clearAuthData();
      }
    }
  };

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    
    try {
      const result = await measureApiCall('auth/login', async () => {
        return await api.auth.login(email, password);
      }, { email });

      if (result.success) {
        const user = result.data.user;
        saveAuthData(user, result.data.tokens);
        
        // Set user context in Sentry
        setUserContext({
          id: user.uuid,
          email: user.email,
          username: user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.email
        });
        
        // Add login breadcrumb
        addBreadcrumb('User logged in successfully', 'auth', {
          userId: user.uuid,
          role: user.role,
          emailVerified: user.emailVerified
        });
      } else {
        throw new Error(result.error || 'Login failed');
      }
    } catch (error) {
      captureError(error as Error, {
        context: 'user_login',
        email: email
      });
      
      addBreadcrumb('Login attempt failed', 'auth', {
        email: email,
        error: (error as Error).message
      });
      
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email: string, password: string, firstName?: string, lastName?: string) => {
    setIsLoading(true);
    
    try {
      const result = await api.auth.register(email, password, firstName, lastName);

      if (result.success) {
        addBreadcrumb('User registered successfully', 'auth', {
          email: email,
          hasFirstName: !!firstName,
          hasLastName: !!lastName
        });
        
        // Auto-login after registration
        await login(email, password);
      } else {
        throw new Error(result.error || 'Registration failed');
      }
    } catch (error) {
      captureError(error as Error, {
        context: 'user_registration',
        email: email,
        hasFirstName: !!firstName,
        hasLastName: !!lastName,
        requestUrl: 'http://localhost:9000/api/auth/register'
      });
      
      addBreadcrumb('Registration attempt failed', 'auth', {
        email: email,
        error: (error as Error).message
      });
      
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      if (tokens?.refreshToken) {
        await fetch(`${API_BASE_URL}/api/auth/logout`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ refreshToken: tokens.refreshToken })
        });
      }
    } catch (error) {
      captureError(error as Error, {
        context: 'user_logout',
        hasRefreshToken: !!tokens?.refreshToken,
        requestUrl: 'http://localhost:9000/api/auth/logout'
      });
    } finally {
      addBreadcrumb('User logged out', 'auth', {
        userId: user?.uuid,
        role: user?.role
      });
      
      // Clear user context from Sentry
      setUserContext({ id: '', email: '', username: '' });
      
      clearAuthData();
    }
  };

  const refreshAuth = async () => {
    if (!tokens?.refreshToken) {
      clearAuthData();
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ refreshToken: tokens.refreshToken })
      });

      const result = await response.json();

      if (result.success) {
        const newTokens = result.data.tokens;
        setTokens(newTokens);
        localStorage.setItem('authTokens', JSON.stringify(newTokens));
        
        // Get updated user info
        await verifyToken(newTokens.accessToken);
      } else {
        clearAuthData();
      }
    } catch (error) {
      captureError(error as Error, {
        context: 'token_refresh',
        hasRefreshToken: !!tokens?.refreshToken,
        requestUrl: 'http://localhost:9000/api/auth/refresh'
      });
      
      addBreadcrumb('Token refresh failed', 'auth', {
        userId: user?.uuid,
        error: (error as Error).message
      });
      
      clearAuthData();
    }
  };

  const updateProfile = async (updates: Partial<User>) => {
    if (!tokens?.accessToken) {
      throw new Error('Not authenticated');
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tokens.accessToken}`
        },
        body: JSON.stringify({
          firstName: updates.firstName,
          lastName: updates.lastName,
          avatarUrl: updates.avatarUrl
        })
      });

      const result = await response.json();

      if (result.success) {
        const updatedUser = result.data.user;
        setUser(updatedUser);
        localStorage.setItem('authUser', JSON.stringify(updatedUser));
        
        // Update user context in Sentry
        setUserContext({
          id: updatedUser.uuid,
          email: updatedUser.email,
          username: updatedUser.firstName && updatedUser.lastName ? `${updatedUser.firstName} ${updatedUser.lastName}` : updatedUser.email
        });
        
        addBreadcrumb('Profile updated successfully', 'user-action', {
          userId: updatedUser.uuid,
          updatedFields: Object.keys(updates)
        });
      } else {
        throw new Error(result.error || 'Profile update failed');
      }
    } catch (error) {
      captureError(error as Error, {
        context: 'profile_update',
        userId: user?.uuid,
        updatedFields: Object.keys(updates),
        requestUrl: 'http://localhost:9000/api/auth/profile'
      });
      
      addBreadcrumb('Profile update failed', 'user-action', {
        userId: user?.uuid,
        error: (error as Error).message,
        updatedFields: Object.keys(updates)
      });
      
      throw error;
    }
  };

  const value: AuthContextType = {
    user,
    tokens,
    isLoading,
    isAuthenticated,
    isAdmin,
    isInstructor,
    login,
    register,
    logout,
    refreshAuth,
    updateProfile
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;