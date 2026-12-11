import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Play,
  Volume2,
  XCircle,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { CelebrationOverlay } from '../../components/CelebrationOverlay';
import { HuroofiDatabaseState } from '../../data/database';
import {
  ARABIC_LETTERS,
  EDUCATIONAL_LEVELS,
  SIMILAR_GROUPS,
} from '../../data/lettersData';
import { ArabicLetter, EducationalLevel } from '../../models/types';

interface LevelsViewProps {
  db: HuroofiDatabaseState;
  onStartVoiceLearning: () => void;
  onRecordAttempt: (letterId: number, isCorrect: boolean) => void;
  onOpenParentSettings: () => void;
}

const LEVEL_COLORS = [
  'bg-sky-500 border-sky-600',
  'bg-emerald-500 border-emerald-600',
  'bg-amber-500 border-amber-600',
  'bg-purple-500 border-purple-600',
  'bg-rose-500 border-rose-600',
  'bg-indigo-500 border-indigo-600',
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

interface LevelRoundData {
  targetLetter: ArabicLetter;
  sampleLetters: ArabicLetter[];
  sampleSlot: number;
  similarGroup: (typeof SIMILAR_GROUPS)[number];
  similarTargetChar: string;
  similarOptions: string[];
  similarTargetLetter: ArabicLetter;
  similarSlot: number;
  positionType: 'initial' | 'medial' | 'final';
  positionOptions: ('initial' | 'medial' | 'final')[];
  positionSlot: number;
  targetSyllable: ArabicLetter['syllables'][number];
  syllableOptions: ArabicLetter['syllables'][number][];
  syllableSlot: number;
  activeWordLetter: ArabicLetter;
  scrambledParts: string[];
}

function buildRandomLevelRound(
  prevTargetId: number | null,
  prevSampleSlot: number,
  prevSimilarSlot: number,
  prevPositionSlot: number,
  prevSyllableSlot: number
): LevelRoundData {
  const targetPool = ARABIC_LETTERS.filter((l) => l.id !== prevTargetId);
  const targetLetter =
    targetPool[Math.floor(Math.random() * targetPool.length)] ||
    ARABIC_LETTERS[0];

  const distractors = shuffleArrayRandom(
    ARABIC_LETTERS.filter((l) => l.id !== targetLetter.id)
  ).slice(0, 3);
  const { options: sampleLetters, correctSlot: sampleSlot } =
    placeTargetAtRotatedSlot(targetLetter, distractors, prevSampleSlot);

  const similarGroup =
    SIMILAR_GROUPS[Math.floor(Math.random() * SIMILAR_GROUPS.length)];
  const similarTargetChar =
    similarGroup.letters[
      Math.floor(Math.random() * similarGroup.letters.length)
    ];
  const { options: similarOptions, correctSlot: similarSlot } =
    placeTargetAtRotatedSlot(
      similarTargetChar,
      similarGroup.letters.filter((c) => c !== similarTargetChar),
      prevSimilarSlot
    );
  const similarTargetLetter =
    ARABIC_LETTERS.find((l) => l.character === similarTargetChar) ||
    ARABIC_LETTERS[1];

  const positions = ['initial', 'medial', 'final'] as const;
  const positionType =
    positions[Math.floor(Math.random() * positions.length)];
  const { options: positionOptions, correctSlot: positionSlot } =
    placeTargetAtRotatedSlot(
      positionType,
      positions.filter((p) => p !== positionType),
      prevPositionSlot
    );

  const targetSyllable =
    targetLetter.syllables[
      Math.floor(Math.random() * targetLetter.syllables.length)
    ];
  const { options: syllableOptions, correctSlot: syllableSlot } =
    placeTargetAtRotatedSlot(
      targetSyllable,
      targetLetter.syllables.filter(
        (s) => s.vowelName !== targetSyllable.vowelName
      ),
      prevSyllableSlot
    );

  const wordCandidateLetters = ARABIC_LETTERS.filter(
    (l) => l.simpleWord.parts.length === 3
  );
  const activeWordLetter =
    wordCandidateLetters[
      Math.floor(Math.random() * wordCandidateLetters.length)
    ] || ARABIC_LETTERS[0];
  const rawShuffledParts = shuffleArrayRandom(activeWordLetter.simpleWord.parts);
  const scrambledParts =
    rawShuffledParts.join('') === activeWordLetter.simpleWord.parts.join('')
      ? [
          activeWordLetter.simpleWord.parts[1],
          activeWordLetter.simpleWord.parts[2],
          activeWordLetter.simpleWord.parts[0],
        ]
      : rawShuffledParts;

  return {
    targetLetter,
    sampleLetters,
    sampleSlot,
    similarGroup,
    similarTargetChar,
    similarOptions,
    similarTargetLetter,
    similarSlot,
    positionType,
    positionOptions,
    positionSlot,
    targetSyllable,
    syllableOptions,
    syllableSlot,
    activeWordLetter,
    scrambledParts,
  };
}

export const LevelsView: React.FC<LevelsViewProps> = ({
  db,
  onStartVoiceLearning,
  onRecordAttempt,
}) => {
  const [activeLevel, setActiveLevel] = useState<EducationalLevel | null>(null);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'retry'>('idle');
  const [retryMessage, setRetryMessage] = useState('حاول مرة أخرى يا بطل!');
  const [retryCount, setRetryCount] = useState(0);
  const [wordTilesBuilt, setWordTilesBuilt] = useState<string[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const autoNextTimerRef = useRef<number | null>(null);
  const prevRefs = useRef({
    targetId: null as number | null,
    sampleSlot: -1,
    similarSlot: -1,
    positionSlot: -1,
    syllableSlot: -1,
  });

  useEffect(() => {
    return audioEngine.subscribeSpeaking(setIsSpeaking);
  }, []);

  const [roundData, setRoundData] = useState<LevelRoundData>(() => {
    const init = buildRandomLevelRound(null, -1, -1, -1, -1);
    prevRefs.current = {
      targetId: init.targetLetter.id,
      sampleSlot: init.sampleSlot,
      similarSlot: init.similarSlot,
      positionSlot: init.positionSlot,
      syllableSlot: init.syllableSlot,
    };
    return init;
  });

  const refreshRound = useCallback(() => {
    const p = prevRefs.current;
    const next = buildRandomLevelRound(
      p.targetId,
      p.sampleSlot,
      p.similarSlot,
      p.positionSlot,
      p.syllableSlot
    );
    prevRefs.current = {
      targetId: next.targetLetter.id,
      sampleSlot: next.sampleSlot,
      similarSlot: next.similarSlot,
      positionSlot: next.positionSlot,
      syllableSlot: next.syllableSlot,
    };
    setRoundData(next);
  }, []);

  const clearAutoNext = useCallback(() => {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAutoNext();
  }, [clearAutoNext]);

  const masteredCount = useMemo(
    () => Object.values(db.progress).filter((p) => p.mastered).length,
    [db.progress]
  );

  const isLevelUnlocked = (level: EducationalLevel) =>
    db.settings.unlockAllLevelsByParent ||
    masteredCount >= level.requiredMasteredCount;

  const handleNextQuestion = useCallback(() => {
    clearAutoNext();
    setFeedback('idle');
    setWordTilesBuilt([]);
    refreshRound();
  }, [clearAutoNext, refreshRound]);

  const handleOpenLevel = (level: EducationalLevel) => {
    clearAutoNext();
    audioEngine.playTapSound(db.settings);
    if (!isLevelUnlocked(level)) return;
    if (level.id === 2) {
      onStartVoiceLearning();
      return;
    }
    setActiveLevel(level);
    setFeedback('idle');
    setWordTilesBuilt([]);
    refreshRound();
  };

  useEffect(() => {
    if (!activeLevel) return;
    audioEngine.prefetchEncouragement(db.settings.childName);
    const timer = window.setTimeout(() => {
      const posMap: Record<string, string> = {
        initial: 'أول الكلمة',
        medial: 'وسط الكلمة',
        final: 'آخر الكلمة',
      };
      const positionLabel = posMap[roundData.positionType] || '';
      if (activeLevel.id === 1) {
        audioEngine.speakArabic(
          `اختر حرف ${roundData.targetLetter.letterName}`,
          db.settings
        );
      } else if (activeLevel.id === 3) {
        audioEngine.speakArabic(
          `اختر حرف ${roundData.similarTargetLetter.letterName}`,
          db.settings
        );
      } else if (activeLevel.id === 4) {
        audioEngine.speakArabic(
          `أين شكل حرف ${roundData.targetLetter.letterName} في ${positionLabel}`,
          db.settings
        );
      } else if (activeLevel.id === 5) {
        audioEngine.speakArabic(
          `اختر المقطع الصوتي ${roundData.targetSyllable.syllable}`,
          db.settings
        );
      } else if (activeLevel.id === 6) {
        audioEngine.speakArabic(
          `كوّن كلمة ${roundData.activeWordLetter.simpleWord.word}`,
          db.settings
        );
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [activeLevel, roundData, db.settings]);

  const handleOptionCheck = (isCorrect: boolean, letterId: number) => {
    if (feedback === 'correct') return;
    if (isCorrect) {
      clearAutoNext();
      setFeedback('correct');
      onRecordAttempt(letterId, true);
      audioEngine.playSuccessChime(db.settings);
      let advanced = false;
      const scheduleNext = (delay: number) => {
        if (advanced) return;
        advanced = true;
        clearAutoNext();
        autoNextTimerRef.current = window.setTimeout(() => {
          handleNextQuestion();
        }, delay);
      };
      autoNextTimerRef.current = window.setTimeout(() => {
        if (!advanced) {
          advanced = true;
          handleNextQuestion();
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
      setRetryMessage(retryPhrases[retryCount % retryPhrases.length]);
      setRetryCount((c) => c + 1);
      setFeedback('retry');
      onRecordAttempt(letterId, false);
      audioEngine.playGentleRetryTone(db.settings);
      audioEngine.speakChildRetry(db.settings);
    }
  };

  if (activeLevel) {
    const {
      targetLetter,
      sampleLetters,
      similarGroup,
      similarTargetChar,
      similarOptions,
      similarTargetLetter,
      positionType,
      positionOptions,
      targetSyllable,
      syllableOptions,
      activeWordLetter,
      scrambledParts,
    } = roundData;

    const positionLabel =
      positionType === 'initial'
        ? 'أول الكلمة'
        : positionType === 'medial'
        ? 'وسط الكلمة'
        : 'آخر الكلمة';

    const speakLevelInstruction = () => {
      if (activeLevel.id === 1) {
        audioEngine.speakArabic(
          `استمع واختر حرف ${targetLetter.letterName}`,
          db.settings
        );
      } else if (activeLevel.id === 3) {
        audioEngine.speakArabic(
          `اختر حرف ${similarTargetLetter.letterName}`,
          db.settings
        );
      } else if (activeLevel.id === 4) {
        audioEngine.speakArabic(
          `أين شكل حرف ${targetLetter.letterName} في ${positionLabel}`,
          db.settings
        );
      } else if (activeLevel.id === 5) {
        audioEngine.speakArabic(
          `اختر المقطع الصوتي ${targetSyllable.syllable}`,
          db.settings
        );
      } else if (activeLevel.id === 6) {
        audioEngine.speakArabic(
          `كوّن كلمة ${activeWordLetter.simpleWord.word}`,
          db.settings
        );
      }
    };

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 lg:h-[calc(100dvh-64px)] flex flex-col justify-between gap-3 lg:overflow-hidden">
        <CelebrationOverlay
          visible={feedback === 'correct'}
          title="أحسنت يا بطل!"
          subtitle="+1 نجمة جديدة"
          compact
        />

        {/* Compact Top Header */}
        <div className="flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              clearAutoNext();
              audioEngine.stopAllSpeech();
              setActiveLevel(null);
            }}
            className="min-h-[44px] px-4 py-1.5 rounded-2xl border-2 border-sky-100 border-b-4 border-b-sky-200 bg-white hover:bg-sky-50 font-display font-extrabold text-sm text-slate-700 flex items-center gap-2 cursor-pointer tactile-push"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>المستويات</span>
          </button>

          <div className="font-display text-base sm:text-lg font-extrabold text-slate-900 truncate">
            {activeLevel.title}
          </div>

          <button
            type="button"
            onClick={speakLevelInstruction}
            className={`min-h-[46px] px-5 py-2 rounded-2xl border-2 border-b-[5px] text-white font-display text-sm sm:text-base font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer tactile-push ${
              isSpeaking
                ? 'bg-sky-500 border-sky-600 border-b-sky-700 ring-4 ring-sky-200'
                : 'bg-sky-600 hover:bg-sky-500 border-sky-700 border-b-sky-800'
            }`}
          >
            <Volume2 className="w-5 h-5" aria-hidden="true" />
            <span>اسمع السؤال</span>
          </button>
        </div>

        {/* Interactive Stage */}
        <div className="flex-1 min-h-0 bg-white rounded-[2rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200 p-5 sm:p-7 shadow-sm flex flex-col items-center justify-center gap-5 text-center">
          {activeLevel.id === 1 && (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  اختر حرف ({targetLetter.letterName})
                </h2>
                <p className="text-sm font-bold text-sky-700">
                  كلمة مثال: {targetLetter.exampleWord}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full max-w-4xl">
                {sampleLetters.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      handleOptionCheck(
                        item.id === targetLetter.id,
                        targetLetter.id
                      )
                    }
                    className="h-36 sm:h-48 rounded-3xl border-2 border-sky-100 border-b-[8px] border-b-sky-200 hover:border-sky-400 hover:-translate-y-1 bg-sky-50/40 hover:bg-sky-50 font-display text-7xl sm:text-8xl font-extrabold cursor-pointer tactile-push"
                    style={{ color: item.accentColor }}
                  >
                    {item.character}
                  </button>
                ))}
              </div>
            </>
          )}

          {activeLevel.id === 3 && (
            <>
              <div className="space-y-2 max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {similarGroup.title}
                </h2>
                <p className="text-sm font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2">
                  {similarGroup.tip}
                </p>
                <div className="text-xl font-bold text-slate-800 pt-1">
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
                      handleOptionCheck(
                        char === similarTargetChar,
                        similarTargetLetter.id
                      )
                    }
                    className="w-36 h-36 sm:w-44 sm:h-44 rounded-3xl border-2 border-emerald-100 border-b-[8px] border-b-emerald-200 hover:border-emerald-500 hover:-translate-y-1 bg-emerald-50/40 hover:bg-emerald-50 font-display text-7xl sm:text-8xl font-extrabold text-slate-900 cursor-pointer tactile-push"
                  >
                    {char}
                  </button>
                ))}
              </div>
            </>
          )}

          {activeLevel.id === 4 && (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  أين شكل حرف ({targetLetter.letterName}) في {positionLabel}؟
                </h2>
                <p className="text-base font-medium text-slate-600">
                  انظر إلى الكلمة:{' '}
                  <strong className="text-emerald-600 text-2xl font-display font-extrabold">
                    {targetLetter.forms[`${positionType}Word`]}
                  </strong>
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 w-full max-w-3xl">
                {positionOptions.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() =>
                      handleOptionCheck(pos === positionType, targetLetter.id)
                    }
                    className="h-36 sm:h-44 rounded-3xl border-2 border-purple-100 border-b-[8px] border-b-purple-200 hover:border-purple-400 hover:-translate-y-1 bg-purple-50/40 hover:bg-purple-50 flex flex-col items-center justify-center gap-2 cursor-pointer tactile-push"
                  >
                    <span className="font-display text-6xl sm:text-7xl font-extrabold text-slate-900">
                      {targetLetter.forms[pos]}
                    </span>
                    <span className="text-sm font-extrabold text-purple-800">
                      {pos === 'initial'
                        ? 'أول الكلمة'
                        : pos === 'medial'
                        ? 'وسط الكلمة'
                        : 'آخر الكلمة'}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {activeLevel.id === 5 && (
            <>
              <div className="space-y-1">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  اختر المقطع الصوتي بحركة ({targetSyllable.vowelName})
                </h2>
                <p className="text-sm font-bold text-slate-500">
                  استمع للمقطع جيداً ثم اضغط عليه
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 w-full max-w-3xl">
                {syllableOptions.map((syl) => (
                  <button
                    key={syl.vowelName}
                    type="button"
                    onClick={() =>
                      handleOptionCheck(
                        syl.vowelName === targetSyllable.vowelName,
                        targetLetter.id
                      )
                    }
                    className="h-36 sm:h-44 rounded-3xl border-2 border-rose-100 border-b-[8px] border-b-rose-200 hover:border-rose-400 hover:-translate-y-1 bg-rose-50/40 hover:bg-rose-50 flex flex-col items-center justify-center gap-2 cursor-pointer tactile-push"
                  >
                    <span className="font-display text-6xl sm:text-7xl font-extrabold text-slate-900">
                      {syl.syllable}
                    </span>
                    <span className="text-sm font-extrabold text-rose-700">
                      {syl.vowelName}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {activeLevel.id === 6 && (
            <>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                كوّن كلمة: ({activeWordLetter.simpleWord.word})
              </h2>

              <div className="flex justify-center gap-4">
                {activeWordLetter.simpleWord.parts.map((_, idx) => (
                  <div
                    key={idx}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl border-2 border-dashed border-indigo-300 bg-indigo-50/70 flex items-center justify-center font-display text-5xl font-extrabold text-indigo-900"
                  >
                    {wordTilesBuilt[idx] || ''}
                  </div>
                ))}
              </div>

              <div className="flex justify-center gap-4">
                {scrambledParts.map((part, idx) => (
                  <button
                    key={`${part}-${idx}`}
                    type="button"
                    onClick={() => {
                      const next = [...wordTilesBuilt, part];
                      setWordTilesBuilt(next);
                      if (
                        next.length ===
                        activeWordLetter.simpleWord.parts.length
                      ) {
                        const built = next.join('');
                        const expected =
                          activeWordLetter.simpleWord.parts.join('');
                        if (built === expected) {
                          handleOptionCheck(true, activeWordLetter.id);
                        } else {
                          handleOptionCheck(false, activeWordLetter.id);
                          window.setTimeout(() => setWordTilesBuilt([]), 650);
                        }
                      }
                    }}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl border-2 border-indigo-200 border-b-[7px] border-b-indigo-300 hover:border-indigo-500 hover:-translate-y-1 bg-white hover:bg-indigo-50 font-display text-5xl font-extrabold text-slate-900 cursor-pointer tactile-push"
                  >
                    {part}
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
                <span>أحسنت يا {db.settings.childName}!</span>
              </div>
              <button
                type="button"
                onClick={handleNextQuestion}
                className="min-h-[40px] px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border-b-3 border-emerald-700 text-white font-display font-extrabold text-sm cursor-pointer tactile-push"
              >
                التالي
              </button>
            </div>
          ) : feedback === 'retry' ? (
            <div className="w-full max-w-2xl px-5 py-2.5 rounded-2xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center gap-2 text-rose-800 font-bold text-base">
              <XCircle className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
              <span>{retryMessage}</span>
            </div>
          ) : (
            <p className="text-sm font-bold text-slate-500">
              اختر الإجابة الصحيحة للانتقال تلقائياً إلى التحدي التالي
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
            مسار المستويات الستة
          </h1>
          <p className="text-sm sm:text-base font-medium text-slate-600 mt-0.5 tabular-nums">
            أتقنت {masteredCount} من 28 حرفاً — تفتح المغامرات الجديدة مع تقدمك
          </p>
        </div>
      </div>

      {/* 3x2 Colorful Tactile Level Cards */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {EDUCATIONAL_LEVELS.map((level, idx) => {
          const unlocked = isLevelUnlocked(level);
          const colorBadge = LEVEL_COLORS[idx % LEVEL_COLORS.length];
          return (
            <div
              key={level.id}
              className={`rounded-3xl border-2 border-b-[6px] p-5 flex flex-col justify-between gap-3 transition-all ${
                unlocked
                  ? 'bg-white border-sky-100 border-b-sky-200 hover:border-sky-300 shadow-sm'
                  : 'bg-slate-100/80 border-slate-200 border-b-slate-300 text-slate-500'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-12 h-12 rounded-2xl border-b-4 text-white font-display text-2xl font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                    unlocked ? colorBadge : 'bg-slate-300 border-slate-400'
                  }`}
                >
                  {level.id}
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-extrabold tabular-nums">
                    <span className={unlocked ? 'text-emerald-600' : 'text-slate-500'}>
                      {unlocked
                        ? 'متاح للعب'
                        : `يتطلب إتقان ${level.requiredMasteredCount} حرفاً`}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-extrabold text-slate-900">
                    {level.title}
                  </h2>
                  <p className="text-xs sm:text-sm font-medium text-slate-600 leading-snug">
                    {level.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!unlocked}
                onClick={() => handleOpenLevel(level)}
                className={`min-h-[46px] px-5 py-2 rounded-2xl border-b-4 font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                  unlocked
                    ? 'bg-sky-600 hover:bg-sky-500 border-sky-800 text-white cursor-pointer tactile-push'
                    : 'bg-slate-200 border-slate-300 text-slate-500 cursor-not-allowed'
                }`}
              >
                {unlocked ? (
                  <>
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>ابدأ المستوى</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <span>مغلق حالياً</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
