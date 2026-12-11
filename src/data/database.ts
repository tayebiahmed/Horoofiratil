import {
  AchievementRecord,
  AppSettings,
  LearningProgressRecord,
  LearningSessionRecord,
} from '../models/types';
import { ARABIC_LETTERS, INITIAL_ACHIEVEMENTS } from './lettersData';

const STORAGE_KEY = 'huroofi_smart_db_v1';

export interface HuroofiDatabaseState {
  progress: Record<number, LearningProgressRecord>;
  achievements: AchievementRecord[];
  sessions: LearningSessionRecord[];
  settings: AppSettings;
  stars: number;
  streakDays: number;
  lastActiveDate: string | null;
  totalLearningSeconds: number;
  similarGameCorrectCount: number;
  mathStars: number;
  mathExercisesCompleted: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  childName: 'محمد',
  isChildSetupDone: false,
  soundEnabled: true,
  speechSpeed: 0.88,
  volume: 0.9,
  dailyLearningLimitMinutes: 30,
  difficultyLevel: 1,
  unlockAllLevelsByParent: false,
};

function createInitialProgress(): Record<number, LearningProgressRecord> {
  const map: Record<number, LearningProgressRecord> = {};
  for (const letter of ARABIC_LETTERS) {
    map[letter.id] = {
      letterId: letter.id,
      attempts: 0,
      correctAnswers: 0,
      lastLearnedAt: null,
      mastered: false,
    };
  }
  return map;
}

export function createDefaultState(): HuroofiDatabaseState {
  return {
    progress: createInitialProgress(),
    achievements: INITIAL_ACHIEVEMENTS.map((a) => ({ ...a })),
    sessions: [],
    settings: { ...DEFAULT_SETTINGS },
    stars: 0,
    streakDays: 1,
    lastActiveDate: new Date().toISOString().slice(0, 10),
    totalLearningSeconds: 0,
    similarGameCorrectCount: 0,
    mathStars: 0,
    mathExercisesCompleted: 0,
  };
}

export function loadDatabase(): HuroofiDatabaseState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultState();
      saveDatabase(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<HuroofiDatabaseState>;
    const defaults = createDefaultState();

    const mergedProgress: Record<number, LearningProgressRecord> = {
      ...defaults.progress,
    };
    if (parsed.progress) {
      for (const letter of ARABIC_LETTERS) {
        if (parsed.progress[letter.id]) {
          mergedProgress[letter.id] = {
            ...defaults.progress[letter.id],
            ...parsed.progress[letter.id],
          };
        }
      }
    }

    const mergedAchievements = defaults.achievements.map((baseBadge) => {
      const saved = parsed.achievements?.find((b) => b.id === baseBadge.id);
      return saved ? { ...baseBadge, unlockedAt: saved.unlockedAt } : baseBadge;
    });

    const today = new Date().toISOString().slice(0, 10);
    let streakDays = parsed.streakDays ?? 1;
    const lastDate = parsed.lastActiveDate ?? today;

    if (lastDate !== today) {
      const diffMs =
        new Date(today).getTime() - new Date(lastDate).getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        streakDays += 1;
      } else if (diffDays > 1) {
        streakDays = 1;
      }
    }

    return {
      progress: mergedProgress,
      achievements: mergedAchievements,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 50) : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      stars: typeof parsed.stars === 'number' ? parsed.stars : 0,
      streakDays,
      lastActiveDate: today,
      totalLearningSeconds:
        typeof parsed.totalLearningSeconds === 'number'
          ? parsed.totalLearningSeconds
          : 0,
      similarGameCorrectCount:
        typeof parsed.similarGameCorrectCount === 'number'
          ? parsed.similarGameCorrectCount
          : 0,
      mathStars: typeof parsed.mathStars === 'number' ? parsed.mathStars : 0,
      mathExercisesCompleted: typeof parsed.mathExercisesCompleted === 'number' ? parsed.mathExercisesCompleted : 0,
    };
  } catch {
    return createDefaultState();
  }
}

export function saveDatabase(state: HuroofiDatabaseState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function evaluateAchievements(
  state: HuroofiDatabaseState
): { nextState: HuroofiDatabaseState; newlyUnlocked: AchievementRecord[] } {
  const masteredCount = Object.values(state.progress).filter(
    (p) => p.mastered
  ).length;
  const now = Date.now();
  const newlyUnlocked: AchievementRecord[] = [];

  const updated = state.achievements.map((badge) => {
    if (badge.unlockedAt !== null) return badge;
    let shouldUnlock = false;
    switch (badge.id) {
      case 'badge_alef':
        shouldUnlock = masteredCount >= 1;
        break;
      case 'badge_friend':
        shouldUnlock = masteredCount >= 7;
        break;
      case 'badge_similar':
        shouldUnlock = state.similarGameCorrectCount >= 5;
        break;
      case 'badge_reader':
        shouldUnlock = masteredCount >= 14;
        break;
      case 'badge_star_week':
        shouldUnlock = state.stars >= 20;
        break;
      case 'badge_master_28':
        shouldUnlock = masteredCount >= 28;
        break;
    }
    if (shouldUnlock) {
      const unlockedBadge = { ...badge, unlockedAt: now };
      newlyUnlocked.push(unlockedBadge);
      return unlockedBadge;
    }
    return badge;
  });

  return {
    nextState: {
      ...state,
      achievements: updated,
    },
    newlyUnlocked,
  };
}

export function clearDatabase(): HuroofiDatabaseState {
  const fresh = createDefaultState();
  saveDatabase(fresh);
  return fresh;
}
