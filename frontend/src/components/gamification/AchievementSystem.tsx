import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'learning' | 'streak' | 'skill' | 'social' | 'special';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  points: number;
  requirements: {
    type: string;
    value: number;
    description: string;
  };
  isUnlocked: boolean;
  unlockedAt?: string;
  progress?: number; // 0-100 for tracking progress
}

interface AchievementSystemProps {
  onAchievementUnlocked?: (achievement: Achievement) => void;
}

export const AchievementSystem: React.FC<AchievementSystemProps> = ({}) => {
  const { } = useAuth();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [filter, setFilter] = useState<'all' | Achievement['category']>('all');
  const [sortBy, setSortBy] = useState<'rarity' | 'points' | 'progress'>('rarity');

  useEffect(() => {
    loadAchievements();
  }, []);

  const loadAchievements = async () => {
    // In a real implementation, this would come from the API
    // For now, we'll use predefined achievements
    const predefinedAchievements: Achievement[] = [
      {
        id: 'first_lesson',
        title: 'First Steps',
        description: 'Complete your first lesson',
        icon: '🎯',
        category: 'learning',
        rarity: 'common',
        points: 100,
        requirements: {
          type: 'lessons_completed',
          value: 1,
          description: 'Complete 1 lesson'
        },
        isUnlocked: true,
        unlockedAt: new Date(Date.now() - 432000000).toISOString(),
        progress: 100
      },
      {
        id: 'streak_3',
        title: 'Getting Warmed Up',
        description: 'Maintain a 3-day learning streak',
        icon: '🔥',
        category: 'streak',
        rarity: 'common',
        points: 150,
        requirements: {
          type: 'streak_days',
          value: 3,
          description: 'Learn for 3 consecutive days'
        },
        isUnlocked: true,
        unlockedAt: new Date(Date.now() - 259200000).toISOString(),
        progress: 100
      },
      {
        id: 'streak_7',
        title: 'One Week Strong',
        description: 'Maintain a 7-day learning streak',
        icon: '🔥',
        category: 'streak',
        rarity: 'rare',
        points: 350,
        requirements: {
          type: 'streak_days',
          value: 7,
          description: 'Learn for 7 consecutive days'
        },
        isUnlocked: false,
        progress: 71 // 5/7 days
      },
      {
        id: 'code_warrior',
        title: 'Code Warrior',
        description: 'Complete 25 coding exercises',
        icon: '⚔️',
        category: 'skill',
        rarity: 'rare',
        points: 500,
        requirements: {
          type: 'exercises_completed',
          value: 25,
          description: 'Complete 25 coding exercises'
        },
        isUnlocked: false,
        progress: 32 // 8/25 exercises
      },
      {
        id: 'javascript_master',
        title: 'JavaScript Master',
        description: 'Complete the JavaScript Fundamentals course',
        icon: '🟨',
        category: 'skill',
        rarity: 'epic',
        points: 1000,
        requirements: {
          type: 'course_completed',
          value: 1,
          description: 'Complete JavaScript Fundamentals'
        },
        isUnlocked: false,
        progress: 75
      },
      {
        id: 'perfectionist',
        title: 'Perfectionist',
        description: 'Get 100% on 10 quizzes',
        icon: '💯',
        category: 'skill',
        rarity: 'epic',
        points: 750,
        requirements: {
          type: 'perfect_quizzes',
          value: 10,
          description: 'Score 100% on 10 quizzes'
        },
        isUnlocked: false,
        progress: 20 // 2/10 quizzes
      },
      {
        id: 'speed_demon',
        title: 'Speed Demon',
        description: 'Complete a lesson in under 5 minutes',
        icon: '⚡',
        category: 'special',
        rarity: 'rare',
        points: 300,
        requirements: {
          type: 'fast_completion',
          value: 5,
          description: 'Complete any lesson in under 5 minutes'
        },
        isUnlocked: false,
        progress: 0
      },
      {
        id: 'night_owl',
        title: 'Night Owl',
        description: 'Complete 5 lessons after 10 PM',
        icon: '🦉',
        category: 'special',
        rarity: 'rare',
        points: 400,
        requirements: {
          type: 'late_night_lessons',
          value: 5,
          description: 'Complete 5 lessons after 10 PM'
        },
        isUnlocked: false,
        progress: 60 // 3/5 lessons
      },
      {
        id: 'legend',
        title: 'Living Legend',
        description: 'Reach 10,000 total points',
        icon: '👑',
        category: 'special',
        rarity: 'legendary',
        points: 2000,
        requirements: {
          type: 'total_points',
          value: 10000,
          description: 'Earn 10,000 total points'
        },
        isUnlocked: false,
        progress: 12.5 // 1250/10000 points
      }
    ];

    setAchievements(predefinedAchievements);
  };

  const getRarityColor = (rarity: Achievement['rarity']) => {
    switch (rarity) {
      case 'common': return 'border-gray-300 bg-gray-50';
      case 'rare': return 'border-blue-300 bg-blue-50';
      case 'epic': return 'border-purple-300 bg-purple-50';
      case 'legendary': return 'border-yellow-300 bg-yellow-50';
      default: return 'border-gray-300 bg-gray-50';
    }
  };

  const getRarityTextColor = (rarity: Achievement['rarity']) => {
    switch (rarity) {
      case 'common': return 'text-gray-700';
      case 'rare': return 'text-blue-700';
      case 'epic': return 'text-purple-700';
      case 'legendary': return 'text-yellow-700';
      default: return 'text-gray-700';
    }
  };

  const getCategoryIcon = (category: Achievement['category']) => {
    switch (category) {
      case 'learning': return '📚';
      case 'streak': return '🔥';
      case 'skill': return '🎯';
      case 'social': return '👥';
      case 'special': return '⭐';
      default: return '🏆';
    }
  };

  const filteredAchievements = achievements.filter(achievement => 
    filter === 'all' || achievement.category === filter
  );

  const sortedAchievements = [...filteredAchievements].sort((a, b) => {
    if (sortBy === 'rarity') {
      const rarityOrder = { legendary: 4, epic: 3, rare: 2, common: 1 };
      return rarityOrder[b.rarity] - rarityOrder[a.rarity];
    }
    if (sortBy === 'points') {
      return b.points - a.points;
    }
    if (sortBy === 'progress') {
      return (b.progress || 0) - (a.progress || 0);
    }
    return 0;
  });

  const unlockedCount = achievements.filter(a => a.isUnlocked).length;
  const totalPoints = achievements.filter(a => a.isUnlocked).reduce((sum, a) => sum + a.points, 0);

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">Achievements</h2>
          <div className="flex items-center space-x-6 text-sm">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">{unlockedCount}</div>
              <div className="text-gray-500">Unlocked</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">{achievements.length}</div>
              <div className="text-gray-500">Total</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">{totalPoints}</div>
              <div className="text-gray-500">Points Earned</div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between text-sm mb-1">
            <span className="text-gray-600">Collection Progress</span>
            <span className="font-medium">{Math.round((unlockedCount / achievements.length) * 100)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(unlockedCount / achievements.length) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center justify-between">
          <div className="flex space-x-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                filter === 'all' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              All
            </button>
            {(['learning', 'streak', 'skill', 'social', 'special'] as const).map(category => (
              <button
                key={category}
                onClick={() => setFilter(category)}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                  filter === category ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {getCategoryIcon(category)} {category.charAt(0).toUpperCase() + category.slice(1)}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-1 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="rarity">Sort by Rarity</option>
            <option value="points">Sort by Points</option>
            <option value="progress">Sort by Progress</option>
          </select>
        </div>
      </div>

      {/* Achievements Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {sortedAchievements.map((achievement) => (
          <div
            key={achievement.id}
            className={`border-2 rounded-lg p-6 transition-all duration-200 hover:shadow-lg ${
              achievement.isUnlocked 
                ? getRarityColor(achievement.rarity)
                : 'border-gray-200 bg-gray-50 opacity-75'
            }`}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="text-4xl">{achievement.icon}</div>
              <div className="flex flex-col items-end">
                <span className={`text-xs font-medium uppercase tracking-wide ${getRarityTextColor(achievement.rarity)}`}>
                  {achievement.rarity}
                </span>
                <span className="text-sm font-bold text-green-600">+{achievement.points}</span>
              </div>
            </div>

            <h3 className={`font-bold text-lg mb-2 ${
              achievement.isUnlocked ? 'text-gray-900' : 'text-gray-500'
            }`}>
              {achievement.title}
            </h3>
            
            <p className={`text-sm mb-4 ${
              achievement.isUnlocked ? 'text-gray-600' : 'text-gray-400'
            }`}>
              {achievement.description}
            </p>

            <div className="space-y-2">
              <div className={`text-xs ${
                achievement.isUnlocked ? 'text-gray-500' : 'text-gray-400'
              }`}>
                {achievement.requirements.description}
              </div>

              {!achievement.isUnlocked && achievement.progress !== undefined && (
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-gray-500">Progress</span>
                    <span className="font-medium">{achievement.progress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-1.5">
                    <div 
                      className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                      style={{ width: `${achievement.progress}%` }}
                    ></div>
                  </div>
                </div>
              )}

              {achievement.isUnlocked && achievement.unlockedAt && (
                <div className="text-xs text-green-600 font-medium">
                  Unlocked {new Date(achievement.unlockedAt).toLocaleDateString()}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};