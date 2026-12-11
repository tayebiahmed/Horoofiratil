import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Ear,
  Image as ImageIcon,
  Layers,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { CelebrationOverlay } from '../../components/CelebrationOverlay';
import { LetterIllustration } from '../../components/LetterIllustration';
import { HuroofiDatabaseState } from '../../data/database';
import { ARABIC_LETTERS, SIMILAR_GROUPS } from '../../data/lettersData';
import { ArabicLetter, GameId } from '../../models/types';

interface GamesHubViewProps {
  db: HuroofiDatabaseState;
  initialGameId?: GameId | null;
  onLaunchSpeakGame: () => void;
  onRecordAttempt: (
    letterId: number,
    isCorrect: boolean,
    isSimilarGame?: boolean
  ) => void;
}

const STREAMLINED_GAMES: {
  id: Exclude<GameId, 'speak_letter' | 'where_is_letter'>;
  title: string;
  description: string;
  imagePath: string;
  cardTheme: string;
  ctaColor: string;
  icon: 'ear' | 'image' | 'layers' | 'trophy';
}[] = [
  {
    id: 'choose_correct',
    title: 'صيّاد الصوت',
    description: 'استمع لصوت الحرف أولاً ثم اختر البطاقة الصحيحة.',
    imagePath: '/src/assets/images/game_sound_hunter_1797002546767.jpg',
    cardTheme: 'border-sky-200 border-b-sky-300 hover:border-sky-400',
    ctaColor: 'text-sky-700 bg-sky-50',
    icon: 'ear',
  },
  {
    id: 'letter_picture',
    title: 'الحرف والصورة',
    description: 'اربط الحرف المعروض بالصورة التي تبدأ به.',
    imagePath: '/src/assets/images/game_picture_match_1797002547232.jpg',
    cardTheme: 'border-amber-200 border-b-amber-300 hover:border-amber-400',
    ctaColor: 'text-amber-700 bg-amber-50',
    icon: 'image',
  },
  {
    id: 'similar_letters',
    title: 'تحدي المتشابهات',
    description: 'ميّز بين الحروف المتقاربة مثل ب/ت/ث وج/ح/خ.',
    imagePath: '/src/assets/images/game_similar_challenge_1797002547459.jpg',
    cardTheme: 'border-emerald-200 border-b-emerald-300 hover:border-emerald-400',
    ctaColor: 'text-emerald-700 bg-emerald-50',
    icon: 'layers',
  },
  {
    id: 'letter_challenge',
    title: 'تحدي البطل (5 جولات)',
    description: 'خمس جولات سريعة تجمع بين الصوت والصورة.',
    imagePath: '/src/assets/images/game_hero_trophy_1797002548343.jpg',
    cardTheme: 'border-indigo-200 border-b-indigo-300 hover:border-indigo-400',
    ctaColor: 'text-indigo-700 bg-indigo-50',
    icon: 'trophy',
  },
];

function shuffleArrayRandom<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function placeTargetAtRotatedSlot<T>(
  target: T,
  distractors: T[],
  prevSlot: number
): { options: T[]; correctSlot: number } {
  const total = 1 + distractors.length;
  const allSlots = Array.from({ length: total }, (_, idx) => idx);
  const candidates = allSlots.filter((slot) =>
    prevSlot === -1 ? (total > 1 ? slot !== 0 : true) : slot !== prevSlot
  );
  const targetSlot =
    candidates[Math.floor(Math.random() * candidates.length)] ?? 0;

  const shuffledDistractors = shuffleArrayRandom(distractors);
  const options: T[] = [];
  let dIdx = 0;
  for (let slot = 0; slot < total; slot++) {
    if (slot === targetSlot) {
      options.push(target);
    } else {
      options.push(shuffledDistractors[dIdx++]);
    }
  }
  return { options, correctSlot: targetSlot };
}

interface GameRoundData {
  targetLetter: ArabicLetter;
  options: ArabicLetter[];
  correctSlot: number;
  similarGroup: (typeof SIMILAR_GROUPS)[number];
  similarTargetChar: string;
  similarOptions: string[];
  similarTargetLetter: ArabicLetter;
  similarSlot: number;
}

function buildRandomGameRound(
  prevTargetId: number | null,
  prevCorrectSlot: number,
  prevSimilarSlot: number
): GameRoundData {
  const targetPool = ARABIC_LETTERS.filter((l) => l.id !== prevTargetId);
  const targetLetter =
    targetPool[Math.floor(Math.random() * targetPool.length)] ||
    ARABIC_LETTERS[0];

  const distractorPool = shuffleArrayRandom(
    ARABIC_LETTERS.filter((l) => l.id !== targetLetter.id)
  ).slice(0, 3);

  const { options, correctSlot } = placeTargetAtRotatedSlot(
    targetLetter,
    distractorPool,
    prevCorrectSlot
  );

  const similarGroup =
    SIMILAR_GROUPS[Math.floor(Math.random() * SIMILAR_GROUPS.length)];
  const similarTargetChar =
    similarGroup.letters[
      Math.floor(Math.random() * similarGroup.letters.length)
    ];
  const similarDistractors = similarGroup.letters.filter(
    (c) => c !== similarTargetChar
  );
  const { options: similarOptions, correctSlot: similarSlot } =
    placeTargetAtRotatedSlot(
      similarTargetChar,
      similarDistractors,
      prevSimilarSlot
    );

  const similarTargetLetter =
    ARABIC_LETTERS.find((l) => l.character === similarTargetChar) ||
    ARABIC_LETTERS[1];

  return {
    targetLetter,
    options,
    correctSlot,
    similarGroup,
    similarTargetChar,
    similarOptions,
    similarTargetLetter,
    similarSlot,
  };
}

function normalizeGameId(id?: GameId | null): GameId | null {
  if (!id || id === 'speak_letter') return null;
  if (id === 'where_is_letter') return 'choose_correct';
  return id;
}

export const GamesHubView: React.FC<GamesHubViewProps> = ({
  db,
  initialGameId = null,
  onLaunchSpeakGame,
  onRecordAttempt,
}) => {
  const [activeGame, setActiveGame] = useState<GameId | null>(() =>
    normalizeGameId(initialGameId)
  );
  const [round, setRound] = useState(0);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [wrongMessage, setWrongMessage] = useState('حاول مرة أخرى يا بطل!');
  const [wrongCount, setWrongCount] = useState(0);
  const [challengeScore, setChallengeScore] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const autoNextTimerRef = useRef<number | null>(null);
  const prevTargetIdRef = useRef<number | null>(null);
  const prevSlotRef = useRef<number>(-1);
  const prevSimilarSlotRef = useRef<number>(-1);

  useEffect(() => {
    return audioEngine.subscribeSpeaking(setIsSpeaking);
  }, []);

  const [roundData, setRoundData] = useState<GameRoundData>(() => {
    const initial = buildRandomGameRound(null, -1, -1);
    prevTargetIdRef.current = initial.targetLetter.id;
    prevSlotRef.current = initial.correctSlot;
    prevSimilarSlotRef.current = initial.similarSlot;
    return initial;
  });

  const refreshRoundData = useCallback(() => {
    const next = buildRandomGameRound(
      prevTargetIdRef.current,
      prevSlotRef.current,
      prevSimilarSlotRef.current
    );
    prevTargetIdRef.current = next.targetLetter.id;
    prevSlotRef.current = next.correctSlot;
    prevSimilarSlotRef.current = next.similarSlot;
    setRoundData(next);
  }, []);

  const clearAutoNext = useCallback(() => {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
  }, []);

  // Auto-speak clear Arabic instruction in unified Kore voice on every round start
  useEffect(() => {
    if (!activeGame) return;
    if (activeGame === 'letter_challenge' && round >= 5) return;

    audioEngine.prefetchEncouragement(db.settings.childName);

    const timer = window.setTimeout(() => {
      if (
        activeGame === 'choose_correct' ||
        (activeGame === 'letter_challenge' && round % 2 === 0)
      ) {
        audioEngine.speakArabic(
          `استمع واختر حرف ${roundData.targetLetter.letterName}`,
          db.settings
        );
      } else if (
        activeGame === 'letter_picture' ||
        (activeGame === 'letter_challenge' && round % 2 === 1)
      ) {
        audioEngine.speakArabic(
          `اختر الصورة المناسبة لحرف ${roundData.targetLetter.letterName}`,
          db.settings
        );
      } else if (activeGame === 'similar_letters') {
        audioEngine.speakArabic(
          `اختر حرف ${roundData.similarTargetLetter.letterName}`,
          db.settings
        );
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [activeGame, round, roundData, db.settings]);

  useEffect(() => {
    if (initialGameId === 'speak_letter') {
      onLaunchSpeakGame();
      return;
    }
    const normalized = normalizeGameId(initialGameId);
    if (normalized) {
      clearAutoNext();
      setActiveGame(normalized);
      setRound(0);
      setFeedback('idle');
      setChallengeScore(0);
      refreshRoundData();
    }
  }, [clearAutoNext, initialGameId, onLaunchSpeakGame, refreshRoundData]);

  useEffect(() => {
    return () => clearAutoNext();
  }, [clearAutoNext]);

  const {
    targetLetter,
    options,
    similarGroup,
    similarTargetChar,
    similarOptions,
    similarTargetLetter,
  } = roundData;

  const handleNextRound = useCallback(() => {
    clearAutoNext();
    setFeedback('idle');
    refreshRoundData();
    setRound((r) => r + 1);
  }, [clearAutoNext, refreshRoundData]);

  const handleStartGame = (id: GameId) => {
    clearAutoNext();
    audioEngine.playTapSound(db.settings);
    if (id === 'speak_letter') {
      onLaunchSpeakGame();
      return;
    }
    setActiveGame(normalizeGameId(id));
    setRound(0);
    setFeedback('idle');
    setChallengeScore(0);
    refreshRoundData();
  };

  const handleAnswer = (isCorrect: boolean, letterId: number) => {
    if (feedback === 'correct') return;
    if (isCorrect) {
      clearAutoNext();
      setFeedback('correct');
      setChallengeScore((s) => s + 1);
      onRecordAttempt(
        letterId,
        true,
        activeGame === 'similar_letters'
      );
      audioEngine.playSuccessChime(db.settings);
      let advanced = false;
      const scheduleNext = (delay: number) => {
        if (advanced) return;
        advanced = true;
        clearAutoNext();
        autoNextTimerRef.current = window.setTimeout(() => {
          handleNextRound();
        }, delay);
      };
      autoNextTimerRef.current = window.setTimeout(() => {
        if (!advanced) {
          advanced = true;
          handleNextRound();
        }
      }, 3600);
      audioEngine.speakChildPraise(db.settings, undefined, () => {
        scheduleNext(350);
      });
    } else {
      const childName = db.settings.childName || 'محمد';
      const retryPhrases = [
        `حاول مرة أخرى يا ${childName}!`,
        `واصل يا ${childName}، أنت ذكي!`,
        `اقتربت يا ${childName}، حاول مجدداً!`,
        `لا بأس يا ${childName}، فكر وحاول ثانية!`,
      ];
      setWrongMessage(retryPhrases[wrongCount % retryPhrases.length]);
      setWrongCount((c) => c + 1);
      setFeedback('wrong');
      onRecordAttempt(letterId, false);
      audioEngine.playGentleRetryTone(db.settings);
      audioEngine.speakChildRetry(db.settings);
    }
  };

  const speakCurrentInstruction = useCallback(() => {
    if (
      activeGame === 'choose_correct' ||
      (activeGame === 'letter_challenge' && round % 2 === 0)
    ) {
      audioEngine.speakArabic(
        `استمع واختر حرف ${targetLetter.letterName}`,
        db.settings
      );
    } else if (
      activeGame === 'letter_picture' ||
      (activeGame === 'letter_challenge' && round % 2 === 1)
    ) {
      audioEngine.speakArabic(
        `اختر الصورة المناسبة لحرف ${targetLetter.letterName}`,
        db.settings
      );
    } else if (activeGame === 'similar_letters') {
      audioEngine.speakArabic(
        `اختر حرف ${similarTargetLetter.letterName}`,
        db.settings
      );
    }
  }, [activeGame, round, targetLetter, similarTargetLetter, db.settings]);

  if (activeGame) {
    const isChallengeFinished =
      activeGame === 'letter_challenge' && round >= 5;

    if (isChallengeFinished) {
      return (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 lg:h-[calc(100dvh-64px)] flex items-center justify-center">
          <div className="w-full bg-white border-2 border-amber-200 border-b-[6px] border-b-amber-300 rounded-[2rem] p-8 sm:p-10 text-center space-y-6 shadow-md">
            <div className="w-24 h-24 rounded-3xl overflow-hidden border-2 border-amber-200 mx-auto shadow-xs">
              <img
                src="/src/assets/images/game_hero_trophy_1797002548343.jpg"
                alt="كأس البطولة"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
                انتهى التحدي! أحسنت يا {db.settings.childName}!
              </h2>
              <p className="text-lg font-bold text-slate-600 tabular-nums">
                أصبت في {challengeScore} من أصل 5 جولات وحصلت على نجوم جديدة.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => handleStartGame('letter_challenge')}
                className="min-h-[54px] px-8 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 text-white font-display text-lg font-extrabold cursor-pointer tactile-push"
              >
                جولة جديدة
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAutoNext();
                  setActiveGame(null);
                }}
                className="min-h-[54px] px-8 py-3 rounded-2xl bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 hover:bg-slate-50 text-slate-800 font-display font-extrabold text-lg cursor-pointer tactile-push"
              >
                قائمة الألعاب
              </button>
            </div>
          </div>
        </div>
      );
    }

    const activeMeta = STREAMLINED_GAMES.find((g) => g.id === activeGame);
    const isAudioRound =
      activeGame === 'choose_correct' ||
      (activeGame === 'letter_challenge' && round % 2 === 0);
    const isPictureRound =
      activeGame === 'letter_picture' ||
      (activeGame === 'letter_challenge' && round % 2 === 1);

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 lg:h-[calc(100dvh-64px)] flex flex-col justify-between gap-3 lg:overflow-hidden">
        <CelebrationOverlay
          visible={feedback === 'correct'}
          title="ممتاز! إجابة صحيحة!"
          subtitle="+1 نجمة جديدة"
          compact
        />

        {/* Single Compact Arcade Top Control Bar */}
        <div className="flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              clearAutoNext();
              audioEngine.stopAllSpeech();
              setActiveGame(null);
            }}
            className="min-h-[44px] px-4 py-1.5 rounded-2xl border-2 border-sky-100 border-b-4 border-b-sky-200 bg-white hover:bg-sky-50 font-display font-extrabold text-sm text-slate-700 flex items-center gap-2 cursor-pointer tactile-push"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>الألعاب</span>
          </button>

          <div className="flex items-center gap-3">
            <span className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
              {activeMeta?.title}
            </span>
            {activeGame === 'letter_challenge' && (
              <div
                className="flex items-center gap-1.5"
                aria-label={`الجولة ${round + 1} من 5`}
              >
                {[0, 1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-3 rounded-full transition-all ${
                      step < round
                        ? 'w-5 bg-emerald-500'
                        : step === round
                        ? 'w-8 bg-sky-500'
                        : 'w-3 bg-slate-200'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={speakCurrentInstruction}
            className={`min-h-[46px] px-5 py-2 rounded-2xl border-2 border-b-[5px] text-white font-display text-sm sm:text-base font-extrabold inline-flex items-center gap-2 cursor-pointer tactile-push ${
              isSpeaking
                ? 'bg-sky-500 border-sky-600 border-b-sky-700 ring-4 ring-sky-200'
                : 'bg-sky-600 hover:bg-sky-500 border-sky-700 border-b-sky-800'
            }`}
          >
            <Volume2 className="w-5 h-5" aria-hidden="true" />
            <span>اسمع السؤال</span>
          </button>
        </div>

        {/* Arcade Play Stage */}
        <div
          className={`flex-1 min-h-0 rounded-[2rem] border-2 border-b-[6px] p-5 sm:p-7 flex flex-col items-center justify-center gap-5 transition-colors shadow-sm ${
            feedback === 'correct'
              ? 'bg-emerald-50/90 border-emerald-300 border-b-emerald-400'
              : 'bg-white border-sky-100 border-b-sky-200'
          }`}
        >
          {isAudioRound && (
            <>
              <div className="text-center space-y-1">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  استمع جيداً ثم اختر الحرف الصحيح
                </h2>
                <p className="text-sm sm:text-base font-bold text-sky-700">
                  تلميح الكلمة: {targetLetter.exampleWord}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full max-w-4xl">
                {options.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      handleAnswer(item.id === targetLetter.id, targetLetter.id)
                    }
                    className="h-36 sm:h-48 rounded-3xl border-2 border-sky-100 border-b-[8px] border-b-sky-200 hover:border-sky-400 hover:border-b-sky-500 hover:-translate-y-1 bg-sky-50/40 hover:bg-sky-50 font-display text-7xl sm:text-8xl font-extrabold cursor-pointer tactile-push flex items-center justify-center shadow-xs"
                    style={{ color: item.accentColor }}
                  >
                    {item.character}
                  </button>
                ))}
              </div>
            </>
          )}

          {isPictureRound && (
            <>
              <div className="flex items-center gap-4">
                <div
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl flex items-center justify-center border-2 border-b-[5px] font-display text-5xl sm:text-6xl font-extrabold shrink-0"
                  style={{
                    backgroundColor: targetLetter.softBgColor,
                    borderColor: targetLetter.accentColor + '88',
                    color: targetLetter.accentColor,
                  }}
                >
                  {targetLetter.character}
                </div>
                <div className="text-right">
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                    اختر الصورة المناسبة لحرف ({targetLetter.letterName})
                  </h2>
                  <p className="text-sm font-bold text-slate-500">
                    اضغط على البطاقة التي تبدأ بهذا الحرف
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full max-w-4xl">
                {options.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      handleAnswer(item.id === targetLetter.id, targetLetter.id)
                    }
                    className="p-3 rounded-3xl border-2 border-amber-100 border-b-[7px] border-b-amber-200 hover:border-amber-400 hover:border-b-amber-500 hover:-translate-y-1 bg-amber-50/35 hover:bg-amber-50 flex flex-col items-center gap-2 cursor-pointer tactile-push"
                  >
                    <LetterIllustration
                      letter={item}
                      className="w-full h-28 sm:h-32"
                    />
                    <span className="font-display text-lg font-extrabold text-slate-900">
                      {item.exampleWord}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {activeGame === 'similar_letters' && (
            <>
              <div className="text-center space-y-2 max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {similarGroup.title}
                </h2>
                <p className="text-sm sm:text-base font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2">
                  {similarGroup.tip}
                </p>
                <div className="font-display text-xl font-bold text-slate-800 pt-1">
                  اختر حرف:{' '}
                  <span className="text-emerald-600 font-extrabold">
                    {similarTargetLetter.letterName}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-5">
                {similarOptions.map((char) => (
                  <button
                    key={char}
                    type="button"
                    onClick={() =>
                      handleAnswer(
                        char === similarTargetChar,
                        similarTargetLetter.id
                      )
                    }
                    className="w-36 h-36 sm:w-44 sm:h-44 rounded-3xl border-2 border-emerald-100 border-b-[8px] border-b-emerald-200 hover:border-emerald-500 hover:border-b-emerald-600 hover:-translate-y-1 bg-emerald-50/40 hover:bg-emerald-50 font-display text-7xl sm:text-8xl font-extrabold text-slate-900 cursor-pointer tactile-push"
                  >
                    {char}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Fixed-height Feedback Strip */}
        <div className="min-h-[58px] shrink-0 flex items-center justify-center">
          {feedback === 'correct' ? (
            <div className="w-full max-w-2xl px-5 py-2.5 rounded-2xl bg-emerald-100 border-2 border-emerald-300 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-emerald-900 font-display text-lg sm:text-xl font-extrabold">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" aria-hidden="true" />
                <span>أحسنت يا {db.settings.childName}! (+1 نجمة)</span>
              </div>
              <button
                type="button"
                onClick={handleNextRound}
                className="min-h-[40px] px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-b-3 border-emerald-700 text-white font-display font-extrabold text-sm cursor-pointer tactile-push"
              >
                التالي
              </button>
            </div>
          ) : feedback === 'wrong' ? (
            <div className="w-full max-w-2xl px-5 py-2.5 rounded-2xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center gap-2 text-rose-800 font-bold text-base">
              <XCircle className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
              <span>{wrongMessage}</span>
            </div>
          ) : (
            <p className="text-sm font-bold text-slate-500">
              استمع للسؤال واضغط على البطاقة الصحيحة لكسب النجوم
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 lg:h-[calc(100dvh-64px)] flex flex-col justify-between gap-4 lg:overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 shrink-0">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            عالم الألعاب الذكية
          </h1>
          <p className="text-sm sm:text-base font-medium text-slate-600 mt-0.5">
            أربع ألعاب ممتعة بصوت طبيعي موحد — استمع والعب واجمع النجوم
          </p>
        </div>
        <div className="text-sm font-extrabold text-amber-700 bg-amber-50 border border-amber-200 px-4 py-2 rounded-2xl tabular-nums">
          رصيدك: {db.stars} نجمة
        </div>
      </div>

      {/* 2x2 Tactile Visual Game Cartridges */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-4">
        {STREAMLINED_GAMES.map((game) => {
          const imgFailed = failedImages[game.id];
          return (
            <button
              key={game.id}
              type="button"
              onClick={() => handleStartGame(game.id)}
              className={`bg-white rounded-[2rem] border-2 border-b-[7px] p-4 sm:p-5 flex items-stretch gap-4 text-right cursor-pointer tactile-push hover:-translate-y-0.5 shadow-sm overflow-hidden ${game.cardTheme}`}
            >
              {/* Artwork Preview */}
              <div className="w-32 sm:w-44 rounded-2xl overflow-hidden shrink-0 bg-slate-100 border border-slate-100 flex items-center justify-center">
                {!imgFailed ? (
                  <img
                    src={game.imagePath}
                    alt={game.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [game.id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className={`w-full h-full flex items-center justify-center ${game.ctaColor}`}>
                    {game.icon === 'ear' && <Ear className="w-10 h-10" aria-hidden="true" />}
                    {game.icon === 'image' && <ImageIcon className="w-10 h-10" aria-hidden="true" />}
                    {game.icon === 'layers' && <Layers className="w-10 h-10" aria-hidden="true" />}
                    {game.icon === 'trophy' && <Trophy className="w-10 h-10" aria-hidden="true" />}
                  </div>
                )}
              </div>

              {/* Game Info + Play Cue */}
              <div className="flex-1 min-w-0 flex flex-col justify-between py-1">
                <div className="space-y-1.5">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                    {game.title}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
                    {game.description}
                  </p>
                </div>

                <div className="pt-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-display text-sm font-extrabold ${game.ctaColor}`}
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>العب الآن</span>
                    <span aria-hidden="true">←</span>
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
