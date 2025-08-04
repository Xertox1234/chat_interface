import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';

interface UserProgress {
  totalCourses: number;
  enrolledCourses: number;
  completedCourses: number;
  totalLessons: number;
  completedLessons: number;
  totalTimeSpent: number; // in minutes
  currentStreak: number; // days
  totalPoints: number;
  level: number;
  nextLevelPoints: number;
}

interface CourseProgress {
  id: number;
  title: string;
  slug: string;
  coverImageUrl?: string;
  difficultyLevel: number;
  estimatedHours: number;
  progress: number; // 0-100
  lastAccessedAt: string;
  totalLessons: number;
  completedLessons: number;
  nextLessonTitle?: string;
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlockedAt: string;
  points: number;
}

interface RecentActivity {
  id: string;
  type: 'lesson_completed' | 'course_started' | 'achievement_unlocked' | 'streak_extended';
  title: string;
  description: string;
  timestamp: string;
  points?: number;
}

export const Dashboard: React.FC = () => {
  const { user, tokens } = useAuth();
  const [userProgress, setUserProgress] = useState<UserProgress | null>(null);
  const [courseProgress, setCourseProgress] = useState<CourseProgress[]>([]);
  const [recentAchievements, setRecentAchievements] = useState<Achievement[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      // In a real implementation, you'd have dedicated dashboard endpoints
      // For now, we'll use existing endpoints and mock some data
      const [coursesResponse] = await Promise.all([
        fetch('http://localhost:9000/api/courses', {
          headers: {
            'Authorization': `Bearer ${tokens?.accessToken}`
          }
        })
      ]);

      if (coursesResponse.ok) {
        const coursesData = await coursesResponse.json();
        const courses = coursesData.data?.courses || [];
        
        // Mock user progress data
        const mockProgress: UserProgress = {
          totalCourses: courses.length,
          enrolledCourses: 3,
          completedCourses: 1,
          totalLessons: 24,
          completedLessons: 8,
          totalTimeSpent: 450, // 7.5 hours
          currentStreak: 5,
          totalPoints: 1250,
          level: 3,
          nextLevelPoints: 500
        };

        // Mock course progress
        const mockCourseProgress: CourseProgress[] = courses.slice(0, 3).map((course: any, index: number) => ({
          id: course.id,
          title: course.title,
          slug: course.slug,
          coverImageUrl: course.coverImageUrl,
          difficultyLevel: course.difficultyLevel || 1,
          estimatedHours: course.estimatedHours || 5,
          progress: [75, 30, 5][index] || 0,
          lastAccessedAt: new Date(Date.now() - (index + 1) * 86400000).toISOString(),
          totalLessons: [8, 12, 6][index] || 8,
          completedLessons: [6, 3, 0][index] || 0,
          nextLessonTitle: ['Functions and Scope', 'Array Methods', 'Getting Started'][index]
        }));

        // Mock achievements
        const mockAchievements: Achievement[] = [
          {
            id: 'first_lesson',
            title: 'First Steps',
            description: 'Completed your first lesson',
            icon: '🎯',
            unlockedAt: new Date(Date.now() - 432000000).toISOString(),
            points: 100
          },
          {
            id: 'streak_5',
            title: 'On Fire!',
            description: '5-day learning streak',
            icon: '🔥',
            unlockedAt: new Date(Date.now() - 86400000).toISOString(),
            points: 250
          },
          {
            id: 'code_master',
            title: 'Code Master',
            description: 'Completed 50 coding exercises',
            icon: '💻',
            unlockedAt: new Date(Date.now() - 172800000).toISOString(),
            points: 500
          }
        ];

        // Mock recent activity
        const mockActivity: RecentActivity[] = [
          {
            id: '1',
            type: 'lesson_completed',
            title: 'Variables and Data Types',
            description: 'Completed lesson in JavaScript Fundamentals',
            timestamp: new Date(Date.now() - 3600000).toISOString(),
            points: 50
          },
          {
            id: '2',
            type: 'achievement_unlocked',
            title: 'On Fire!',
            description: 'Unlocked achievement for 5-day streak',
            timestamp: new Date(Date.now() - 86400000).toISOString(),
            points: 250
          },
          {
            id: '3',
            type: 'lesson_completed',
            title: 'Control Flow',
            description: 'Completed lesson in JavaScript Fundamentals',
            timestamp: new Date(Date.now() - 7200000).toISOString(),
            points: 50
          }
        ];

        setUserProgress(mockProgress);
        setCourseProgress(mockCourseProgress);
        setRecentAchievements(mockAchievements);
        setRecentActivity(mockActivity);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getDifficultyColor = (level: number) => {
    const colors = {
      1: 'bg-green-100 text-green-800',
      2: 'bg-blue-100 text-blue-800',
      3: 'bg-yellow-100 text-yellow-800',
      4: 'bg-orange-100 text-orange-800',
      5: 'bg-red-100 text-red-800'
    };
    return colors[level as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const getDifficultyLabel = (level: number) => {
    const labels = { 1: 'Beginner', 2: 'Elementary', 3: 'Intermediate', 4: 'Advanced', 5: 'Expert' };
    return labels[level as keyof typeof labels] || 'Unknown';
  };

  const getActivityIcon = (type: RecentActivity['type']) => {
    switch (type) {
      case 'lesson_completed': return '✅';
      case 'course_started': return '🚀';
      case 'achievement_unlocked': return '🏆';
      case 'streak_extended': return '🔥';
      default: return '📝';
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

  const formatTimeSpent = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours === 0) return `${mins}m`;
    if (mins === 0) return `${hours}h`;
    return `${hours}h ${mins}m`;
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
                <h1 className="text-3xl font-bold text-gray-900">
                  Welcome back, {user?.firstName || user?.email?.split('@')[0]}!
                </h1>
                <p className="mt-1 text-sm text-gray-600">
                  Continue your learning journey
                </p>
              </div>
              <div className="flex items-center space-x-4">
                {userProgress && (
                  <>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">{userProgress.currentStreak}</div>
                      <div className="text-xs text-gray-500">day streak</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-purple-600">{userProgress.totalPoints}</div>
                      <div className="text-xs text-gray-500">total points</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">Level {userProgress.level}</div>
                      <div className="text-xs text-gray-500">{userProgress.nextLevelPoints} to next</div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Progress Overview */}
        {userProgress && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white overflow-hidden shadow rounded-lg">
              <div className="p-5">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="text-3xl">📚</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Enrolled Courses
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {userProgress.enrolledCourses} / {userProgress.totalCourses}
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
                        Lessons Completed
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {userProgress.completedLessons} / {userProgress.totalLessons}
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
                    <div className="text-3xl">⏱️</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Time Spent
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {formatTimeSpent(userProgress.totalTimeSpent)}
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
                    <div className="text-3xl">🔥</div>
                  </div>
                  <div className="ml-5 w-0 flex-1">
                    <dl>
                      <dt className="text-sm font-medium text-gray-500 truncate">
                        Current Streak
                      </dt>
                      <dd className="text-lg font-medium text-gray-900">
                        {userProgress.currentStreak} days
                      </dd>
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Course Progress */}
          <div className="lg:col-span-2">
            <div className="bg-white shadow rounded-lg">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-medium text-gray-900">Your Courses</h3>
              </div>
              <div className="p-6">
                <div className="space-y-6">
                  {courseProgress.map((course) => (
                    <div key={course.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <h4 className="text-lg font-medium text-gray-900">{course.title}</h4>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getDifficultyColor(course.difficultyLevel)}`}>
                              {getDifficultyLabel(course.difficultyLevel)}
                            </span>
                          </div>
                          
                          <div className="flex items-center space-x-4 text-sm text-gray-500 mb-3">
                            <span>{course.completedLessons} / {course.totalLessons} lessons</span>
                            <span>•</span>
                            <span>{course.estimatedHours}h estimated</span>
                            <span>•</span>
                            <span>Last accessed {formatTimeAgo(course.lastAccessedAt)}</span>
                          </div>

                          <div className="mb-3">
                            <div className="flex items-center justify-between text-sm mb-1">
                              <span className="text-gray-600">Progress</span>
                              <span className="font-medium">{course.progress}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div 
                                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${course.progress}%` }}
                              ></div>
                            </div>
                          </div>

                          {course.nextLessonTitle && (
                            <div className="text-sm text-blue-600">
                              Next: {course.nextLessonTitle}
                            </div>
                          )}
                        </div>

                        <div className="ml-4 flex-shrink-0">
                          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                            Continue
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Recent Achievements */}
            <div className="bg-white shadow rounded-lg">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-medium text-gray-900">Recent Achievements</h3>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {recentAchievements.map((achievement) => (
                    <div key={achievement.id} className="flex items-center space-x-3">
                      <div className="text-2xl">{achievement.icon}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">{achievement.title}</p>
                        <p className="text-xs text-gray-500">{achievement.description}</p>
                        <div className="flex items-center mt-1">
                          <span className="text-xs text-blue-600 font-medium">+{achievement.points} points</span>
                          <span className="text-xs text-gray-400 ml-2">
                            {formatTimeAgo(achievement.unlockedAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white shadow rounded-lg">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-medium text-gray-900">Recent Activity</h3>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {recentActivity.map((activity) => (
                    <div key={activity.id} className="flex items-start space-x-3">
                      <div className="text-lg">{getActivityIcon(activity.type)}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-900">{activity.title}</p>
                        <p className="text-xs text-gray-500">{activity.description}</p>
                        <div className="flex items-center mt-1">
                          {activity.points && (
                            <span className="text-xs text-green-600 font-medium">+{activity.points} points</span>
                          )}
                          <span className="text-xs text-gray-400 ml-2">
                            {formatTimeAgo(activity.timestamp)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};