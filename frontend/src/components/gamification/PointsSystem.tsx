import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';

export interface PointsTransaction {
  id: string;
  type: 'earned' | 'spent' | 'bonus';
  amount: number;
  reason: string;
  category: 'lesson' | 'quiz' | 'project' | 'streak' | 'achievement' | 'bonus';
  timestamp: string;
  details?: any;
}

export interface UserLevel {
  level: number;
  title: string;
  currentPoints: number;
  pointsForNext: number;
  totalPointsRequired: number;
  perks: string[];
}

interface PointsSystemProps {
  onLevelUp?: (newLevel: UserLevel) => void;
  onPointsEarned?: (transaction: PointsTransaction) => void;
}

export const PointsSystem: React.FC<PointsSystemProps> = ({}) => {
  const { } = useAuth();
  const [userLevel, setUserLevel] = useState<UserLevel | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<PointsTransaction[]>([]);
  const [, setTotalPoints] = useState(0);
  const [showAnimation] = useState(false);

  useEffect(() => {
    loadUserProgress();
  }, []);

  const loadUserProgress = async () => {
    // In a real implementation, this would come from the API
    // For now, we'll simulate user progress
    const mockLevel: UserLevel = {
      level: 3,
      title: 'Code Explorer',
      currentPoints: 1250,
      pointsForNext: 500,
      totalPointsRequired: 1750,
      perks: [
        'Unlock advanced lessons',
        'Custom avatar options',
        'Priority support'
      ]
    };

    const mockTransactions: PointsTransaction[] = [
      {
        id: '1',
        type: 'earned',
        amount: 50,
        reason: 'Completed Variables and Data Types lesson',
        category: 'lesson',
        timestamp: new Date(Date.now() - 3600000).toISOString()
      },
      {
        id: '2',
        type: 'earned',
        amount: 100,
        reason: 'Perfect score on JavaScript Basics quiz',
        category: 'quiz',
        timestamp: new Date(Date.now() - 7200000).toISOString()
      },
      {
        id: '3',
        type: 'earned',
        amount: 250,
        reason: 'Unlocked "On Fire!" achievement',
        category: 'achievement',
        timestamp: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: '4',
        type: 'earned',
        amount: 75,
        reason: '5-day learning streak bonus',
        category: 'streak',
        timestamp: new Date(Date.now() - 86400000).toISOString()
      },
      {
        id: '5',
        type: 'bonus',
        amount: 200,
        reason: 'Weekend coding challenge',
        category: 'bonus',
        timestamp: new Date(Date.now() - 172800000).toISOString()
      }
    ];

    setUserLevel(mockLevel);
    setRecentTransactions(mockTransactions);
    setTotalPoints(mockLevel.currentPoints);
  };

  const getLevelTitles = (): { [key: number]: string } => ({
    1: 'Code Newbie',
    2: 'Script Kiddie', 
    3: 'Code Explorer',
    4: 'Bug Hunter',
    5: 'Logic Master',
    6: 'Algorithm Ace',
    7: 'Code Ninja',
    8: 'Dev Wizard',
    9: 'Code Sage',
    10: 'Programming Legend'
  });

  const getPointsForLevel = (level: number): number => {
    // Exponential growth: level^2 * 250
    return Math.pow(level, 2) * 250;
  };

  const getLevelPerks = (level: number): string[] => {
    const perkMap: { [key: number]: string[] } = {
      1: ['Welcome bonus'],
      2: ['Profile customization'],
      3: ['Unlock advanced lessons', 'Custom avatar options'],
      4: ['Priority support', 'Exclusive challenges'],
      5: ['Code review features', 'Advanced analytics'],
      6: ['Mentor badge', 'Community features'],
      7: ['Advanced project templates'],
      8: ['Beta feature access'],
      9: ['Code export tools', 'API access'],
      10: ['Hall of Fame', 'Lifetime benefits']
    };
    return perkMap[level] || [];
  };

  const getCategoryIcon = (category: PointsTransaction['category']) => {
    switch (category) {
      case 'lesson': return '📚';
      case 'quiz': return '❓';
      case 'project': return '🛠️';
      case 'streak': return '🔥';
      case 'achievement': return '🏆';
      case 'bonus': return '🎁';
      default: return '⭐';
    }
  };

  const getCategoryColor = (category: PointsTransaction['category']) => {
    switch (category) {
      case 'lesson': return 'text-blue-600';
      case 'quiz': return 'text-green-600';
      case 'project': return 'text-purple-600';
      case 'streak': return 'text-orange-600';
      case 'achievement': return 'text-yellow-600';
      case 'bonus': return 'text-pink-600';
      default: return 'text-gray-600';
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


  if (!userLevel) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const progressPercentage = (userLevel.currentPoints / userLevel.totalPointsRequired) * 100;

  return (
    <div className="space-y-6">
      {/* Level Overview */}
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg shadow-lg text-white p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-3xl font-bold">Level {userLevel.level}</h2>
            <p className="text-blue-100 text-lg">{userLevel.title}</p>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold">{userLevel.currentPoints}</div>
            <div className="text-blue-100 text-sm">Total Points</div>
          </div>
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between text-sm mb-2">
            <span>Progress to Level {userLevel.level + 1}</span>
            <span>{userLevel.pointsForNext} points needed</span>
          </div>
          <div className="w-full bg-blue-400 bg-opacity-30 rounded-full h-3">
            <div 
              className="bg-white h-3 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progressPercentage}%` }}
            ></div>
          </div>
        </div>

        {userLevel.perks.length > 0 && (
          <div>
            <h4 className="font-semibold mb-2">Level Perks:</h4>
            <div className="flex flex-wrap gap-2">
              {userLevel.perks.map((perk, index) => (
                <span 
                  key={index}
                  className="bg-white bg-opacity-20 px-3 py-1 rounded-full text-sm"
                >
                  {perk}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Points Animation */}
      {showAnimation && (
        <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50">
          <div className="animate-bounce text-6xl font-bold text-green-500">
            +50 Points!
          </div>
        </div>
      )}

      {/* Recent Transactions */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Recent Activity</h3>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {recentTransactions.map((transaction) => (
              <div key={transaction.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="text-2xl">
                    {getCategoryIcon(transaction.category)}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{transaction.reason}</p>
                    <p className="text-sm text-gray-500">{formatTimeAgo(transaction.timestamp)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className={`font-bold text-lg ${
                    transaction.type === 'spent' ? 'text-red-600' : 'text-green-600'
                  }`}>
                    {transaction.type === 'spent' ? '-' : '+'}{transaction.amount}
                  </div>
                  <div className={`text-xs capitalize ${getCategoryColor(transaction.category)}`}>
                    {transaction.category}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Level Progression Chart */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Level Progression</h3>
        </div>
        <div className="p-6">
          <div className="space-y-3">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((level) => {
              const requiredPoints = getPointsForLevel(level);
              const isUnlocked = userLevel.level >= level;
              const isCurrent = userLevel.level === level;
              const levelTitle = getLevelTitles()[level];
              const perks = getLevelPerks(level);

              return (
                <div 
                  key={level}
                  className={`flex items-center justify-between p-4 rounded-lg border-2 transition-all ${
                    isCurrent 
                      ? 'border-blue-500 bg-blue-50' 
                      : isUnlocked 
                        ? 'border-green-300 bg-green-50' 
                        : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <div className="flex items-center space-x-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                      isCurrent 
                        ? 'bg-blue-500 text-white' 
                        : isUnlocked 
                          ? 'bg-green-500 text-white' 
                          : 'bg-gray-300 text-gray-600'
                    }`}>
                      {level}
                    </div>
                    <div>
                      <h4 className={`font-semibold ${
                        isUnlocked ? 'text-gray-900' : 'text-gray-500'
                      }`}>
                        {levelTitle}
                      </h4>
                      <div className="flex space-x-2">
                        {perks.map((perk, index) => (
                          <span 
                            key={index}
                            className={`text-xs px-2 py-1 rounded-full ${
                              isUnlocked 
                                ? 'bg-blue-100 text-blue-700' 
                                : 'bg-gray-100 text-gray-500'
                            }`}
                          >
                            {perk}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`font-bold ${
                      isUnlocked ? 'text-gray-900' : 'text-gray-500'
                    }`}>
                      {requiredPoints.toLocaleString()} pts
                    </div>
                    {isCurrent && (
                      <div className="text-xs text-blue-600">Current Level</div>
                    )}
                    {isUnlocked && !isCurrent && (
                      <div className="text-xs text-green-600">Unlocked</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};