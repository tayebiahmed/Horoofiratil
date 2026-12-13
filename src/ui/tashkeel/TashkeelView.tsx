import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Play,
  Square,
  Star,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { CelebrationOverlay } from '../../components/CelebrationOverlay';
import { HuroofiDatabaseState } from '../../data/database';
import { ARABIC_LETTERS, getLetterTashkeelForms } from '../../data/lettersData';
import { ArabicLetter, TashkeelFormItem } from '../../models/types';

interface TashkeelViewProps {
  db: HuroofiDatabaseState;
  initialLetterId?: number;
  onRecordAttempt: (letterId: number, isCorrect: boolean) => void;
  onBackHome: () => void;
}

function buildRandomizedQuizRound(
  forms: TashkeelFormItem[],
  prevTargetKey: string | null,
  prevCorrectSlot: number
): { target: TashkeelFormItem; options: TashkeelFormItem[]; correctSlot: number } {
  const pool = forms.filter((f) => f.key !== prevTargetKey);
  const target = pool[Math.floor(Math.random() * pool.length)] || forms[0];

  const distractorsPool = forms.filter((f) => f.key !== target.key);
  for (let i = distractorsPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [distractorsPool[i], distractorsPool[j]] = [
      distractorsPool[j],
      distractorsPool[i],
    ];
  }
  const distractors = distractorsPool.slice(0, 3);

  const candidateSlots = [0, 1, 2, 3].filter((slot) =>
    prevCorrectSlot === -1 ? slot !== 0 : slot !== prevCorrectSlot
  );
  const targetSlot =
    candidateSlots[Math.floor(Math.random() * candidateSlots.length)];

  const options: TashkeelFormItem[] = [];
  let dIdx = 0;
  for (let slot = 0; slot < 4; slot++) {
    if (slot === targetSlot) {
      options.push(target);
    } else {
      options.push(distractors[dIdx++]);
    }
  }

  return { target, options, correctSlot: targetSlot };
}

export const TashkeelView: React.FC<TashkeelViewProps> = ({
  db,
  initialLetterId,
  onRecordAttempt,
  onBackHome,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(() => {
    if (initialLetterId) {
      const idx = ARABIC_LETTERS.findIndex((l) => l.id === initialLetterId);
      if (idx >= 0) return idx;
    }
    return 1;
  });

  const [mode, setMode] = useState<'learn' | 'quiz'>('learn');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [sequenceStep, setSequenceStep] = useState<number>(-1);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const prevTargetKeyRef = useRef<string | null>(null);
  const prevCorrectSlotRef = useRef<number>(-1);
  const autoNextTimerRef = useRef<number | null>(null);

  const currentLetter: ArabicLetter =
    ARABIC_LETTERS[selectedIndex] || ARABIC_LETTERS[1];

  const allForms = useMemo(
    () => getLetterTashkeelForms(currentLetter),
    [currentLetter]
  );
  const harakatForms = useMemo(
    () => allForms.filter((f) => f.category === 'harakat'),
    [allForms]
  );
  const maddForms = useMemo(
    () => allForms.filter((f) => f.category === 'madd'),
    [allForms]
  );
  const tanweenForms = useMemo(
    () => allForms.filter((f) => f.category === 'tanween'),
    [allForms]
  );

  const [quizRound, setQuizRound] = useState(() => {
    const initial = buildRandomizedQuizRound(
      getLetterTashkeelForms(
        ARABIC_LETTERS[
          initialLetterId
            ? Math.max(
                0,
                ARABIC_LETTERS.findIndex((l) => l.id === initialLetterId)
              )
            : 1
        ]
      ),
      null,
      -1
    );
    prevTargetKeyRef.current = initial.target.key;
    prevCorrectSlotRef.current = initial.correctSlot;
    return initial;
  });
  const [quizFeedback, setQuizFeedback] = useState<'idle' | 'correct' | 'wrong'>(
    'idle'
  );
  const [quizWrongMessage, setQuizWrongMessage] = useState(
    'استمع جيداً وحاول مرة أخرى يا بطل!'
  );

  useEffect(() => {
    return audioEngine.subscribeSpeaking(setIsSpeaking);
  }, []);

  const clearAutoNext = useCallback(() => {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
  }, []);

  const setupNewQuizRound = useCallback((forms: TashkeelFormItem[]) => {
    const next = buildRandomizedQuizRound(
      forms,
      prevTargetKeyRef.current,
      prevCorrectSlotRef.current
    );
    prevTargetKeyRef.current = next.target.key;
    prevCorrectSlotRef.current = next.correctSlot;
    setQuizRound(next);
    setQuizFeedback('idle');
    return next;
  }, []);

  useEffect(() => {
    return () => {
      clearAutoNext();
      audioEngine.stopAllSpeech();
    };
  }, [clearAutoNext]);

  const handleSelectLetterIndex = (nextIdx: number) => {
    clearAutoNext();
    audioEngine.stopAllSpeech();
    setSequenceStep(-1);
    setActiveKey(null);
    const wrapped = (nextIdx + ARABIC_LETTERS.length) % ARABIC_LETTERS.length;
    setSelectedIndex(wrapped);
    const nextForms = getLetterTashkeelForms(ARABIC_LETTERS[wrapped]);
    if (mode === 'quiz') {
      const round = setupNewQuizRound(nextForms);
      window.setTimeout(() => {
        audioEngine.speakTashkeelSyllable(round.target.speakText, db.settings);
      }, 150);
    } else {
      audioEngine.speakArabic(ARABIC_LETTERS[wrapped].letterName, db.settings);
    }
  };

  const handlePlayForm = (item: TashkeelFormItem) => {
    setSequenceStep(-1);
    setActiveKey(item.key);
    audioEngine.playTapSound(db.settings);
    audioEngine.speakTashkeelSyllable(item.speakText, db.settings);
  };

  const handlePlayAllSequential = () => {
    if (sequenceStep >= 0) {
      audioEngine.stopAllSpeech();
      setSequenceStep(-1);
      setActiveKey(null);
      return;
    }
    audioEngine.playArabicSequence(
      allForms.map((f) => f.speakText),
      db.settings,
      (step) => {
        setSequenceStep(step);
        setActiveKey(step >= 0 ? allForms[step]?.key ?? null : null);
      }
    );
  };

  const handleQuizChoice = (chosen: TashkeelFormItem) => {
    if (quizFeedback === 'correct') return;
    if (chosen.key === quizRound.target.key) {
      clearAutoNext();
      setQuizFeedback('correct');
      onRecordAttempt(currentLetter.id, true);
      let advanced = false;
      const scheduleNext = (delay: number) => {
        if (advanced) return;
        advanced = true;
        clearAutoNext();
        autoNextTimerRef.current = window.setTimeout(() => {
          const nextRound = setupNewQuizRound(allForms);
          audioEngine.speakTashkeelSyllable(
            nextRound.target.speakText,
            db.settings
          );
        }, delay);
      };
      autoNextTimerRef.current = window.setTimeout(() => {
        if (!advanced) {
          advanced = true;
          const nextRound = setupNewQuizRound(allForms);
          audioEngine.speakTashkeelSyllable(
            nextRound.target.speakText,
            db.settings
          );
        }
      }, 3600);
      audioEngine.speakChildPraise(db.settings, undefined, () => {
        scheduleNext(350);
      });
    } else {
      setQuizFeedback('wrong');
      setQuizWrongMessage(
        `اخترت «${chosen.display}» (${chosen.label})، استمع مرة أخرى واختر الصوت الصحيح!`
      );
      onRecordAttempt(currentLetter.id, false);
      audioEngine.speakChildRetry(db.settings);
    }
  };

  const activeForm =
    allForms.find((f) => f.key === activeKey) || allForms[0];

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden w-full flex flex-col justify-between px-4 sm:px-6 py-4 gap-3">
      <CelebrationOverlay
        visible={mode === 'quiz' && quizFeedback === 'correct'}
        title={'أحسنت يا ' + (db.settings.childName || 'بطل') + '! نطق صحيح!'}
        subtitle={`${quizRound.target.display} — ${quizRound.target.label} (+1 نجمة)`}
        compact
      />

      {/* Top Navigation & Letter Prev/Next */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            audioEngine.stopAllSpeech();
            onBackHome();
          }}
          aria-label="العودة للرئيسية"
          className="tactile-push w-11 h-11 rounded-2xl border-2 border-sky-200 border-b-4 border-b-sky-300 bg-white hover:bg-sky-50 text-slate-700 flex items-center justify-center shrink-0 transition-all cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 bg-white rounded-2xl border-2 border-sky-100 border-b-4 border-b-sky-200 px-3 py-1 shadow-xs">
          <button
            type="button"
            onClick={() => handleSelectLetterIndex(selectedIndex - 1)}
            aria-label="الحرف السابق"
            className="w-8 h-8 rounded-xl hover:bg-sky-50 flex items-center justify-center text-sky-700 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
          <span
            className="font-display text-2xl font-extrabold px-2"
            style={{ color: currentLetter.accentColor }}
          >
            {currentLetter.character}
          </span>
          <span className="font-display text-sm sm:text-base font-extrabold text-slate-800">
            حرف {currentLetter.letterName}
          </span>
          <button
            type="button"
            onClick={() => handleSelectLetterIndex(selectedIndex + 1)}
            aria-label="الحرف التالي"
            className="w-8 h-8 rounded-xl hover:bg-sky-50 flex items-center justify-center text-sky-700 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-3.5 py-1.5 rounded-2xl bg-amber-100 border-2 border-amber-300 border-b-4 flex items-center gap-1.5 text-amber-800 font-display text-lg font-extrabold shrink-0 tabular-nums">
          <Star
            className="w-5 h-5 fill-amber-400 text-amber-500"
            aria-hidden="true"
          />
          <span>{db.stars}</span>
        </div>
      </header>

      {/* Main Content Fitted to Viewport */}
      <main className="max-w-6xl w-full mx-auto flex-1 min-h-0 flex flex-col justify-between gap-2.5">
        {/* Compact 28-letter quick picker */}
        <div
          aria-label="اختر الحرف"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar shrink-0"
        >
          {ARABIC_LETTERS.map((l, idx) => {
            const selected = idx === selectedIndex;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => handleSelectLetterIndex(idx)}
                className={`tactile-push min-w-[40px] h-10 rounded-xl border-2 border-b-[4px] font-display text-xl font-extrabold shrink-0 transition-all cursor-pointer ${
                  selected
                    ? 'bg-sky-500 border-sky-600 border-b-sky-700 text-white shadow-xs'
                    : 'bg-white border-sky-100 border-b-sky-200 text-slate-800 hover:border-sky-300'
                }`}
              >
                {l.character}
              </button>
            );
          })}
        </div>

        {/* Mode Tabs + Sequential Listen */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div
            role="tablist"
            aria-label="وضع التشكيل والمدود"
            className="flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200/80 rounded-2xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'learn'}
              onClick={() => {
                clearAutoNext();
                audioEngine.stopAllSpeech();
                setMode('learn');
              }}
              className={`min-h-[38px] px-5 py-1.5 rounded-xl font-display text-sm font-extrabold transition-all cursor-pointer ${
                mode === 'learn'
                  ? 'bg-white text-sky-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تعلّم الحركات والمدود
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'quiz'}
              onClick={() => {
                clearAutoNext();
                audioEngine.stopAllSpeech();
                setSequenceStep(-1);
                setMode('quiz');
                const round = setupNewQuizRound(allForms);
                window.setTimeout(() => {
                  audioEngine.speakTashkeelSyllable(
                    round.target.speakText,
                    db.settings
                  );
                }, 150);
              }}
              className={`min-h-[38px] px-5 py-1.5 rounded-xl font-display text-sm font-extrabold transition-all cursor-pointer ${
                mode === 'quiz'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              اختبر نفسك (اسمع واختر)
            </button>
          </div>

          {mode === 'learn' && (
            <button
              type="button"
              onClick={handlePlayAllSequential}
              className={`tactile-push min-h-[44px] px-5 py-2 rounded-2xl border-2 border-b-[5px] font-display text-sm font-extrabold flex items-center gap-2 transition-all cursor-pointer shadow-xs ${
                sequenceStep >= 0
                  ? 'bg-rose-500 border-rose-600 border-b-rose-700 text-white'
                  : 'bg-sky-500 hover:bg-sky-400 border-sky-600 border-b-sky-700 text-white'
              }`}
            >
              {sequenceStep >= 0 ? (
                <>
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>إيقاف التشغيل</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>اسمع الكل بالترتيب</span>
                </>
              )}
            </button>
          )}
        </div>

        {mode === 'learn' ? (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
            {/* Compact Active Showcase Card */}
            <div className="bg-white rounded-[1.5rem] border-2 border-sky-100 border-b-4 border-b-sky-200 px-4 py-3 flex items-center justify-between gap-4 shrink-0 shadow-xs">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-16 h-16 rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: currentLetter.softBgColor,
                    borderColor: currentLetter.accentColor + '55',
                  }}
                >
                  <span
                    className="font-display text-4xl font-extrabold leading-none"
                    style={{ color: currentLetter.accentColor }}
                  >
                    {activeForm.display}
                  </span>
                </div>
                <div className="text-right min-w-0">
                  <div className="text-xs font-extrabold text-sky-700">
                    {activeForm.category === 'harakat'
                      ? 'الحركات القصيرة والسكون'
                      : activeForm.category === 'madd'
                      ? 'المدود الطويلة'
                      : 'التنوين'}
                  </div>
                  <h1 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                    {activeForm.label}
                  </h1>
                  <p className="text-xs sm:text-sm font-bold text-slate-600 truncate">
                    {activeForm.description}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handlePlayForm(activeForm)}
                className="tactile-push min-h-[46px] px-5 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 text-white font-display text-sm sm:text-base font-extrabold flex items-center gap-2 shrink-0 cursor-pointer shadow-xs"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>اسمع «{activeForm.display}»</span>
              </button>
            </div>

            {/* Section 1: Short Vowels & Sukoon */}
            <section className="flex-1 min-h-0 flex flex-col gap-1.5">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 shrink-0">
                1. التشكيل القصير والسكون
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1">
                {harakatForms.map((item) => {
                  const isActive = activeKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handlePlayForm(item)}
                      className={`tactile-push min-h-[108px] p-3 rounded-[1.5rem] border-2 border-b-[6px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shadow-xs ${
                        item.accentBg
                      } ${
                        isActive ? 'ring-3 ring-sky-300 bg-white' : ''
                      }`}
                    >
                      <span
                        className={`font-display text-5xl sm:text-6xl font-extrabold leading-tight ${item.accentText}`}
                      >
                        {item.display}
                      </span>
                      <span className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 2: Long Vowels (Madd) */}
            <section className="flex-1 min-h-0 flex flex-col gap-1.5">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 shrink-0">
                2. الحرف مع المدود (الألف والواو والياء)
              </h2>
              <div className="grid grid-cols-3 gap-3 flex-1">
                {maddForms.map((item) => {
                  const isActive = activeKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handlePlayForm(item)}
                      className={`tactile-push min-h-[108px] p-3 rounded-[1.5rem] border-2 border-b-[6px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shadow-xs ${
                        item.accentBg
                      } ${
                        isActive ? 'ring-3 ring-emerald-300 bg-white' : ''
                      }`}
                    >
                      <span
                        className={`font-display text-5xl sm:text-6xl font-extrabold leading-tight ${item.accentText}`}
                      >
                        {item.display}
                      </span>
                      <span className="font-display text-sm sm:text-base font-extrabold text-slate-900">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="flex-1 min-h-0 flex flex-col gap-1.5">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 shrink-0">
                3. التنوين (فتحتان وضمتان وكسرتان)
              </h2>
              <div className="grid grid-cols-3 gap-3 flex-1">
                {tanweenForms.map((item) => {
                  const isActive = activeKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handlePlayForm(item)}
                      className={`tactile-push min-h-[108px] p-3 rounded-[1.5rem] border-2 border-b-[6px] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shadow-xs ${item.accentBg} ${isActive ? 'ring-3 ring-orange-300 bg-white' : ''}`}
                    >
                      <span className={`font-display text-5xl sm:text-6xl font-extrabold leading-tight ${item.accentText}`}>{item.display}</span>
                      <span className="font-display text-sm sm:text-base font-extrabold text-slate-900">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        ) : (
          /* Listen & Choose Interactive Quiz */
          <div className="flex-1 min-h-0 bg-white rounded-[2.25rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200 p-5 sm:p-7 text-center flex flex-col items-center justify-between gap-4 shadow-sm">
            <div className="space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                استمع للصوت واختر الشكل الصحيح لحرف ({currentLetter.letterName})
              </h2>

              <button
                type="button"
                onClick={() =>
                  audioEngine.speakTashkeelSyllable(
                    quizRound.target.speakText,
                    db.settings
                  )
                }
                className={`tactile-push min-h-[54px] px-7 py-2.5 rounded-2xl border-2 border-b-[5px] text-white font-display text-lg font-extrabold inline-flex items-center gap-2.5 cursor-pointer shadow-sm ${
                  isSpeaking
                    ? 'bg-amber-500 border-amber-600 border-b-amber-700'
                    : 'bg-sky-500 hover:bg-sky-400 border-sky-600 border-b-sky-700'
                }`}
              >
                <Volume2 className="w-5 h-5" aria-hidden="true" />
                <span>اسمع الصوت الآن</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full max-w-3xl">
              {quizRound.options.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleQuizChoice(item)}
                  className="tactile-push min-h-[144px] p-4 rounded-[1.75rem] border-2 border-b-[7px] border-sky-200 border-b-sky-300 hover:border-sky-400 bg-sky-50/40 hover:bg-sky-50 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
                >
                  <span
                    className={`font-display text-6xl font-extrabold leading-tight ${item.accentText}`}
                  >
                    {item.display}
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-slate-600">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>

            {/* Fixed-height Quiz Feedback Strip */}
            <div className="min-h-[54px] w-full max-w-xl flex items-center justify-center">
              {quizFeedback === 'correct' ? (
                <div className="w-full px-5 py-2.5 rounded-2xl bg-emerald-100 border-2 border-emerald-300 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 text-emerald-900 font-display text-lg font-extrabold">
                    <CheckCircle2
                      className="w-6 h-6 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>
                      أحسنت! {quizRound.target.display} ({quizRound.target.label}
                      )
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearAutoNext();
                      const next = setupNewQuizRound(allForms);
                      audioEngine.speakTashkeelSyllable(
                        next.target.speakText,
                        db.settings
                      );
                    }}
                    className="tactile-push min-h-[40px] px-5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 border-b-3 border-emerald-700 text-white font-display font-extrabold text-sm cursor-pointer"
                  >
                    سؤال جديد
                  </button>
                </div>
              ) : quizFeedback === 'wrong' ? (
                <div className="w-full px-4 py-2.5 rounded-2xl bg-rose-50 border-2 border-rose-200 flex items-center justify-center gap-2 text-rose-800 font-bold text-sm sm:text-base">
                  <XCircle
                    className="w-5 h-5 text-rose-600 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{quizWrongMessage}</span>
                </div>
              ) : (
                <p className="text-xs sm:text-sm font-bold text-slate-500">
                  اضغط على «اسمع الصوت الآن» ثم اختر الحركة أو المد الصحيح
                </p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
