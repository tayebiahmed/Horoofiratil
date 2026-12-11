import React, { useState } from 'react';
import { Award, Flame, Lock, Sparkles, Star } from 'lucide-react';
import { HuroofiDatabaseState } from '../../data/database';
import { ARABIC_LETTERS, EDUCATIONAL_LEVELS } from '../../data/lettersData';

interface AchievementsViewProps {
  db: HuroofiDatabaseState;
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({ db }) => {
  const [trophyImgFailed, setTrophyImgFailed] = useState(false);

  const masteredCount = Object.values(db.progress).filter(
    (p) => p.mastered
  ).length;
  const unlockedBadges = db.achievements.filter((a) => a.unlockedAt !== null);

  const currentLevel =
    [...EDUCATIONAL_LEVELS]
      .reverse()
      .find((lvl) => masteredCount >= lvl.requiredMasteredCount) ||
    EDUCATIONAL_LEVELS[0];

  const completionPercent = Math.round(
    (masteredCount / ARABIC_LETTERS.length) * 100
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 lg:h-[calc(100dvh-64px)] flex flex-col justify-between gap-3.5 lg:overflow-hidden">
      {/* Compact Summary Header Card */}
      <section className="bg-white rounded-[2rem] border-2 border-sky-100 border-b-[6px] border-b-sky-200 p-5 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-5 items-center shrink-0">
        <div className="lg:col-span-2 flex justify-center">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[1.5rem] overflow-hidden border-2 border-amber-300 border-b-4 bg-amber-50 flex items-center justify-center shadow-xs">
            {!trophyImgFailed ? (
              <img
                src="/src/assets/images/badge_trophy_star_1796903258413.jpg"
                alt="وسام النجوم والإنجازات"
                referrerPolicy="no-referrer"
                onError={() => setTrophyImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Star className="w-12 h-12 text-amber-500" aria-hidden="true" />
            )}
          </div>
        </div>

        <div className="lg:col-span-10 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              لوحة النجوم والإنجازات
            </h1>
            <p className="text-xs sm:text-sm font-bold text-slate-500">
              كل إجابة صحيحة تمنحك نجمة مضيئة، ولا نخسر أي نقاط عند المحاولة
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="px-4 py-3 rounded-2xl bg-amber-50 border-2 border-amber-200 border-b-4 border-b-amber-300">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800">
                <Star className="w-3.5 h-3.5 fill-amber-400" aria-hidden="true" />
                <span>النجوم</span>
              </div>
              <div className="font-display text-2xl font-extrabold text-amber-950 mt-0.5 tabular-nums">
                {db.stars}
              </div>
            </div>

            <div className="px-4 py-3 rounded-2xl bg-sky-50 border-2 border-sky-200 border-b-4 border-b-sky-300">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-800">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>الحروف المتقنة</span>
              </div>
              <div className="font-display text-2xl font-extrabold text-sky-950 mt-0.5 tabular-nums">
                {masteredCount} / 28
              </div>
            </div>

            <div className="px-4 py-3 rounded-2xl bg-orange-50 border-2 border-orange-200 border-b-4 border-b-orange-300">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-orange-800">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>سلسلة التعلم</span>
              </div>
              <div className="font-display text-2xl font-extrabold text-orange-950 mt-0.5 tabular-nums">
                {db.streakDays} يوم
              </div>
            </div>

            <div className="px-4 py-3 rounded-2xl bg-emerald-50 border-2 border-emerald-200 border-b-4 border-b-emerald-300">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>الأوسمة</span>
              </div>
              <div className="font-display text-2xl font-extrabold text-emerald-950 mt-0.5 tabular-nums">
                {unlockedBadges.length} / {db.achievements.length}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-700 tabular-nums">
              <span>{currentLevel.title}</span>
              <span className="text-emerald-700">{completionPercent}%</span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-sky-50 border border-sky-200 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-sky-500 transition-all duration-300"
                style={{ width: `${Math.max(4, completionPercent)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Badges Grid fitting single screen */}
      <section className="flex-1 min-h-0 flex flex-col gap-2.5">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 shrink-0">
          أوسمة الإنجاز
        </h2>

        <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {db.achievements.map((badge) => {
            const unlocked = badge.unlockedAt !== null;
            return (
              <div
                key={badge.id}
                className={`rounded-[1.5rem] border-2 border-b-[5px] p-4 flex items-center gap-3.5 transition-colors shadow-xs ${
                  unlocked
                    ? 'bg-amber-50/90 border-amber-300 border-b-amber-400'
                    : 'bg-white border-sky-100 border-b-sky-200 opacity-85'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl shrink-0 flex items-center justify-center shadow-xs ${
                    unlocked
                      ? 'bg-amber-400 text-amber-950 border-b-3 border-amber-500'
                      : 'bg-sky-50 text-sky-400 border border-sky-100'
                  }`}
                >
                  {unlocked ? (
                    <Award className="w-6 h-6" aria-hidden="true" />
                  ) : (
                    <Lock className="w-5 h-5" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="font-display text-base font-extrabold text-slate-900 truncate">
                    {badge.title}
                  </div>
                  <p className="text-xs font-bold text-slate-600 line-clamp-2">
                    {badge.description}
                  </p>
                  <div className="text-[11px] font-extrabold text-slate-500 pt-0.5">
                    {unlocked
                      ? `مفتوح منذ ${new Date(
                          badge.unlockedAt!
                        ).toLocaleDateString('ar-SA')}`
                      : `الشرط: ${badge.requirementLabel}`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
