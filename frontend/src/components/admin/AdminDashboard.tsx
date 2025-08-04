import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../utils/api';
import AIContentReview from './AIContentReview';
import CourseGenerator from './CourseGenerator';
import UserManagement from './UserManagement';

interface DashboardStats {
  totalCourses: number;
  publishedCourses: number;
  totalLessons: number;
  totalStudents: number;
  totalInstructors: number;
  recentEnrollments: number;
}

interface RecentActivity {
  id: string;
  type: 'enrollment' | 'completion' | 'course_created' | 'lesson_completed';
  description: string;
  timestamp: string;
  user?: {
    name: string;
    email: string;
  };
}

export const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'courses' | 'lessons' | 'analytics' | 'ai-generator' | 'ai-review'>('overview');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);


  const fetchDashboardData = async () => {
    try {
      // Fetch real analytics data from admin endpoints
      try {
        const data = await apiRequest('/api/admin/analytics/dashboard', {
          method: 'GET'
        });
        const analytics = data.data;
        
        // Map analytics data to dashboard stats
        const realStats: DashboardStats = {
          totalCourses: analytics.overview.totalCourses,
          publishedCourses: analytics.overview.publishedCourses,
          totalLessons: analytics.overview.totalLessons,
          totalStudents: analytics.overview.totalStudents,
          totalInstructors: analytics.overview.totalInstructors,
          recentEnrollments: analytics.overview.recentEnrollments
        };

        setStats(realStats);

        // Get recent activity
        try {
          const activityData = await apiRequest('/api/admin/activity?limit=10', {
            method: 'GET'
          });
          const activities = activityData.data.activities.map((activity: any, index: number) => ({
            id: index.toString(),
            type: activity.type,
            description: activity.description,
            timestamp: activity.timestamp,
            user: activity.user
          }));
          setRecentActivity(activities);
        } catch (activityError) {
          console.warn('Failed to fetch recent activity:', activityError);
        }
      } catch (error) {
        // Fallback to mock data if admin endpoints aren't available
        const mockStats: DashboardStats = {
          totalCourses: 8,
          publishedCourses: 6,
          totalLessons: 42,
          totalStudents: 156,
          totalInstructors: 12,
          recentEnrollments: 23
        };

        setStats(mockStats);

        const mockActivity: RecentActivity[] = [
          {
            id: '1',
            type: 'enrollment',
            description: 'New enrollment in JavaScript Fundamentals',
            timestamp: new Date(Date.now() - 30000).toISOString(),
            user: { name: 'John Doe', email: 'john@example.com' }
          },
          {
            id: '2',
            type: 'lesson_completed',
            description: 'Variables and Data Types lesson completed',  
            timestamp: new Date(Date.now() - 120000).toISOString(),
            user: { name: 'Jane Smith', email: 'jane@example.com' }
          },
          {
            id: '3',
            type: 'course_created',
            description: 'New course "Advanced React Patterns" created',
            timestamp: new Date(Date.now() - 300000).toISOString(),
            user: { name: 'Mike Johnson', email: 'mike@example.com' }
          }
        ];

        setRecentActivity(mockActivity);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getActivityIcon = (type: RecentActivity['type']) => {
    switch (type) {
      case 'enrollment':
        return '👥';
      case 'completion':
        return '🎉';
      case 'course_created':
        return '📚';
      case 'lesson_completed':
        return '✅';
      default:
        return '📝';
    }
  };

  const formatTimeAgo = (timestamp: string) => {
    const now = new Date();
    const time = new Date(timestamp);
    const diffInMinutes = Math.floor((now.getTime() - time.getTime()) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    return `${Math.floor(diffInMinutes / 1440)}d ago`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Admin Dashboard</h1>
                <p className="mt-1 text-sm text-gray-600">
                  Welcome back, {user?.firstName || user?.email}
                </p>
              </div>
              <div className="flex space-x-3">
                <button 
                  onClick={() => setActiveTab('ai-generator')}
                  className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors flex items-center"
                >
                  🤖 AI Generate
                </button>
                <button 
                  onClick={() => setActiveTab('courses')}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Create Course
                </button>
                <button 
                  onClick={() => setActiveTab('lessons')}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
                >
                  Add Lesson
                </button>
                <button 
                  onClick={() => {
                    if (confirm('Are you sure you want to logout?')) {
                      localStorage.clear();
                      window.location.reload();
                    }
                  }}
                  className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-8">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'overview'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              📊 Overview
            </button>
            <button
              onClick={() => setActiveTab('users')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'users'
                  ? 'border-green-500 text-green-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              👥 Users
            </button>
            <button
              onClick={() => setActiveTab('courses')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'courses'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              📚 Courses
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'analytics'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              📈 Analytics
            </button>
            <button
              onClick={() => setActiveTab('ai-generator')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'ai-generator'
                  ? 'border-purple-500 text-purple-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              🤖 AI Generator
            </button>
            <button
              onClick={() => setActiveTab('ai-review')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'ai-review'
                  ? 'border-orange-500 text-orange-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              🔍 Content Review
            </button>
          </nav>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tab Content */}
        {activeTab === 'overview' && (
          <>
            {/* Stats Cards */}
            {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-3xl">📚</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Total Courses
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.totalCourses}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-3xl">✅</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Published Courses
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.publishedCourses}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-3xl">📝</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Total Lessons
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.totalLessons}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-3xl">👥</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Total Students
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.totalStudents}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-3xl">👨‍🏫</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Instructors
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.totalInstructors}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-3xl">📊</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Recent Enrollments
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {stats.recentEnrollments}
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Recent Activity */}
          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Recent Activity</h3>
            </div>
            <div className="px-6 py-4">
              <div className="space-y-4">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-start space-x-3">
                    <div className="text-2xl">{getActivityIcon(activity.type)}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-900">{activity.description}</p>
                      {activity.user && (
                        <p className="text-xs text-gray-500 mt-1">
                          by {activity.user.name} ({activity.user.email})
                        </p>
                      )}
                      <p className="text-xs text-gray-400 mt-1">
                        {formatTimeAgo(activity.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">Quick Actions</h3>
            </div>
            <div className="px-6 py-4">
              <div className="grid grid-cols-1 gap-4">
                <button 
                  onClick={() => setActiveTab('courses')}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="flex items-center">
                    <div className="text-2xl mr-3">➕</div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Create New Course</h4>
                      <p className="text-xs text-gray-500">Start building a new course</p>
                    </div>
                  </div>
                </button>

                <button 
                  onClick={() => setActiveTab('lessons')}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="flex items-center">
                    <div className="text-2xl mr-3">✏️</div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Add Lesson</h4>
                      <p className="text-xs text-gray-500">Create interactive lessons</p>
                    </div>
                  </div>
                </button>

                <button 
                  onClick={() => setActiveTab('users')}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="flex items-center">
                    <div className="text-2xl mr-3">👥</div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Manage Users</h4>
                      <p className="text-xs text-gray-500">View and manage user accounts</p>
                    </div>
                  </div>
                </button>

                <button 
                  onClick={() => setActiveTab('analytics')}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="flex items-center">
                    <div className="text-2xl mr-3">📊</div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">View Analytics</h4>
                      <p className="text-xs text-gray-500">Check course performance</p>
                    </div>
                  </div>
                </button>

                <button 
                  onClick={() => setActiveTab('ai-generator')}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="flex items-center">
                    <div className="text-2xl mr-3">🤖</div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">AI Course Generator</h4>
                      <p className="text-xs text-gray-500">Generate complete courses with AI</p>
                    </div>
                  </div>
                </button>

                <button 
                  onClick={() => setActiveTab('ai-review')}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="flex items-center">
                    <div className="text-2xl mr-3">🔍</div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Review AI Content</h4>
                      <p className="text-xs text-gray-500">Review and approve AI-generated content</p>
                    </div>
                  </div>
                </button>

                <button className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-left">
                  <div className="flex items-center">
                    <div className="text-2xl mr-3">🔀</div>
                    <div>
                      <h4 className="text-sm font-medium text-gray-900">Course Builder</h4>
                      <p className="text-xs text-gray-500">Visual course flow editor</p>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
          </>
        )}

        {/* User Management Tab */}
        {activeTab === 'users' && (
          <UserManagement />
        )}

        {/* Course Management Tab */}
        {activeTab === 'courses' && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Course Management</h2>
            <p className="text-gray-600 mb-4">Manual course creation interface coming soon...</p>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="text-lg font-medium text-blue-900 mb-2">Quick Start Options</h3>
              <div className="space-y-2">
                <button
                  onClick={() => setActiveTab('ai-generator')}
                  className="block w-full text-left px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                >
                  🤖 Use AI Course Generator
                </button>
                <p className="text-sm text-blue-700">
                  For now, use the AI Course Generator to create comprehensive courses automatically.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Lesson Management Tab */}
        {activeTab === 'lessons' && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Lesson Management</h2>
            <p className="text-gray-600 mb-4">Manual lesson creation interface coming soon...</p>
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h3 className="text-lg font-medium text-green-900 mb-2">Current Workflow</h3>
              <ol className="list-decimal list-inside space-y-2 text-sm text-green-700">
                <li>Create a course using the AI Course Generator</li>
                <li>Review and approve generated content in the Content Review tab</li>
                <li>Manual lesson editing tools will be available in a future update</li>
              </ol>
            </div>
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === 'analytics' && (
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Advanced Analytics</h2>
            <p className="text-gray-600 mb-4">Detailed analytics dashboard coming soon...</p>
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
              <h3 className="text-lg font-medium text-indigo-900 mb-2">Available Now</h3>
              <p className="text-sm text-indigo-700 mb-3">
                Basic statistics are shown in the Overview tab. Advanced analytics including:
              </p>
              <ul className="list-disc list-inside space-y-1 text-sm text-indigo-700">
                <li>User engagement trends</li>
                <li>Course completion rates</li>
                <li>Learning path analytics</li>
                <li>Performance insights</li>
              </ul>
              <p className="text-sm text-indigo-700 mt-3">
                Will be available in the next release.
              </p>
            </div>
          </div>
        )}

        {/* AI Course Generator Tab */}
        {activeTab === 'ai-generator' && (
          <CourseGenerator />
        )}

        {/* AI Content Review Tab */}
        {activeTab === 'ai-review' && (
          <AIContentReview />
        )}
      </div>
    </div>
  );
};