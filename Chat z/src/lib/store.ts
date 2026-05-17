import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Achievement {
  id: string;
  type: string;
  name: string;
  icon: string;
  earnedAt: string;
}

export interface GamificationState {
  xp: number;
  level: number;
  streak: number;
  lastActiveDate: string;
  totalQuizzes: number;
  totalCorrect: number;
  totalAnswered: number;
  achievements: Achievement[];
  combo: number;
  comboMax: number;
  dailyChallengeCompleted: boolean;
  dailyChallengeDate: string;
  theme: 'light' | 'dark';
  fontSize: 'normal' | 'large' | 'xlarge';

  // Actions
  addXP: (amount: number) => void;
  incrementStreak: () => void;
  resetStreak: () => void;
  recordAnswer: (correct: boolean) => void;
  incrementCombo: () => void;
  resetCombo: () => void;
  addAchievement: (achievement: Achievement) => void;
  checkAchievements: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
  setFontSize: (size: 'normal' | 'large' | 'xlarge') => void;
  completeDailyChallenge: () => void;
  getLevelTitle: () => string;
  getXPForNextLevel: () => number;
}

const XP_PER_LEVEL = 100;
const LEVEL_TITLES = [
  'Beginner', 'Novice', 'Learner', 'Student', 'Scholar',
  'Expert', 'Master', 'Grandmaster', 'Legend', 'Quiz God'
];

export const useGameStore = create<GamificationState>()(
  persist(
    (set, get) => ({
      xp: 0,
      level: 1,
      streak: 0,
      lastActiveDate: '',
      totalQuizzes: 0,
      totalCorrect: 0,
      totalAnswered: 0,
      achievements: [],
      combo: 0,
      comboMax: 0,
      dailyChallengeCompleted: false,
      dailyChallengeDate: '',
      theme: 'light',
      fontSize: 'normal',

      addXP: (amount: number) => {
        set((state) => {
          const newXP = state.xp + amount;
          const newLevel = Math.floor(newXP / XP_PER_LEVEL) + 1;
          return { xp: newXP, level: Math.max(newLevel, state.level) };
        });
        get().checkAchievements();
      },

      incrementStreak: () => {
        const today = new Date().toDateString();
        set((state) => {
          if (state.lastActiveDate === today) return state;
          const yesterday = new Date(Date.now() - 86400000).toDateString();
          const newStreak = state.lastActiveDate === yesterday ? state.streak + 1 : 1;
          return { streak: newStreak, lastActiveDate: today };
        });
        get().checkAchievements();
      },

      resetStreak: () => set({ streak: 0 }),

      recordAnswer: (correct: boolean) => {
        set((state) => ({
          totalAnswered: state.totalAnswered + 1,
          totalCorrect: state.totalCorrect + (correct ? 1 : 0),
        }));
        get().checkAchievements();
      },

      incrementCombo: () => {
        set((state) => {
          const newCombo = state.combo + 1;
          return {
            combo: newCombo,
            comboMax: Math.max(newCombo, state.comboMax),
          };
        });
      },

      resetCombo: () => set({ combo: 0 }),

      addAchievement: (achievement: Achievement) => {
        set((state) => {
          if (state.achievements.find((a) => a.type === achievement.type)) return state;
          return { achievements: [...state.achievements, achievement] };
        });
      },

      checkAchievements: () => {
        const state = get();

        // First quiz
        if (state.totalQuizzes >= 1 && !state.achievements.find((a) => a.type === 'first_quiz')) {
          get().addAchievement({ id: '1', type: 'first_quiz', name: 'First Steps', icon: '🎯', earnedAt: new Date().toISOString() });
        }
        // 10 quizzes
        if (state.totalQuizzes >= 10 && !state.achievements.find((a) => a.type === 'quiz_10')) {
          get().addAchievement({ id: '2', type: 'quiz_10', name: 'Quiz Enthusiast', icon: '📚', earnedAt: new Date().toISOString() });
        }
        // 50 quizzes
        if (state.totalQuizzes >= 50 && !state.achievements.find((a) => a.type === 'quiz_50')) {
          get().addAchievement({ id: '3', type: 'quiz_50', name: 'Quiz Master', icon: '🏆', earnedAt: new Date().toISOString() });
        }
        // Perfect score
        if (!state.achievements.find((a) => a.type === 'perfect_score') && state.totalAnswered > 0) {
          // This is checked at quiz completion
        }
        // 7 day streak
        if (state.streak >= 7 && !state.achievements.find((a) => a.type === 'streak_7')) {
          get().addAchievement({ id: '4', type: 'streak_7', name: 'Week Warrior', icon: '🔥', earnedAt: new Date().toISOString() });
        }
        // 30 day streak
        if (state.streak >= 30 && !state.achievements.find((a) => a.type === 'streak_30')) {
          get().addAchievement({ id: '5', type: 'streak_30', name: 'Monthly Master', icon: '⭐', earnedAt: new Date().toISOString() });
        }
        // Level 5
        if (state.level >= 5 && !state.achievements.find((a) => a.type === 'level_5')) {
          get().addAchievement({ id: '6', type: 'level_5', name: 'Rising Star', icon: '🌟', earnedAt: new Date().toISOString() });
        }
        // Level 10
        if (state.level >= 10 && !state.achievements.find((a) => a.type === 'level_10')) {
          get().addAchievement({ id: '7', type: 'level_10', name: 'Legend', icon: '👑', earnedAt: new Date().toISOString() });
        }
        // Speed demon - combo 5+
        if (state.comboMax >= 5 && !state.achievements.find((a) => a.type === 'combo_5')) {
          get().addAchievement({ id: '8', type: 'combo_5', name: 'Combo King', icon: '⚡', earnedAt: new Date().toISOString() });
        }
        // 500 answers
        if (state.totalAnswered >= 500 && !state.achievements.find((a) => a.type === 'answers_500')) {
          get().addAchievement({ id: '9', type: 'answers_500', name: 'Knowledge Seeker', icon: '📖', earnedAt: new Date().toISOString() });
        }
      },

      setTheme: (theme) => set({ theme }),
      setFontSize: (fontSize) => set({ fontSize }),

      completeDailyChallenge: () => {
        const today = new Date().toDateString();
        set({ dailyChallengeCompleted: true, dailyChallengeDate: today });
      },

      getLevelTitle: () => {
        const idx = Math.min(get().level - 1, LEVEL_TITLES.length - 1);
        return LEVEL_TITLES[idx];
      },

      getXPForNextLevel: () => {
        return XP_PER_LEVEL - (get().xp % XP_PER_LEVEL);
      },
    }),
    {
      name: 'quizforge-gamification',
    }
  )
);
