import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Layers,
  Mic,
  PenTool,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { HuroofiDatabaseState } from '../../data/database';
import { ARABIC_LETTERS, WELCOME_MESSAGES } from '../../data/lettersData';
import { AppView } from '../../models/types';
import mascotAvatar from '../../assets/images/mascot_avatar_modern_1797002548767.jpg';
import heroStudio from '../../assets/images/hero_studio_companion_1797002546863.jpg';

interface HomeViewProps {
  db: HuroofiDatabaseState;
  onNavigate: (view: AppView) => void;
  onOpenNameSetup?: () => void;
  onStartLetterLesson: (letterId: number) => void;
  onStartTraceLesson: (letterId: number) => void;
  onStartTashkeelLesson: (letterId: number) => void;
  onStartWordSplittingLesson: (letterId: number) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  db,
  onNavigate,
  onOpenNameSetup,
  onStartLetterLesson,
  onStartTraceLesson,
  onStartTashkeelLesson,
  onStartWordSplittingLesson,
}) => {
  const [mascotImgFailed, setMascotImgFailed] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [welcomeIndex] = useState(
    () => Math.floor(Math.random() * WELCOME_MESSAGES.length)
  );

  useEffect(() => {
    return audioEngine.subscribeSpeaking(setIsSpeaking);
  }, []);

  const masteredCount = useMemo(
    () => Object.values(db.progress).filter((p) => p.mastered).length,
    [db.progress]
  );

  const defaultTargetIndex = useMemo(() => {
    const idx = ARABIC_LETTERS.findIndex((l) => !db.progress[l.id]?.mastered);
    return idx >= 0 ? idx : 0;
  }, [db.progress]);

  const [spotlightIndex, setSpotlightIndex] = useState(defaultTargetIndex);
  const spotlightLetter =
    ARABIC_LETTERS[spotlightIndex] || ARABIC_LETTERS[0];

  const progressPercent = Math.round(
    (masteredCount / ARABIC_LETTERS.length) * 100
  );
  const welcomeText = WELCOME_MESSAGES[welcomeIndex];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 lg:h-[calc(100dvh-64px)] flex flex-col justify-between gap-4 lg:overflow-hidden">
      {/* Main Interactive Bento Stage */}
      <section className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Right Column (RTL): Companion Greeting + Primary Play Portals */}
        <div className="lg:col-span-7 bg-white rounded-[2rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200/90 p-5 sm:p-7 flex flex-col justify-between gap-4 shadow-sm">
          {/* Interactive Companion Header */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() =>
                audioEngine.speakArabic(
                  `أهلاً بك يا ${db.settings.childName}! هيا نتعلم حرف ${spotlightLetter.letterName}`,
                  db.settings
                )
              }
              title="اضغط لسماع المرشد حكيم"
              className={`relative w-18 h-18 sm:w-22 sm:h-22 rounded-3xl overflow-hidden border-2 shrink-0 flex items-center justify-center bg-sky-50 cursor-pointer tactile-push ${
                isSpeaking
                  ? 'border-sky-500 ring-4 ring-sky-200'
                  : 'border-sky-200 hover:border-sky-400'
              }`}
            >
              {!mascotImgFailed ? (
                <img
                  src={mascotAvatar}
                  alt="المرشد حكيم"
                  referrerPolicy="no-referrer"
                  onError={() => setMascotImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-3xl font-extrabold text-sky-700">
                  {spotlightLetter.character}
                </span>
              )}
            </button>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                  أهلاً بك يا {db.settings.childName}
                </h1>
                {onOpenNameSetup && (
                  <button
                    type="button"
                    onClick={onOpenNameSetup}
                    className="text-xs font-extrabold text-sky-600 hover:text-sky-800 underline underline-offset-4 cursor-pointer"
                  >
                    تغيير الاسم
                  </button>
                )}
              </div>
              <p className="text-sm sm:text-base font-medium text-slate-600">
                {welcomeText}
              </p>
              <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm font-extrabold text-slate-500 tabular-nums pt-0.5">
                <span className="text-emerald-600">
                  {masteredCount} / 28 حرفاً متقناً
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-600 inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                  {db.stars} نجمة
                </span>
                <span aria-hidden="true">·</span>
                <span>{db.streakDays} يوم متواصل</span>
              </div>
            </div>
          </div>

          {/* Modern Segmented Mastery Track */}
          <div className="bg-sky-50/70 rounded-2xl border border-sky-100 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-700 tabular-nums">
              <span>تقدمك في مغامرة الحروف</span>
              <span className="text-sky-700">{progressPercent}%</span>
            </div>
            <div className="w-full h-3 rounded-full bg-white border border-sky-100 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all duration-300"
                style={{ width: `${Math.max(5, progressPercent)}%` }}
              />
            </div>
          </div>

          {/* Two Vibrant 3D Tactile Primary Portals */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => {
                audioEngine.playTapSound(db.settings);
                onStartLetterLesson(spotlightLetter.id);
              }}
              className="min-h-[126px] p-5 rounded-3xl bg-gradient-to-b from-emerald-400 to-emerald-500 hover:from-emerald-400 hover:to-emerald-600 border-2 border-emerald-600 border-b-[7px] border-b-emerald-700 text-white flex items-center justify-between gap-3 text-right cursor-pointer tactile-push shadow-sm"
            >
              <div className="space-y-1">
                <div className="font-display text-2xl sm:text-3xl font-extrabold">
                  ابدأ التعلم
                </div>
                <p className="text-sm font-bold text-emerald-50">
                  انطق حرف ({spotlightLetter.character}) بالميكروفون
                </p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white/25 flex items-center justify-center shrink-0">
                <Mic className="w-7 h-7" aria-hidden="true" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                audioEngine.playTapSound(db.settings);
                onNavigate('games');
              }}
              className="min-h-[126px] p-5 rounded-3xl bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-600 border-2 border-amber-600 border-b-[7px] border-b-amber-700 text-white flex items-center justify-between gap-3 text-right cursor-pointer tactile-push shadow-sm"
            >
              <div className="space-y-1">
                <div className="font-display text-2xl sm:text-3xl font-extrabold">
                  الألعاب الذكية
                </div>
                <p className="text-sm font-bold text-amber-50">
                  العب واسمع واختبر ذكاءك
                </p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-white/25 flex items-center justify-center shrink-0">
                <Gamepad2 className="w-7 h-7" aria-hidden="true" />
              </div>
            </button>
          </div>
        </div>

        {/* Left Column (RTL): Interactive World Art + Tappable Letter Spotlight */}
        <div className="lg:col-span-5 relative rounded-[2rem] overflow-hidden border-2 border-sky-200 border-b-[6px] border-b-sky-300 bg-sky-100 min-h-[250px] lg:h-full shadow-sm flex flex-col justify-between">
          {!heroImgFailed ? (
            <img
              src={heroStudio}
              alt="عالم حروفي الذكية"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-sky-200 via-emerald-100 to-amber-100" />
          )}

          {/* Contrast Scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/20 to-slate-950/20" />

          {/* Top Interactive Letter Switcher */}
          <div className="relative z-10 p-4 flex items-center justify-between">
            <span className="text-xs font-extrabold text-white/95 bg-slate-950/45 backdrop-blur-md px-3 py-1.5 rounded-xl">
              حرف اليوم التفاعلي
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="الحرف السابق"
                onClick={() => {
                  const prev =
                    (spotlightIndex - 1 + ARABIC_LETTERS.length) %
                    ARABIC_LETTERS.length;
                  setSpotlightIndex(prev);
                  audioEngine.speakLetterAndWord(
                    ARABIC_LETTERS[prev],
                    db.settings
                  );
                }}
                className="w-9 h-9 rounded-xl bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow-xs cursor-pointer tactile-push"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="الحرف التالي"
                onClick={() => {
                  const next = (spotlightIndex + 1) % ARABIC_LETTERS.length;
                  setSpotlightIndex(next);
                  audioEngine.speakLetterAndWord(
                    ARABIC_LETTERS[next],
                    db.settings
                  );
                }}
                className="w-9 h-9 rounded-xl bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow-xs cursor-pointer tactile-push"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Bottom Interactive Letter Tile + Unified Sound */}
          <div className="relative z-10 p-5 flex items-end justify-between gap-4 text-white">
            <button
              type="button"
              onClick={() =>
                audioEngine.speakLetterAndWord(spotlightLetter, db.settings)
              }
              className="flex items-center gap-3.5 text-right cursor-pointer group"
            >
              <div
                className="w-16 h-16 rounded-2xl border-2 border-white/80 flex items-center justify-center font-display text-4xl font-extrabold shadow-md transition-transform group-hover:scale-105"
                style={{
                  backgroundColor: spotlightLetter.softBgColor,
                  color: spotlightLetter.accentColor,
                }}
              >
                {spotlightLetter.character}
              </div>
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold">
                  {spotlightLetter.letterName}
                </div>
                <div className="text-sm font-bold text-sky-100">
                  {spotlightLetter.exampleWord} — {spotlightLetter.exampleMeaning}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                audioEngine.speakLetterAndWord(spotlightLetter, db.settings)
              }
              className="min-h-[46px] px-5 py-2 rounded-2xl bg-sky-500 hover:bg-sky-400 border-b-4 border-sky-700 text-white font-display font-extrabold text-sm flex items-center gap-2 shrink-0 shadow-md cursor-pointer tactile-push"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>اسمع</span>
            </button>
          </div>
        </div>
      </section>

      {/* Bottom 4 Color-Coded Tactile Activity Studios */}
      <section
        aria-label="الأنشطة التفاعلية"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 shrink-0"
      >
        <button
          type="button"
          onClick={() => {
            audioEngine.playTapSound(db.settings);
            onStartTraceLesson(spotlightLetter.id);
          }}
          className="min-h-[82px] px-4 py-3 rounded-2xl bg-purple-50 hover:bg-purple-100/90 border-2 border-purple-200 border-b-[5px] border-b-purple-300 text-slate-900 flex items-center gap-3.5 text-right cursor-pointer tactile-push"
        >
          <div className="w-11 h-11 rounded-2xl bg-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <PenTool className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base sm:text-lg font-extrabold text-purple-950 truncate">
              ارسم الحرف
            </div>
            <div className="text-xs font-bold text-purple-700 truncate">
              تتبع الكتابة والنقاط
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.playTapSound(db.settings);
            onStartTashkeelLesson(spotlightLetter.id);
          }}
          className="min-h-[82px] px-4 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100/90 border-2 border-rose-200 border-b-[5px] border-b-rose-300 text-slate-900 flex items-center gap-3.5 text-right cursor-pointer tactile-push"
        >
          <div className="w-11 h-11 rounded-2xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base sm:text-lg font-extrabold text-rose-950 truncate">
              التشكيل والمدود
            </div>
            <div className="text-xs font-bold text-rose-700 truncate">
              الفتحة والضمة والكسرة
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.playTapSound(db.settings);
            onStartWordSplittingLesson(spotlightLetter.id);
          }}
          className="min-h-[82px] px-4 py-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100/90 border-2 border-indigo-200 border-b-[5px] border-b-indigo-300 text-slate-900 flex items-center gap-3.5 text-right cursor-pointer tactile-push"
        >
          <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Layers className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base sm:text-lg font-extrabold text-indigo-950 truncate">
              تقطيع الكلمات
            </div>
            <div className="text-xs font-bold text-indigo-700 truncate">
              تركيب الحروف بوضوح
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            audioEngine.playTapSound(db.settings);
            onNavigate('stories');
          }}
          className="min-h-[82px] px-4 py-3 rounded-2xl bg-sky-50 hover:bg-sky-100/90 border-2 border-sky-200 border-b-[5px] border-b-sky-300 text-slate-900 flex items-center gap-3.5 text-right cursor-pointer tactile-push"
        >
          <div className="w-11 h-11 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-base sm:text-lg font-extrabold text-sky-950 truncate">
              قصص الحروف
            </div>
            <div className="text-xs font-bold text-sky-700 truncate">
              28 قصة صوتية قصيرة
            </div>
          </div>
        </button>
      </section>

      <button
        type="button"
        onClick={() => onNavigate('math')}
        className="w-full rounded-3xl p-4 sm:p-5 bg-gradient-to-l from-amber-400 via-orange-400 to-rose-400 border-2 border-amber-500 border-b-[6px] border-b-orange-600 text-white flex items-center justify-between gap-4 text-right shadow-sm tactile-push"
      >
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 rounded-2xl bg-white/25 flex items-center justify-center text-3xl">🧮</span>
          <div>
            <div className="font-display text-xl font-black">مغامرة الأرقام والحساب</div>
            <div className="text-sm font-bold text-white/90">خشيبات خشبية، معداد، جمع وطرح وألعاب حسابية</div>
          </div>
        </div>
        <ChevronLeft className="w-6 h-6 shrink-0" />
      </button>
    </div>
  );
};
