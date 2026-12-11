import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Play,
  RefreshCcw,
  Sparkles,
  Square,
  Star,
  X,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { HuroofiDatabaseState } from '../../data/database';

interface WordSplittingViewProps {
  db: HuroofiDatabaseState;
  initialLetterId?: number;
  onBackHome: () => void;
}

const EXTENSIVE_WORDS = [
  { word: 'رتيل', letters: ['ر', 'ت', 'ي', 'ل'], meaning: 'رتيل الغالية تنطق القرآن بجمال' },
  { word: 'جميل', letters: ['ج', 'م', 'ي', 'ل'], meaning: 'شيء جميل ومبهج' },
  { word: 'أصيل', letters: ['أ', 'ص', 'ي', 'ل'], meaning: 'معدن أصيل ورفيع' },
  { word: 'قط', letters: ['ق', 'ط'], meaning: 'قط صغير أليف' },
  { word: 'لعب', letters: ['ل', 'ع', 'ب'], meaning: 'لعب الولد بالكرة' },
  { word: 'كتب', letters: ['ك', 'ت', 'ب'], meaning: 'كتب التلميذ الدرس' },
  { word: 'قمر', letters: ['ق', 'م', 'ر'], meaning: 'قمر يضيء في الليل' },
  { word: 'أسد', letters: ['أ', 'س', 'د'], meaning: 'أسد ملك الغابة' },
  { word: 'بحر', letters: ['ب', 'ح', 'ر'], meaning: 'بحر واسع جميل' },
  { word: 'شمس', letters: ['ش', 'م', 'س'], meaning: 'شمس تشرق صباحاً' },
  { word: 'تفاح', letters: ['ت', 'ف', 'ا', 'ح'], meaning: 'تفاح أحمر لذيذ' },
  { word: 'عصفور', letters: ['ع', 'ص', 'ف', 'و', 'ر'], meaning: 'عصفور يغرد فوق الشجرة' },
  { word: 'زرافة', letters: ['ز', 'ر', 'ا', 'ف', 'ة'], meaning: 'زرافة طويلة العنق' },
  { word: 'حصان', letters: ['ح', 'ص', 'ا', 'ن'], meaning: 'حصان أصيل سريع' },
  { word: 'سيارة', letters: ['س', 'ي', 'ا', 'ر', 'ة'], meaning: 'سيارة تسير في الطريق' },
  { word: 'وردة', letters: ['و', 'ر', 'د', 'ة'], meaning: 'وردة عطرة جميلة' },
  { word: 'قلم', letters: ['ق', 'ل', 'م'], meaning: 'قلم نكتب به' },
  { word: 'سمكة', letters: ['س', 'م', 'ك', 'ة'], meaning: 'سمكة تسبح في الماء' },
];

const BLOCK_STYLES = [
  'bg-sky-50 border-sky-200 border-b-sky-300 text-sky-900',
  'bg-emerald-50 border-emerald-200 border-b-emerald-300 text-emerald-900',
  'bg-amber-50 border-amber-200 border-b-amber-300 text-amber-900',
  'bg-purple-50 border-purple-200 border-b-purple-300 text-purple-900',
  'bg-rose-50 border-rose-200 border-b-rose-300 text-rose-900',
];

function getRandomWord(excludeWord: string) {
  const filtered = EXTENSIVE_WORDS.filter((w) => w.word !== excludeWord);
  return (
    filtered[Math.floor(Math.random() * filtered.length)] || EXTENSIVE_WORDS[0]
  );
}

export const WordSplittingView: React.FC<WordSplittingViewProps> = ({
  db,
  onBackHome,
}) => {
  const [currentWord, setCurrentWord] = useState(() => EXTENSIVE_WORDS[0]);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(false);

  const clearPlayingState = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    audioEngine.stopAllSpeech();
    setActiveStepIdx(-1);
  }, []);

  useEffect(() => {
    return () => clearPlayingState();
  }, [clearPlayingState]);

  const handlePickRandomWord = () => {
    clearPlayingState();
    audioEngine.playTapSound(db.settings);
    const next = getRandomWord(currentWord.word);
    setCurrentWord(next);
    audioEngine.speakArabic(next.word, db.settings);
  };

  const handlePlayStepByStep = () => {
    if (isPlayingRef.current) {
      clearPlayingState();
      return;
    }

    isPlayingRef.current = true;
    setIsPlaying(true);
    const letters = currentWord.letters;
    const stepsToPlay: string[] = [...letters, currentWord.word];

    audioEngine.playArabicSequence(stepsToPlay, db.settings, (step) => {
      if (!isPlayingRef.current) return;
      if (step < 0 || step >= stepsToPlay.length) {
        setActiveStepIdx(-1);
        isPlayingRef.current = false;
        setIsPlaying(false);
      } else {
        setActiveStepIdx(step);
      }
    });
  };

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden w-full flex flex-col justify-between px-4 sm:px-6 py-4 gap-3.5">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            clearPlayingState();
            onBackHome();
          }}
          aria-label="العودة للرئيسية"
          className="tactile-push w-11 h-11 rounded-2xl border-2 border-sky-200 border-b-4 border-b-sky-300 bg-white hover:bg-sky-50 text-slate-700 flex items-center justify-center shrink-0 transition-all cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 bg-white rounded-2xl border-2 border-indigo-100 border-b-4 border-b-indigo-200 px-4 py-1.5 shadow-xs">
          <Sparkles className="w-4 h-4 text-indigo-600" aria-hidden="true" />
          <span className="font-display text-base sm:text-lg font-extrabold text-slate-900">
            تقطيع ودمج الكلمات الذكية
          </span>
        </div>

        <div className="px-3.5 py-1.5 rounded-2xl bg-amber-100 border-2 border-amber-300 border-b-4 flex items-center gap-1.5 text-amber-800 font-display text-lg font-extrabold shrink-0 tabular-nums">
          <Star
            className="w-5 h-5 fill-amber-400 text-amber-500"
            aria-hidden="true"
          />
          <span>{db.stars}</span>
        </div>
      </header>

      <main className="max-w-5xl w-full mx-auto flex-1 min-h-0 flex flex-col justify-between gap-3.5">
        {/* Compact Random Word Picker Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border-2 border-sky-100 border-b-4 border-b-sky-200 rounded-[1.5rem] px-5 py-3.5 shrink-0 shadow-xs">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
              تدريب تقطيع الكلمة إلى حروف ثم دمجها
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-500">
              اضغط على أي مكعب حرف لسماع صوته أو اختر «كلمة أخرى»
            </p>
          </div>
          <button
            type="button"
            onClick={handlePickRandomWord}
            className="tactile-push min-h-[46px] px-5 py-2 rounded-2xl bg-indigo-500 hover:bg-indigo-400 border-2 border-indigo-600 border-b-[5px] border-b-indigo-700 text-white font-display text-sm sm:text-base font-extrabold flex items-center gap-2 shrink-0 cursor-pointer shadow-xs"
          >
            <RefreshCcw className="w-4 h-4" aria-hidden="true" />
            <span>كلمة أخرى</span>
          </button>
        </div>

        {/* Interactive Step-by-Step Stage */}
        <div className="flex-1 min-h-0 bg-white rounded-[2.25rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200 p-5 sm:p-8 text-center flex flex-col items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-slate-900">
              كلمة:{' '}
              <span className="text-indigo-600">{currentWord.word}</span>
            </h1>
            <p className="text-sm sm:text-base font-bold text-slate-600">
              ({currentWord.meaning})
            </p>
          </div>

          {/* Sequential Tactile Letter Blocks in a SINGLE ROW */}
          <div className="flex items-center justify-center gap-3 sm:gap-4 overflow-x-auto no-scrollbar max-w-full py-2">
            {currentWord.letters.map((char, idx) => {
              const isHighlighted = activeStepIdx >= 0 && activeStepIdx === idx;
              const isFullWordPlayed =
                activeStepIdx === currentWord.letters.length;
              const styleClass = BLOCK_STYLES[idx % BLOCK_STYLES.length];

              return (
                <button
                  key={`${char}-${idx}`}
                  type="button"
                  onClick={() => {
                    audioEngine.playTapSound(db.settings);
                    audioEngine.speakArabic(char, db.settings);
                  }}
                  className={`tactile-push w-18 h-20 sm:w-26 sm:h-28 rounded-[1.5rem] border-2 border-b-[7px] flex flex-col items-center justify-center font-display text-4xl sm:text-6xl font-extrabold transition-all shrink-0 cursor-pointer shadow-xs ${
                    isHighlighted || isFullWordPlayed
                      ? 'bg-amber-100 border-amber-400 border-b-amber-500 text-amber-950 scale-105 ring-4 ring-amber-200'
                      : styleClass
                  }`}
                >
                  <span>{char}</span>
                  <span className="text-[11px] font-extrabold opacity-70 mt-1">
                    حرف {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Fixed-height Step Banner */}
          <div className="min-h-[54px] flex items-center justify-center">
            {activeStepIdx >= 0 &&
            activeStepIdx < currentWord.letters.length ? (
              <div className="px-5 py-2.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 font-display text-lg font-extrabold">
                الخطوة {activeStepIdx + 1}: ننطق الحرف (
                {currentWord.letters[activeStepIdx]})
              </div>
            ) : activeStepIdx === currentWord.letters.length ? (
              <div className="px-5 py-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 font-display text-lg font-extrabold flex items-center gap-2">
                <CheckCircle2
                  className="w-5 h-5 text-emerald-600"
                  aria-hidden="true"
                />
                <span>نطق الكلمة كاملة: {currentWord.word}!</span>
              </div>
            ) : (
              <p className="text-slate-500 font-bold text-sm">
                اضغط على «بدء التقطيع والدمج» لسماع كل حرف منفرداً ثم نطق
                الكلمة كاملة.
              </p>
            )}
          </div>

          {/* Play / Stop Button */}
          <div>
            <button
              type="button"
              onClick={handlePlayStepByStep}
              className={`tactile-push min-h-[56px] px-8 py-3 rounded-2xl border-2 border-b-[6px] font-display text-lg sm:text-xl font-extrabold inline-flex items-center gap-2.5 transition-all cursor-pointer shadow-sm ${
                isPlaying
                  ? 'bg-rose-500 border-rose-600 border-b-rose-700 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-600 border-b-emerald-700 text-white'
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className="w-5 h-5 fill-current" aria-hidden="true" />
                  <span>إيقاف التشغيل</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                  <span>بدء التقطيع والدمج ({currentWord.word})</span>
                </>
              )}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
