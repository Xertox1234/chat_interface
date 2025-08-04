import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { type Achievement } from './AchievementSystem';
import { type PointsTransaction, type UserLevel } from './PointsSystem';

interface GamificationContextType {
  userLevel: UserLevel | null;
  totalPoints: number;
  achievements: Achievement[];
  recentTransactions: PointsTransaction[];
  awardPoints: (amount: number, reason: string, category: PointsTransaction['category']) => void;
  checkAchievements: (activityType: string, value: number) => void;
  updateUserStats: (stats: Partial<UserStats>) => void;
  isLoading: boolean;
}

interface UserStats {
  lessonsCompleted: number;
  coursesCompleted: number;
  exercisesCompleted: number;
  quizzesCompleted: number;
  perfectQuizzes: number;
  currentStreak: number;
  totalTimeSpent: number;
  lateNightLessons: number;
  fastCompletions: number;
}

interface GamificationProviderProps {
  children: ReactNode;
}

const GamificationContext = createContext<GamificationContextType | undefined>(undefined);

export const useGamification = () => {
  const context = useContext(GamificationContext);
  if (!context) {
    throw new Error('useGamification must be used within a GamificationProvider');
  }
  return context;
};

export const GamificationProvider: React.FC<GamificationProviderProps> = ({ children }) => {
  const { user } = useAuth();
  const [userLevel, setUserLevel] = useState<UserLevel | null>(null);
  const [totalPoints, setTotalPoints] = useState(0);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<PointsTransaction[]>([]);
  const [, setUserStats] = useState<UserStats>({
    lessonsCompleted: 0,
    coursesCompleted: 0,
    exercisesCompleted: 0,
    quizzesCompleted: 0,
    perfectQuizzes: 0,
    currentStreak: 0,
    totalTimeSpent: 0,
    lateNightLessons: 0,
    fastCompletions: 0
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      initializeGamification();
    }
  }, [user]);

  const initializeGamification = async () => {
    try {
      setIsLoading(true);
      
      // Initialize user level
      const level: UserLevel = {
        level: 3,
        title: 'Code Explorer',
        currentPoints: 1250,
        pointsForNext: 500,
        totalPointsRequired: 1750,
        perks: ['Unlock advanced lessons', 'Custom avatar options', 'Priority support']
      };

      // Initialize achievements
      const initialAchievements: Achievement[] = [
        {
          id: 'first_lesson',
          title: 'First Steps',
          description: 'Complete your first lesson',
          icon: '🎯',
          category: 'learning',
          rarity: 'common',
          points: 100,
          requirements: { type: 'lessons_completed', value: 1, description: 'Complete 1 lesson' },
          isUnlocked: true,
          unlockedAt: new Date(Date.now() - 432000000).toISOString(),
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
          requirements: { type: 'streak_days', value: 7, description: 'Learn for 7 consecutive days' },
          isUnlocked: false,
          progress: 71
        }
      ];

      // Initialize stats
      const stats: UserStats = {
        lessonsCompleted: 8,
        coursesCompleted: 1,
        exercisesCompleted: 12,
        quizzesCompleted: 5,
        perfectQuizzes: 2,
        currentStreak: 5,
        totalTimeSpent: 450,
        lateNightLessons: 3,
        fastCompletions: 1
      };

      setUserLevel(level);
      setTotalPoints(level.currentPoints);
      setAchievements(initialAchievements);
      setUserStats(stats);
      
    } catch (error) {
      console.error('Failed to initialize gamification:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const awardPoints = (amount: number, reason: string, category: PointsTransaction['category']) => {
    const transaction: PointsTransaction = {
      id: Date.now().toString(),
      type: 'earned',
      amount,
      reason,
      category,
      timestamp: new Date().toISOString()
    };

    setRecentTransactions(prev => [transaction, ...prev.slice(0, 9)]);
    setTotalPoints(prev => prev + amount);

    // Check for level up
    if (userLevel) {
      const newTotal = userLevel.currentPoints + amount;
      if (newTotal >= userLevel.totalPointsRequired) {
        levelUp(newTotal);
      } else {
        setUserLevel(prev => prev ? {
          ...prev,
          currentPoints: newTotal,
          pointsForNext: prev.totalPointsRequired - newTotal
        } : null);
      }
    }

    // Show points animation or notification
    showPointsNotification(amount, reason);
  };

  const levelUp = (newPoints: number) => {
    if (!userLevel) return;

    const newLevel = userLevel.level + 1;
    const newLevelTitle = getLevelTitle(newLevel);
    const newRequiredPoints = getPointsForLevel(newLevel + 1);
    const newPerks = getLevelPerks(newLevel);

    const updatedLevel: UserLevel = {
      level: newLevel,
      title: newLevelTitle,
      currentPoints: newPoints,
      pointsForNext: newRequiredPoints - newPoints,
      totalPointsRequired: newRequiredPoints,
      perks: newPerks
    };

    setUserLevel(updatedLevel);
    showLevelUpNotification(updatedLevel);
  };

  const checkAchievements = (activityType: string, value: number) => {
    achievements.forEach(achievement => {
      if (!achievement.isUnlocked && achievement.requirements.type === activityType) {
        const progress = Math.min(100, (value / achievement.requirements.value) * 100);
        
        // Update progress
        setAchievements(prev => prev.map(a => 
          a.id === achievement.id ? { ...a, progress } : a
        ));

        // Check if achievement should be unlocked
        if (value >= achievement.requirements.value) {
          unlockAchievement(achievement.id);
        }
      }
    });
  };

  const unlockAchievement = (achievementId: string) => {
    const achievement = achievements.find(a => a.id === achievementId);
    if (!achievement || achievement.isUnlocked) return;

    const unlockedAt = new Date().toISOString();
    
    setAchievements(prev => prev.map(a => 
      a.id === achievementId 
        ? { ...a, isUnlocked: true, unlockedAt, progress: 100 }
        : a
    ));

    // Award points for the achievement
    awardPoints(achievement.points, `Unlocked "${achievement.title}" achievement`, 'achievement');
    
    showAchievementNotification(achievement);
  };

  const updateUserStats = (newStats: Partial<UserStats>) => {
    setUserStats(prev => {
      const updated = { ...prev, ...newStats };
      
      // Check achievements based on updated stats
      Object.entries(updated).forEach(([key, value]) => {
        checkAchievements(key, value as number);
      });
      
      return updated;
    });
  };

  const getLevelTitle = (level: number): string => {
    const titles: { [key: number]: string } = {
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
    };
    return titles[level] || `Level ${level} Coder`;
  };

  const getPointsForLevel = (level: number): number => {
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

  const showPointsNotification = (amount: number, reason: string) => {
    // This would trigger a toast notification or animation
    console.log(`+${amount} points: ${reason}`);
  };

  const showLevelUpNotification = (newLevel: UserLevel) => {
    // This would trigger a level up modal or animation
    console.log(`Level up! You're now ${newLevel.title} (Level ${newLevel.level})`);
  };

  const showAchievementNotification = (achievement: Achievement) => {
    // This would trigger an achievement unlocked modal or animation
    console.log(`Achievement unlocked: ${achievement.title}`);
  };

  const contextValue: GamificationContextType = {
    userLevel,
    totalPoints,
    achievements,
    recentTransactions,
    awardPoints,
    checkAchievements,
    updateUserStats,
    isLoading
  };

  return (
    <GamificationContext.Provider value={contextValue}>
      {children}
    </GamificationContext.Provider>
  );
};