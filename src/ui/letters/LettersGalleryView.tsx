import React, { useEffect, useMemo, useState } from 'react';
import { Check, Mic, PenTool, Sparkles, Volume2 } from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { LetterIllustration } from '../../components/LetterIllustration';
import { HuroofiDatabaseState } from '../../data/database';
import { ARABIC_LETTERS } from '../../data/lettersData';
import { ArabicLetter } from '../../models/types';

interface LettersGalleryViewProps {
  db: HuroofiDatabaseState;
  initialFilter?: 'all' | 'review' | 'mastered';
  onPracticeLetterWithMic: (letterId: number) => void;
  onTraceLetter: (letterId: number) => void;
  onPracticeTashkeel: (letterId: number) => void;
}

export const LettersGalleryView: React.FC<LettersGalleryViewProps> = ({
  db,
  initialFilter = 'all',
  onPracticeLetterWithMic,
  onTraceLetter,
  onPracticeTashkeel,
}) => {
  const [filter, setFilter] = useState<'all' | 'review' | 'mastered'>(
    initialFilter
  );
  const [selectedLetter, setSelectedLetter] = useState<ArabicLetter>(
    ARABIC_LETTERS[0]
  );

  useEffect(() => {
    return () => {
      audioEngine.stopAllSpeech();
    };
  }, []);

  const filteredLetters = useMemo(() => {
    return ARABIC_LETTERS.filter((letter) => {
      const p = db.progress[letter.id];
      if (filter === 'mastered') return Boolean(p?.mastered);
      if (filter === 'review') return Boolean(p && !p.mastered);
      return true;
    });
  }, [db.progress, filter]);

  const handleSelectLetter = (letter: ArabicLetter) => {
    setSelectedLetter(letter);
    audioEngine.playTapSound(db.settings);
    audioEngine.speakLetterAndWord(letter, db.settings);
  };

  const selectedProgress = db.progress[selectedLetter.id];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 lg:h-[calc(100dvh-64px)] flex flex-col justify-between gap-3 lg:overflow-hidden">
      {/* Modern Header + Segmented Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            حروف الهجاء العربية الـ28
          </h1>
          <p className="text-xs sm:text-sm font-bold text-slate-600 mt-0.5">
            اضغط على أي حرف لسماع صوته الطبيعي ومشاهدة صوره وأشكاله مباشرة
          </p>
        </div>

        <div
          role="tablist"
          aria-label="تصفية الحروف"
          className="flex items-center gap-1 p-1 bg-sky-100/80 border border-sky-200/80 rounded-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            onClick={() => setFilter('all')}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-display font-extrabold whitespace-nowrap transition-all cursor-pointer ${
              filter === 'all'
                ? 'bg-white text-sky-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            الكل (28)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'review'}
            onClick={() => setFilter('review')}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-display font-extrabold whitespace-nowrap transition-all cursor-pointer ${
              filter === 'review'
                ? 'bg-white text-amber-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            للمراجعة
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'mastered'}
            onClick={() => setFilter('mastered')}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-display font-extrabold whitespace-nowrap transition-all cursor-pointer ${
              filter === 'mastered'
                ? 'bg-white text-emerald-800 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            المتقنة
          </button>
        </div>
      </div>

      {/* Split-Pane Studio: All 28 Letters + Active Letter Spotlight */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Right Pane (RTL): 28 Letters Grid */}
        <div className="lg:col-span-6 bg-white rounded-[2rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200 p-4 flex flex-col justify-between shadow-sm min-h-0">
          {filteredLetters.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center text-slate-600 font-display font-extrabold text-base p-6">
              لا توجد حروف في هذا التصنيف حالياً — أحسنت!
            </div>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 flex-1 content-center">
              {filteredLetters.map((letter) => {
                const isSelected = letter.id === selectedLetter.id;
                const isMastered = db.progress[letter.id]?.mastered;
                return (
                  <button
                    key={letter.id}
                    type="button"
                    onClick={() => handleSelectLetter(letter)}
                    className={`tactile-push relative min-h-[66px] lg:min-h-[78px] p-1.5 rounded-2xl border-2 border-b-[4px] transition-all flex flex-col items-center justify-center gap-0.5 text-center cursor-pointer ${
                      isSelected
                        ? 'border-sky-500 border-b-sky-600 bg-sky-50 ring-2 ring-sky-200 shadow-xs'
                        : 'border-sky-100 border-b-sky-200 bg-sky-50/40 hover:border-sky-300 hover:bg-white'
                    }`}
                  >
                    {isMastered && (
                      <span
                        className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs"
                        title="حرف متقن"
                      >
                        <Check className="w-2.5 h-2.5" aria-hidden="true" />
                      </span>
                    )}
                    <span
                      className="font-display text-3xl sm:text-4xl font-extrabold leading-none"
                      style={{ color: letter.accentColor }}
                    >
                      {letter.character}
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-700 truncate max-w-full">
                      {letter.letterName}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Left Pane (RTL): Active Letter Detail & Practice Actions */}
        <section className="lg:col-span-6 bg-white rounded-[2rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200 p-5 flex flex-col justify-between gap-3.5 shadow-sm min-h-0">
          {/* Top Visual Row: Letter + Illustration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="flex items-center gap-3.5">
              <div
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-[1.75rem] flex items-center justify-center border-2 border-b-[6px] shrink-0 shadow-xs"
                style={{
                  backgroundColor: selectedLetter.softBgColor,
                  borderColor: selectedLetter.accentColor + '55',
                }}
              >
                <span
                  className="font-display text-6xl sm:text-7xl font-extrabold leading-none"
                  style={{ color: selectedLetter.accentColor }}
                >
                  {selectedLetter.character}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {selectedLetter.letterName}
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-xl bg-sky-50 border border-sky-200 text-xs font-extrabold text-sky-800 tabular-nums">
                  {selectedProgress?.mastered ? 'متقن' : 'قيد التعلم'} ·{' '}
                  {selectedProgress?.correctAnswers ?? 0} صحيحة
                </div>
                <div className="text-base font-extrabold text-slate-800 pt-0.5">
                  {selectedLetter.exampleWord}{' '}
                  <span className="text-xs font-bold text-slate-500">
                    ({selectedLetter.exampleMeaning})
                  </span>
                </div>
              </div>
            </div>

            <LetterIllustration
              letter={selectedLetter}
              className="w-full h-32 sm:h-36"
            />
          </div>

          {/* 3 Positional Forms */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-2.5 rounded-2xl bg-sky-50/50 border-2 border-sky-100 border-b-4 border-b-sky-200">
              <div className="text-[11px] font-extrabold text-slate-500">
                أول الكلمة
              </div>
              <div className="font-display text-2xl font-extrabold text-slate-900 leading-tight mt-0.5">
                {selectedLetter.forms.initial}
              </div>
              <div className="text-xs font-extrabold text-sky-700">
                {selectedLetter.forms.initialWord}
              </div>
            </div>
            <div className="p-2.5 rounded-2xl bg-indigo-50/50 border-2 border-indigo-100 border-b-4 border-b-indigo-200">
              <div className="text-[11px] font-extrabold text-slate-500">
                وسط الكلمة
              </div>
              <div className="font-display text-2xl font-extrabold text-slate-900 leading-tight mt-0.5">
                {selectedLetter.forms.medial}
              </div>
              <div className="text-xs font-extrabold text-indigo-700">
                {selectedLetter.forms.medialWord}
              </div>
            </div>
            <div className="p-2.5 rounded-2xl bg-emerald-50/50 border-2 border-emerald-100 border-b-4 border-b-emerald-200">
              <div className="text-[11px] font-extrabold text-slate-500">
                آخر الكلمة
              </div>
              <div className="font-display text-2xl font-extrabold text-slate-900 leading-tight mt-0.5">
                {selectedLetter.forms.final}
              </div>
              <div className="text-xs font-extrabold text-emerald-700">
                {selectedLetter.forms.finalWord}
              </div>
            </div>
          </div>

          {/* Audio + Practice Action Controls */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakArabic(selectedLetter.letterName, db.settings)
                }
                className="tactile-push min-h-[46px] px-3 py-2 rounded-2xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-200 border-b-4 border-b-sky-300 text-sky-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-sky-700" aria-hidden="true" />
                <span>نطق الحرف</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakArabic(selectedLetter.exampleWord, db.settings)
                }
                className="tactile-push min-h-[46px] px-3 py-2 rounded-2xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-200 border-b-4 border-b-amber-300 text-amber-950 font-display font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Volume2 className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <span>نطق الكلمة</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onPracticeLetterWithMic(selectedLetter.id)}
                className="tactile-push min-h-[48px] px-3 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 text-white font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>تدرّب</span>
              </button>

              <button
                type="button"
                onClick={() => onTraceLetter(selectedLetter.id)}
                className="tactile-push min-h-[48px] px-3 py-2 rounded-2xl bg-purple-600 hover:bg-purple-500 border-2 border-purple-700 border-b-[5px] border-b-purple-800 text-white font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <PenTool className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>ارسم</span>
              </button>

              <button
                type="button"
                onClick={() => onPracticeTashkeel(selectedLetter.id)}
                className="tactile-push min-h-[48px] px-3 py-2 rounded-2xl bg-rose-500 hover:bg-rose-400 border-2 border-rose-600 border-b-[5px] border-b-rose-700 text-white font-display font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs"
              >
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>التشكيل</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
