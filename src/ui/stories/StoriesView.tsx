import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { HuroofiDatabaseState } from '../../data/database';
import { LETTER_STORIES, LetterStory } from '../../data/storiesData';

interface StoriesViewProps {
  db: HuroofiDatabaseState;
  onNavigateHome: () => void;
}

export const StoriesView: React.FC<StoriesViewProps> = ({
  db,
  onNavigateHome,
}) => {
  const [selectedStoryIndex, setSelectedStoryIndex] = useState(0);
  const [activeSentenceId, setActiveSentenceId] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const currentStory: LetterStory =
    LETTER_STORIES[selectedStoryIndex] || LETTER_STORIES[0];
  const childName = db.settings.childName || 'بطلنا';

  useEffect(() => {
    const unsub = audioEngine.subscribeSpeaking((speaking) => {
      setIsSpeaking(speaking);
      if (!speaking) setActiveSentenceId(null);
    });
    return () => {
      unsub();
    };
  }, []);

  const handleReadSentence = (id: string, text: string) => {
    setActiveSentenceId(id);
    audioEngine.playTapSound(db.settings);
    audioEngine.speakArabic(text, db.settings);
  };

  const handleReadFullStory = () => {
    if (isSpeaking && activeSentenceId === 'FULL') {
      audioEngine.stopAllSpeech();
      setActiveSentenceId(null);
      return;
    }
    setActiveSentenceId('FULL');
    audioEngine.playTapSound(db.settings);
    const fullText = `قصة حرف ${currentStory.letterName}: ${currentStory.title}. ${currentStory.sentences.map((s) => s.text).join(' ')}. الحكمة: ${currentStory.moral}`;
    audioEngine.speakArabic(fullText, db.settings);
  };

  const handleSelectStory = (idx: number) => {
    setSelectedStoryIndex(idx);
    setActiveSentenceId(null);
    audioEngine.playTapSound(db.settings);
    audioEngine.speakArabic(`حرف ${LETTER_STORIES[idx].letterName}`, db.settings);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 lg:h-[calc(100dvh-64px)] flex flex-col justify-between gap-3 lg:overflow-hidden">
      {/* Modern Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white border-b-4 border-indigo-700 flex items-center justify-center shadow-sm shrink-0">
            <BookOpen className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
              قصص الحروف التفاعلية
            </h1>
            <p className="text-xs sm:text-sm font-bold text-slate-600">
              اختر حرفاً واستمع إلى قصته القصيرة بصوت طبيعي يا {childName}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            audioEngine.stopAllSpeech();
            onNavigateHome();
          }}
          className="tactile-push min-h-[44px] px-4 py-1.5 rounded-2xl bg-white hover:bg-sky-50 text-slate-800 font-display font-extrabold text-sm border-2 border-sky-200 border-b-4 border-b-sky-300 transition-colors flex items-center gap-2 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 text-sky-600" aria-hidden="true" />
          <span>الرئيسية</span>
        </button>
      </div>

      {/* Split-Pane Storybook Reader (All 28 Letters + Story Page fit in 1 viewport) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Right Column (RTL): All 28 Letters Selector Grid */}
        <aside className="lg:col-span-4 bg-white rounded-[2rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200 p-4 flex flex-col justify-between gap-2.5 shadow-sm min-h-0">
          <div className="flex items-center justify-between shrink-0">
            <span className="font-display text-base font-extrabold text-slate-800">
              اختر قصة الحرف
            </span>
            <span className="px-2.5 py-0.5 rounded-xl bg-sky-100 text-sky-800 text-xs font-extrabold tabular-nums">
              {selectedStoryIndex + 1} / {LETTER_STORIES.length}
            </span>
          </div>

          <div className="grid grid-cols-7 lg:grid-cols-4 gap-2 flex-1 content-center">
            {LETTER_STORIES.map((story, idx) => {
              const isSelected = idx === selectedStoryIndex;
              return (
                <button
                  key={story.letterId}
                  type="button"
                  onClick={() => handleSelectStory(idx)}
                  className={`tactile-push min-h-[46px] lg:min-h-[52px] rounded-2xl font-display font-extrabold flex flex-col items-center justify-center transition-all border-2 border-b-[4px] cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500 text-white border-sky-600 border-b-sky-700 shadow-sm'
                      : 'bg-sky-50/60 text-slate-800 border-sky-100 border-b-sky-200 hover:border-sky-300 hover:bg-sky-50'
                  }`}
                >
                  <span className="text-xl lg:text-2xl leading-none">
                    {story.letter}
                  </span>
                  <span
                    className={`hidden lg:block text-[10px] font-bold mt-0.5 ${
                      isSelected ? 'text-sky-50' : 'text-slate-500'
                    }`}
                  >
                    {story.letterName}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Left Column (RTL): Active Story Page */}
        <section className="lg:col-span-8 bg-white rounded-[2rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200 p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-sm min-h-0">
          {/* Story Title & Listen All Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3.5">
              <div
                className={`w-16 h-16 rounded-[1.35rem] bg-gradient-to-br ${currentStory.themeColor} text-white border-b-4 border-black/20 flex items-center justify-center shadow-sm font-display text-4xl font-extrabold shrink-0`}
              >
                {currentStory.letter}
              </div>
              <div>
                <div className="text-xs font-extrabold text-sky-700">
                  حرف {currentStory.letterName}
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                  {currentStory.title}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReadFullStory}
              className={`tactile-push min-h-[48px] px-5 py-2 rounded-2xl border-2 border-b-[5px] text-white font-display text-sm sm:text-base font-extrabold flex items-center gap-2.5 transition-all cursor-pointer shrink-0 shadow-sm ${
                isSpeaking && activeSentenceId === 'FULL'
                  ? 'bg-rose-500 border-rose-600 border-b-rose-700'
                  : 'bg-sky-500 hover:bg-sky-400 border-sky-600 border-b-sky-700'
              }`}
            >
              {isSpeaking && activeSentenceId === 'FULL' ? (
                <>
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>إيقاف القراءة</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-5 h-5" aria-hidden="true" />
                  <span>استمع للقصة كاملة</span>
                </>
              )}
            </button>
          </div>

          {/* 3 Interactive Sentences */}
          <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5">
            {currentStory.sentences.map((sentence, sIdx) => {
              const isRowActive = isSpeaking && activeSentenceId === sentence.id;
              return (
                <button
                  key={sentence.id}
                  type="button"
                  onClick={() =>
                    handleReadSentence(sentence.id, sentence.audioPrompt)
                  }
                  className={`tactile-push w-full p-3.5 sm:p-4 rounded-2xl border-2 border-b-[5px] transition-all flex items-center justify-between gap-3 text-right cursor-pointer group ${
                    isRowActive
                      ? 'bg-sky-50 border-sky-400 border-b-sky-500'
                      : 'bg-sky-50/40 hover:bg-sky-50 border-sky-100 border-b-sky-200 hover:border-sky-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-sky-500 text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0 tabular-nums shadow-xs">
                      {sIdx + 1}
                    </span>
                    <p className="text-base sm:text-xl font-display font-extrabold text-slate-800 leading-snug">
                      {sentence.text}
                    </p>
                  </div>

                  <span
                    className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center shrink-0 transition-colors ${
                      isRowActive
                        ? 'bg-sky-500 border-sky-600 text-white'
                        : 'bg-white border-sky-200 group-hover:border-sky-400 text-sky-600'
                    }`}
                  >
                    {isRowActive ? (
                      <span className="flex items-end gap-0.5 h-3.5" aria-hidden="true">
                        <span className="w-1 bg-white rounded-full huroofi-wave-bar" />
                        <span
                          className="w-1 bg-white rounded-full huroofi-wave-bar"
                          style={{ animationDelay: '0.15s' }}
                        />
                        <span
                          className="w-1 bg-white rounded-full huroofi-wave-bar"
                          style={{ animationDelay: '0.3s' }}
                        />
                      </span>
                    ) : (
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Moral + Prev/Next Story Controls */}
          <div className="space-y-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-amber-50 border-2 border-amber-200 border-b-4 border-b-amber-300 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="font-display text-sm sm:text-base font-bold text-amber-950">
                <span className="font-extrabold">حكمة القصة: </span>
                {currentStory.moral}
              </p>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (selectedStoryIndex > 0) {
                    handleSelectStory(selectedStoryIndex - 1);
                  }
                }}
                disabled={selectedStoryIndex === 0}
                className={`tactile-push min-h-[44px] px-4 py-1.5 rounded-2xl font-display text-sm font-extrabold border-2 border-b-4 flex items-center gap-1.5 transition-all ${
                  selectedStoryIndex === 0
                    ? 'opacity-40 bg-slate-100 border-slate-200 border-b-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-white border-sky-200 border-b-sky-300 text-slate-800 hover:bg-sky-50 cursor-pointer'
                }`}
              >
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
                <span>القصة السابقة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (selectedStoryIndex < LETTER_STORIES.length - 1) {
                    handleSelectStory(selectedStoryIndex + 1);
                  }
                }}
                disabled={selectedStoryIndex === LETTER_STORIES.length - 1}
                className={`tactile-push min-h-[44px] px-5 py-1.5 rounded-2xl font-display text-sm font-extrabold border-2 border-b-4 flex items-center gap-1.5 transition-all ${
                  selectedStoryIndex === LETTER_STORIES.length - 1
                    ? 'opacity-40 bg-slate-100 border-slate-200 border-b-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-emerald-500 border-emerald-600 border-b-emerald-700 text-white hover:bg-emerald-400 cursor-pointer'
                }`}
              >
                <span>القصة التالية</span>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
