import React, { useMemo, useState } from 'react';
import {
  Clock,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Volume2,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { HuroofiDatabaseState } from '../../data/database';
import { ARABIC_LETTERS, EDUCATIONAL_LEVELS } from '../../data/lettersData';
import { AppSettings } from '../../models/types';

interface ParentDashboardViewProps {
  db: HuroofiDatabaseState;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onResetProgress: () => void;
  onPracticeReviewLetters: () => void;
  onJumpToLetter: (letterId: number) => void;
}

export const ParentDashboardView: React.FC<ParentDashboardViewProps> = ({
  db,
  onUpdateSettings,
  onResetProgress,
  onPracticeReviewLetters,
  onJumpToLetter,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [challenge] = useState(() => ({
    a: Math.floor(Math.random() * 6) + 5,
    b: Math.floor(Math.random() * 6) + 4,
  }));
  const [gateInput, setGateInput] = useState('');
  const [gateError, setGateError] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const stats = useMemo(() => {
    const progressValues = Object.values(db.progress);
    const masteredCount = progressValues.filter((p) => p.mastered).length;
    const totalCorrect = progressValues.reduce(
      (sum, p) => sum + p.correctAnswers,
      0
    );
    const totalAttempts = progressValues.reduce(
      (sum, p) => sum + p.attempts,
      0
    );
    const lettersNeedingReview = ARABIC_LETTERS.filter((letter) => {
      const p = db.progress[letter.id];
      return p && p.attempts > 0 && !p.mastered;
    });
    const minutesSpent = Math.max(
      1,
      Math.round(db.totalLearningSeconds / 60)
    );
    return {
      masteredCount,
      totalCorrect,
      totalAttempts,
      lettersNeedingReview,
      minutesSpent,
    };
  }, [db.progress, db.totalLearningSeconds]);

  const handleGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parseInt(gateInput.trim(), 10) === challenge.a + challenge.b) {
      setUnlocked(true);
      setGateError(false);
    } else {
      setGateError(true);
    }
  };

  if (!unlocked) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <form
          onSubmit={handleGateSubmit}
          className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5 text-center"
        >
          <div className="w-14 h-14 rounded-2xl bg-violet-100 text-violet-800 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              بوابة ولي الأمر
            </h1>
            <p className="text-sm text-slate-600">
              للدخول إلى تقارير التقدم والإعدادات، يرجى حل المسألة البسيطة:
            </p>
          </div>
          <div className="font-display text-3xl font-extrabold text-violet-800 bg-violet-50 rounded-2xl py-3 tabular-nums">
            {challenge.a} + {challenge.b} = ؟
          </div>
          <input
            type="number"
            inputMode="numeric"
            value={gateInput}
            onChange={(e) => setGateInput(e.target.value)}
            placeholder="أدخل الناتج"
            className="w-full min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 text-center text-lg font-bold focus:outline-2 focus:outline-violet-600"
            autoFocus
          />
          {gateError && (
            <p className="text-xs font-bold text-rose-600">
              الناتج غير صحيح، حاول مرة أخرى.
            </p>
          )}
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-violet-700 hover:bg-violet-800 text-white font-display font-bold text-base"
          >
            دخول ولي الأمر
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            لوحة متابعة ولي الأمر
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            تقارير تعلم الطفل محلية بالكامل ولا تُرسل لأي خوادم خارجية.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUnlocked(false)}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-bold text-slate-700"
        >
          قفل البوابة
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-bold text-slate-500">الحروف المتقنة</div>
          <div className="font-display text-3xl font-extrabold text-violet-900 mt-1 tabular-nums">
            {stats.masteredCount} / 28
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-bold text-slate-500">الإجابات الصحيحة</div>
          <div className="font-display text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {stats.totalCorrect}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-bold text-slate-500">حروف تحتاج مراجعة</div>
          <div className="font-display text-3xl font-extrabold text-amber-700 mt-1 tabular-nums">
            {stats.lettersNeedingReview.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-bold text-slate-500">وقت التعلم التقديري</div>
          <div className="font-display text-3xl font-extrabold text-sky-700 mt-1 tabular-nums">
            {stats.minutesSpent} دقيقة
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-amber-200 p-5">
          <div className="text-xs font-bold text-amber-700">نجوم الرياضيات</div>
          <div className="font-display text-3xl font-extrabold text-amber-700 mt-1 tabular-nums">
            {db.mathStars}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-violet-200 p-5">
          <div className="text-xs font-bold text-violet-700">تمارين الحساب المكتملة</div>
          <div className="font-display text-3xl font-extrabold text-violet-700 mt-1 tabular-nums">
            {db.mathExercisesCompleted}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Letters Needing Review + Level Progress */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                حروف تحتاج إلى مراجعة
              </h2>
              {stats.lettersNeedingReview.length > 0 && (
                <button
                  type="button"
                  onClick={onPracticeReviewLetters}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs sm:text-sm"
                >
                  بدء جلسة مراجعة
                </button>
              )}
            </div>

            {stats.lettersNeedingReview.length === 0 ? (
              <p className="text-sm text-slate-600">
                لا توجد حروف متعثرة حالياً. سيظهر هنا أي حرف يحاول الطفل فيه عدة مرات قبل إتقانه.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {stats.lettersNeedingReview.map((l) => (
                  <div
                    key={l.id}
                    className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-bold text-sm"
                  >
                    {l.character} ({l.letterName})
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              تقدم المستويات التعليمية
            </h2>
            <div className="space-y-3">
              {EDUCATIONAL_LEVELS.map((lvl) => {
                const open =
                  db.settings.unlockAllLevelsByParent ||
                  stats.masteredCount >= lvl.requiredMasteredCount;
                return (
                  <div
                    key={lvl.id}
                    className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0"
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900">
                        {lvl.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        {lvl.subtitle}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold ${
                        open ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {open ? 'مفتوح' : `يتطلب ${lvl.requiredMasteredCount} حرفاً`}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Session History */}
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-slate-500" aria-hidden="true" />
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                سجل الجلسات الأخيرة
              </h2>
            </div>
            {db.sessions.length === 0 ? (
              <p className="text-sm text-slate-600">
                لم تكتمل جلسات تعلم صوتية بعد. سيتم تسجيل كل جلسة تلقائياً عند إنهائها.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {db.sessions.slice(0, 8).map((s) => (
                  <div
                    key={s.id}
                    className="py-3 flex items-center justify-between text-sm tabular-nums"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{s.mode}</span>
                      <span className="text-xs text-slate-500 mr-2">
                        {new Date(s.completedAt).toLocaleString('ar-SA')}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-slate-700">
                      صحيح: {s.correctCount} · محاولات أخرى: {s.incorrectCount}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Settings & Privacy Policy */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Volume2 className="w-5 h-5 text-violet-700" aria-hidden="true" />
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                إعدادات الصوت والتعلم
              </h2>
            </div>

            <div className="space-y-1.5 pb-2 border-b border-slate-100">
              <label className="text-sm font-bold text-slate-800 block">
                اسم الطفل الحالي (ينادى به في الألعاب):
              </label>
              <input
                type="text"
                value={db.settings.childName || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const arabicOnlyRegex = /^[\u0600-\u06FF\s]*$/;
                  if (arabicOnlyRegex.test(val)) {
                    onUpdateSettings({ childName: val, isChildSetupDone: true });
                  }
                }}
                placeholder="مثال: محمد، فاطمة، رتيل"
                className="w-full px-4 py-2 rounded-xl border-2 border-slate-200 focus:border-violet-500 font-bold text-base text-slate-900"
              />
            </div>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm font-bold text-slate-800">
                تفعيل الصوت والنطق الآلي
              </span>
              <input
                type="checkbox"
                checked={db.settings.soundEnabled}
                onChange={(e) =>
                  onUpdateSettings({ soundEnabled: e.target.checked })
                }
                className="w-5 h-5 accent-violet-700"
              />
            </label>

            <div className="space-y-1.5">
              <div className="flex justify-between text-sm font-bold text-slate-700 tabular-nums">
                <span>سرعة النطق</span>
                <span>{db.settings.speechSpeed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min="0.65"
                max="1.15"
                step="0.05"
                value={db.settings.speechSpeed}
                onChange={(e) =>
                  onUpdateSettings({ speechSpeed: parseFloat(e.target.value) })
                }
                className="w-full accent-violet-700"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-sm font-bold text-slate-700 tabular-nums">
                <span>مستوى الصوت</span>
                <span>{Math.round(db.settings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.2"
                max="1"
                step="0.1"
                value={db.settings.volume}
                onChange={(e) =>
                  onUpdateSettings({ volume: parseFloat(e.target.value) })
                }
                className="w-full accent-violet-700"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-sm font-bold text-slate-700 tabular-nums">
                <span>الحد اليومي المقترح للاستخدام</span>
                <span>{db.settings.dailyLearningLimitMinutes} دقيقة</span>
              </div>
              <input
                type="range"
                min="10"
                max="60"
                step="5"
                value={db.settings.dailyLearningLimitMinutes}
                onChange={(e) =>
                  onUpdateSettings({
                    dailyLearningLimitMinutes: parseInt(e.target.value, 10),
                  })
                }
                className="w-full accent-violet-700"
              />
            </div>

            <label className="flex items-center justify-between gap-3 cursor-pointer pt-2 border-t border-slate-100">
              <span className="text-sm font-bold text-slate-800">
                فتح جميع المستويات يدوياً للطفل
              </span>
              <input
                type="checkbox"
                checked={db.settings.unlockAllLevelsByParent}
                onChange={(e) =>
                  onUpdateSettings({
                    unlockAllLevelsByParent: e.target.checked,
                  })
                }
                className="w-5 h-5 accent-violet-700"
              />
            </label>

            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="text-sm font-bold text-slate-800">
                تحديد أو تخطي الحرف الحالي للطفل:
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {ARABIC_LETTERS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onJumpToLetter(l.id)}
                    title={`الانتقال إلى حرف ${l.letterName}`}
                    className={`min-h-[38px] rounded-lg border text-base font-display font-bold transition-colors ${
                      db.progress[l.id]?.mastered
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-violet-50 hover:border-violet-300'
                    }`}
                  >
                    {l.character}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                audioEngine.speakArabic(
                  'أهلاً بكم في حروفي الذكية',
                  db.settings
                )
              }
              className="w-full min-h-[44px] rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-900 font-bold text-sm border border-sky-200"
            >
              اختبار الصوت الآن
            </button>

            <div className="pt-3 border-t border-slate-100">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="w-full min-h-[44px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-sm flex items-center justify-center gap-2 border border-rose-200"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>إعادة ضبط التقدم</span>
                </button>
              ) : (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-center">
                  <p className="text-xs font-bold text-rose-900">
                    هل أنت متأكد من مسح النجوم والأوسمة والتقدم المحلي؟
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetProgress();
                        setConfirmReset(false);
                      }}
                      className="flex-1 min-h-[38px] rounded-lg bg-rose-600 text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>نعم، امسح</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="flex-1 min-h-[38px] rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold"
                    >
                      تراجع
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Privacy Policy & Child Safety */}
          <section className="bg-emerald-50/60 rounded-3xl border border-emerald-200 p-6 space-y-3">
            <div className="flex items-center gap-2 text-emerald-900">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-display text-lg font-extrabold">
                سياسة الخصوصية وأمان الأطفال
              </h2>
            </div>
            <ul className="text-xs sm:text-sm text-emerald-950 space-y-2 leading-relaxed list-disc pr-5">
              <li>لا يتطلب التطبيق إنشاء حساب مستخدم ولا يجمع أسماء أو بيانات شخصية للأطفال.</li>
              <li>لا يحتوي التطبيق على إعلانات ولا روابط خارجية أو محادثات.</li>
              <li>لا يتم حفظ أو تخزين التسجيلات الصوتية للطفل إطلاقاً على الجهاز أو الخادم.</li>
              <li>عند الضغط على الميكروفون، يُعالج الصوت لحظياً لتحويل النطق إلى نص فقط ثم يُحذف فوراً.</li>
              <li>تُحفظ جميع النجوم وتقدم الحروف محلياً داخل متصفح الجهاز فقط.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
