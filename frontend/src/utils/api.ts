/**
 * Centralized API utility with CSRF protection and authentication handling
 */

// API configuration - use relative path to leverage Vite proxy
const API_BASE_URL = '';

// CSRF token storage
let csrfToken: string | null = null;
let csrfTokenExpiry: number = 0;

// Token storage keys - match AuthContext
const AUTH_TOKENS_KEY = 'authTokens';

/**
 * Get stored authentication tokens
 */
const getStoredTokens = () => {
  const storedTokens = localStorage.getItem(AUTH_TOKENS_KEY);
  if (storedTokens) {
    try {
      const parsed = JSON.parse(storedTokens);
      return {
        accessToken: parsed.accessToken,
        refreshToken: parsed.refreshToken
      };
    } catch (e) {
      console.error('Failed to parse stored tokens:', e);
    }
  }
  return {
    accessToken: null,
    refreshToken: null
  };
};

/**
 * Fetch a new CSRF token from the server
 */
const fetchCSRFToken = async (): Promise<string> => {
  const response = await fetch(`${API_BASE_URL}/api/csrf-token`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Accept': 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error('Failed to fetch CSRF token');
  }

  const data = await response.json();
  csrfToken = data.csrfToken;
  csrfTokenExpiry = Date.now() + (data.expiresIn || 3600000); // Default 1 hour
  
  return csrfToken;
};

/**
 * Get current CSRF token, fetching a new one if needed
 */
const getCSRFToken = async (): Promise<string | null> => {
  // Skip CSRF for GET requests
  if (!csrfToken || Date.now() >= csrfTokenExpiry) {
    try {
      return await fetchCSRFToken();
    } catch (error) {
      console.error('Failed to fetch CSRF token:', error);
      return null;
    }
  }
  
  return csrfToken;
};

/**
 * API request configuration
 */
interface ApiRequestOptions extends RequestInit {
  skipAuth?: boolean;
  skipCSRF?: boolean;
}

/**
 * Make an authenticated API request with CSRF protection
 */
export const apiRequest = async <T = any>(
  endpoint: string, 
  options: ApiRequestOptions = {}
): Promise<T> => {
  const { skipAuth = false, skipCSRF = false, ...fetchOptions } = options;
  
  // Build URL
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
  
  // Initialize headers
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...fetchOptions.headers
  };
  
  // Add authentication header if available
  if (!skipAuth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }
  }
  
  // Add CSRF token for state-changing requests
  if (!skipCSRF && fetchOptions.method && !['GET', 'HEAD', 'OPTIONS'].includes(fetchOptions.method)) {
    const csrf = await getCSRFToken();
    if (csrf) {
      headers['X-CSRF-Token'] = csrf;
    }
  }
  
  // Make the request
  const response = await fetch(url, {
    ...fetchOptions,
    headers,
    credentials: 'include' // Always include cookies
  });
  
  // Handle response
  const contentType = response.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');
  
  const data = isJson ? await response.json() : await response.text();
  
  if (!response.ok) {
    // Handle CSRF token expiry
    if (response.status === 403 && data.error === 'Invalid CSRF token') {
      // Clear CSRF token and retry once
      csrfToken = null;
      csrfTokenExpiry = 0;
      
      // Retry the request
      return apiRequest(endpoint, options);
    }
    
    throw new ApiError(data.message || data.error || 'API request failed', response.status, data);
  }
  
  return data;
};

/**
 * Custom API error class
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Authentication API methods
 */
export const authApi = {
  login: async (email: string, password: string) => {
    return apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true
    });
  },
  
  register: async (email: string, password: string, firstName?: string, lastName?: string) => {
    return apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, firstName, lastName }),
      skipAuth: true
    });
  },
  
  logout: async () => {
    return apiRequest('/api/auth/logout', {
      method: 'POST'
    });
  },
  
  refreshToken: async (refreshToken: string) => {
    return apiRequest('/api/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
      skipAuth: true
    });
  },
  
  me: async () => {
    return apiRequest('/api/auth/me', {
      method: 'GET'
    });
  }
};

/**
 * Course API methods
 */
export const courseApi = {
  getAll: async () => {
    return apiRequest('/api/courses', {
      method: 'GET'
    });
  },
  
  getById: async (id: number) => {
    return apiRequest(`/api/courses/${id}`, {
      method: 'GET'
    });
  },
  
  create: async (courseData: any) => {
    return apiRequest('/api/courses', {
      method: 'POST',
      body: JSON.stringify(courseData)
    });
  },
  
  update: async (id: number, courseData: any) => {
    return apiRequest(`/api/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(courseData)
    });
  },
  
  delete: async (id: number) => {
    return apiRequest(`/api/courses/${id}`, {
      method: 'DELETE'
    });
  }
};

/**
 * Lesson API methods
 */
export const lessonApi = {
  getByCourse: async (courseId: number) => {
    return apiRequest(`/api/lessons/course/${courseId}`, {
      method: 'GET'
    });
  },
  
  getById: async (id: number) => {
    return apiRequest(`/api/lessons/${id}`, {
      method: 'GET'
    });
  },
  
  getSteps: async (lessonId: number) => {
    return apiRequest(`/api/lessons/${lessonId}/steps`, {
      method: 'GET'
    });
  },
  
  submitCode: async (lessonId: number, stepId: number, code: string) => {
    return apiRequest(`/api/lessons/${lessonId}/steps/${stepId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ code })
    });
  },
  
  completeStep: async (lessonId: number, stepId: number) => {
    return apiRequest(`/api/lessons/${lessonId}/steps/${stepId}/complete`, {
      method: 'POST'
    });
  }
};

/**
 * AI Agent API methods
 */
export const agentApi = {
  generateInstructions: async (lessonId: number, stepId: number, context: any) => {
    return apiRequest('/api/agent/generate-instructions', {
      method: 'POST',
      body: JSON.stringify({ lessonId, stepId, context })
    });
  }
};

/**
 * TTS API methods
 */
export const ttsApi = {
  generateAudio: async (text: string) => {
    return apiRequest('/api/tts/generate', {
      method: 'POST',
      body: JSON.stringify({ text })
    });
  }
};

/**
 * Admin API methods
 */
export const adminApi = {
  getUsers: async () => {
    return apiRequest('/api/admin/users', {
      method: 'GET'
    });
  },
  
  updateUser: async (userId: number, updates: any) => {
    return apiRequest(`/api/admin/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    });
  },
  
  deleteUser: async (userId: number) => {
    return apiRequest(`/api/admin/users/${userId}`, {
      method: 'DELETE'
    });
  },
  
  getAnalytics: async () => {
    return apiRequest('/api/admin/analytics', {
      method: 'GET'
    });
  }
};

// Export default API object
export default {
  request: apiRequest,
  auth: authApi,
  courses: courseApi,
  lessons: lessonApi,
  agent: agentApi,
  tts: ttsApi,
  admin: adminApi
};