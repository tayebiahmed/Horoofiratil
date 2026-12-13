export type AppView =
  | 'home'
  | 'learn'
  | 'trace'
  | 'tashkeel'
  | 'word_splitting'
  | 'stories'
  | 'letters'
  | 'review'
  | 'levels'
  | 'games'
  | 'achievements'
  | 'parent'
  | 'math';

export type RecognitionState =
  | 'IDLE'
  | 'LISTENING'
  | 'CORRECT'
  | 'INCORRECT'
  | 'UNCLEAR'
  | 'ERROR'
  | 'PERMISSION_REQUIRED';

export interface LetterForms {
  isolated: string;
  initial: string;
  medial: string;
  final: string;
  initialWord: string;
  medialWord: string;
  finalWord: string;
}

export interface LetterSyllable {
  vowelName: string;
  syllable: string;
  diacriticMark: string;
}

export interface TashkeelFormItem {
  key: 'fatha' | 'damma' | 'kasra' | 'sukoon' | 'madd_alef' | 'madd_waw' | 'madd_ya' | 'tanween_fatha' | 'tanween_damma' | 'tanween_kasra';
  category: 'harakat' | 'madd' | 'tanween';
  label: string;
  display: string;
  speakText: string;
  description: string;
  accentBg: string;
  accentText: string;
}

export interface ArabicLetter {
  id: number;
  character: string;
  letterName: string;
  phoneticHint: string;
  exampleWord: string;
  exampleMeaning: string;
  imagePath?: string;
  svgKey: string;
  accentColor: string;
  softBgColor: string;
  similarGroupId?: string;
  acceptedPronunciations: string[];
  confusableLetters: string[];
  forms: LetterForms;
  syllables: LetterSyllable[];
  simpleWord: {
    word: string;
    parts: string[];
  };
  wordSplitting?: {
    word: string;
    steps: { part: string; accumulated: string; hint: string }[];
  };
}

export interface LearningProgressRecord {
  letterId: number;
  attempts: number;
  correctAnswers: number;
  lastLearnedAt: number | null;
  mastered: boolean;
}

export interface AchievementRecord {
  id: string;
  title: string;
  description: string;
  requirementLabel: string;
  unlockedAt: number | null;
  iconKey: 'alef' | 'friend' | 'reader' | 'star' | 'levels' | 'similar';
}

export interface LearningSessionRecord {
  id: string;
  mode: string;
  startedAt: number;
  completedAt: number;
  correctCount: number;
  incorrectCount: number;
}

export interface AppSettings {
  childName: string;
  isChildSetupDone: boolean;
  soundEnabled: boolean;
  speechSpeed: number; // 0.65 to 1.15
  volume: number; // 0.2 to 1.0
  dailyLearningLimitMinutes: number;
  difficultyLevel: 1 | 2 | 3 | 4 | 5 | 6;
  unlockAllLevelsByParent: boolean;
}

export interface SimilarGroup {
  id: string;
  title: string;
  letters: string[];
  tip: string;
}

export interface EducationalLevel {
  id: 1 | 2 | 3 | 4 | 5 | 6;
  title: string;
  subtitle: string;
  description: string;
  requiredMasteredCount: number;
  colorClass: string;
}

export type GameId =
  | 'speak_letter'
  | 'choose_correct'
  | 'where_is_letter'
  | 'letter_picture'
  | 'similar_letters'
  | 'letter_challenge';

export interface RecognitionEvaluation {
  state: RecognitionState;
  rawTranscript: string;
  normalizedTranscript: string;
  confidence: number;
  feedbackTitle: string;
  feedbackMessage: string;
}
