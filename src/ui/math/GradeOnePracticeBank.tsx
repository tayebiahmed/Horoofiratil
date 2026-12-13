import React, { useMemo, useState } from 'react';
import { BookOpen, Volume2, Sparkles, CheckCircle2, RefreshCw } from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { CelebrationOverlay } from '../../components/CelebrationOverlay';
import type { AppSettings } from '../../models/types';

type Skill = 'compare' | 'sequence' | 'shapes' | 'story' | 'beforeAfter' | 'count' | 'space';
type Question = { prompt: string; spoken: string; options: string[]; answer: string; hint: string; emoji: string };

const makeQuestion = (skill: Skill, seed: number): Question => {
  const n = (seed * 7 + 4) % 10 + 1;
  if (skill === 'compare') {
    const a = (seed * 3 + 4) % 11;
    let b = (seed * 5 + 2) % 11;
    if (a === b) b = b === 10 ? 9 : b + 1;
    const bigger = Math.max(a, b);
    const smaller = Math.min(a, b);
    const askBigger = seed % 2 === 0;
    const answer = String(askBigger ? bigger : smaller);
    return { prompt: askBigger ? 'اختر العدد الأكبر' : 'اختر العدد الأصغر', spoken: (askBigger ? 'اختر العدد الأكبر من ' : 'اختر العدد الأصغر من ') + a + ' و ' + b, options: [...new Set([String(a), String(b), String(bigger === 11 ? smaller - 1 : bigger + 1)])], answer, hint: a + (a > b ? ' أكبر من ' : a < b ? ' أصغر من ' : ' يساوي ') + b, emoji: '⚖️' };
  }
  if (skill === 'sequence') {
    const start = seed % 2 === 0 ? (seed % 6) : (seed % 5) + 10;
    const step = seed % 3 === 0 ? 2 : 1;
    const missing = start + step * 2;
    return { prompt: 'ما العدد الناقص؟', spoken: 'أكمل السلسلة: ' + start + '، ' + (start + step) + '، ؟، ' + (start + step * 3), options: [String(missing), String(missing + 1), String(Math.max(0, missing - 1))], answer: String(missing), hint: 'نزيد ' + step + ' في كل مرة.', emoji: '🔢' };
  }
  if (skill === 'shapes') {
    const shapes = [{ name: 'الدائرة', emoji: '🔴' }, { name: 'المثلث', emoji: '🔺' }, { name: 'المربع', emoji: '🟦' }, { name: 'المستطيل', emoji: '▭' }];
    const target = shapes[seed % shapes.length];
    return { prompt: 'اختر اسم هذا الشكل', spoken: 'ما اسم هذا الشكل؟', options: [...shapes.slice(seed % shapes.length), ...shapes.slice(0, seed % shapes.length)].map(s => s.name), answer: target.name, hint: target.name === 'الدائرة' ? 'الدائرة ليس لها زوايا.' : target.name === 'المثلث' ? 'للمثلث ثلاثة أضلاع.' : target.name === 'المربع' ? 'للمربع أربعة أضلاع متساوية.' : 'للمستطيل أربعة أضلاع، كل ضلعين متقابلين متساويان.', emoji: target.emoji };
  }
  if (skill === 'count') {
    const count = (seed % 7) + 3;
    return { prompt: 'كم تفاحة في السلة؟', spoken: 'عدّ التفاحات ثم اختر العدد الصحيح. كم تفاحة ترى؟', options: [String(count), String(count + 1), String(count - 1)], answer: String(count), hint: 'أشر إلى كل تفاحة وعدّها مرة واحدة.', emoji: Array.from({ length: count }, () => '🍎').join(' ') };
  }
  if (skill === 'space') {
    const positions = [
      { label: 'فوق', emoji: '⚽⬆️📦', hint: 'الكرة أعلى الصندوق.' },
      { label: 'تحت', emoji: '📦⬇️⚽', hint: 'الكرة أسفل الصندوق.' },
      { label: 'داخل', emoji: '📦⚽', hint: 'الكرة داخل الصندوق.' },
      { label: 'خارج', emoji: '📦   ⚽', hint: 'الكرة خارج الصندوق.' },
    ];
    const target = positions[seed % positions.length];
    return { prompt: 'أين توجد الكرة بالنسبة إلى الصندوق؟', spoken: 'صف مكان الكرة بالنسبة إلى الصندوق.', options: positions.map(p => p.label), answer: target.label, hint: target.hint, emoji: target.emoji };
  }
  if (skill === 'story') {
    const a = (seed % 5) + 2;
    const b = (seed % 4) + 1;
    const answer = a + b;
    return { prompt: 'مسألة من الحياة اليومية', spoken: 'كان عند سلمى ' + a + ' تفاحات، وأعطاها أخوها ' + b + ' تفاحات. كم تفاحة أصبحت عندها؟', options: [String(answer), String(answer + 1), String(Math.max(0, answer - 1))], answer: String(answer), hint: 'نضم التفاحات معاً: ' + a + ' زائد ' + b + '.', emoji: '🍎' };
  }
  const value = n;
  const askNext = seed % 2 === 0;
  const answer = askNext ? value + 1 : value - 1;
  return { prompt: askNext ? 'ما العدد الذي يأتي بعده؟' : 'ما العدد الذي يأتي قبله؟', spoken: (askNext ? 'ما العدد الذي يأتي بعد ' : 'ما العدد الذي يأتي قبل ') + value + '؟', options: [String(answer), String(value), String(askNext ? value + 2 : value - 2)], answer: String(answer), hint: askNext ? 'نضيف واحداً.' : 'ننقص واحداً.', emoji: '🧩' };
};

const skills: { id: Skill; label: string; icon: string; color: string }[] = [
  { id: 'compare', label: 'أكبر وأصغر', icon: '⚖️', color: 'sky' },
  { id: 'sequence', label: 'أكمل السلسلة', icon: '🔢', color: 'amber' },
  { id: 'beforeAfter', label: 'قبل وبعد', icon: '🧩', color: 'violet' },
  { id: 'shapes', label: 'الأشكال', icon: '🔺', color: 'rose' },
  { id: 'story', label: 'مسائل مصوّرة', icon: '🍎', color: 'emerald' },
  { id: 'count', label: 'تشكيل الكميات', icon: '🧺', color: 'orange' },
  { id: 'space', label: 'التموقع في الفضاء', icon: '📦', color: 'indigo' },
];

export const GradeOnePracticeBank: React.FC<{ settings: AppSettings; onEarnStar: (count: number) => void }> = ({ settings, onEarnStar }) => {
  const [skill, setSkill] = useState<Skill>('compare');
  const [seed, setSeed] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const question = useMemo(() => makeQuestion(skill, seed), [skill, seed]);
  const childName = settings.childName || 'بطلنا';
  const options = question.options;

  const choose = (value: string) => {
    if (selected !== null) return;
    setSelected(value);
    if (value === question.answer) {
      onEarnStar(1);
      setCelebrate(true);
      audioEngine.speakChildPraise(settings, 'إجابة صحيحة، أحسنت');
    } else {
      audioEngine.speakChildRetry(settings, 'لا بأس، جرّب مرة أخرى');
    }
  };
  const next = () => {
    setSeed(v => v + 1);
    setSelected(null);
    setShowHint(false);
    setCelebrate(false);
  };

  return (
    <section className="space-y-5 rounded-[2rem] border-2 border-amber-200 bg-gradient-to-br from-amber-50 via-white to-sky-50 p-4 shadow-sm sm:p-6">
      <CelebrationOverlay visible={celebrate} title={'أحسنت يا ' + childName + '!'} subtitle="نجمة جديدة لك ⭐" compact />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400 text-2xl text-amber-950"><BookOpen /></div>
          <div><h2 className="text-2xl font-black text-amber-950">تمارين على طريقة كتاب المدرسة</h2><p className="text-sm font-semibold text-slate-600">تدريبات متدرجة على مهارات السنة الأولى ابتدائي.</p></div>
        </div>
        <span className="rounded-full bg-white px-4 py-2 font-black text-amber-800 shadow-sm">⭐ {childName}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {skills.map(item => <button key={item.id} onClick={() => { setSkill(item.id); setSeed(0); setSelected(null); setShowHint(false); setCelebrate(false); audioEngine.speakArabic('تمارين ' + item.label, settings); }} className={'rounded-2xl border-2 p-3 text-right font-black transition active:scale-95 ' + (skill === item.id ? 'border-slate-800 bg-slate-900 text-white' : 'border-white bg-white text-slate-800 shadow-sm')}>
          <span className="block text-2xl">{item.icon}</span><span className="mt-1 block text-sm">{item.label}</span>
        </button>)}
      </div>
      <div className="rounded-[1.75rem] border-2 border-white bg-white p-5 text-center shadow-sm sm:p-7">
        <div className="mb-3 text-6xl">{question.emoji}</div>
        <h3 className="text-xl font-black text-slate-900">{question.prompt}</h3>
        {skill === 'compare' && <div className="my-4 flex justify-center gap-5"><span className="rounded-2xl bg-sky-100 px-6 py-3 text-4xl font-black text-sky-900">{question.spoken.match(/\d+/g)?.[0]}</span><span className="self-center text-2xl font-black text-slate-400">مقابل</span><span className="rounded-2xl bg-rose-100 px-6 py-3 text-4xl font-black text-rose-900">{question.spoken.match(/\d+/g)?.[1]}</span></div>}
        {skill === 'sequence' && <div className="my-4 rounded-2xl bg-amber-50 px-4 py-4 text-3xl font-black text-amber-900">{question.spoken.replace('أكمل السلسلة: ', '')}</div>}
        {skill === 'beforeAfter' && <div className="my-4 rounded-2xl bg-violet-50 px-4 py-4 text-3xl font-black text-violet-900">{question.spoken}</div>}
        <button onClick={() => audioEngine.speakArabic(question.spoken, settings)} className="my-3 inline-flex items-center gap-2 rounded-xl bg-sky-100 px-4 py-2 font-bold text-sky-800"><Volume2 className="h-4 w-4" /> استمع للسؤال</button>
        <div className="mx-auto grid max-w-xl grid-cols-3 gap-3">
          {options.map(option => <button key={option} disabled={selected !== null} onClick={() => choose(option)} className={'min-h-16 rounded-2xl border-2 text-xl font-black transition active:scale-95 ' + (selected === option ? (option === question.answer ? 'border-emerald-500 bg-emerald-100 text-emerald-900' : 'border-rose-400 bg-rose-100 text-rose-900') : 'border-sky-100 bg-sky-50 text-sky-900 hover:border-sky-300')}>{option}</button>)}
        </div>
        {selected !== null && <div className={'mt-4 rounded-2xl p-4 font-extrabold ' + (selected === question.answer ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950')}>
          {selected === question.answer ? '🎉 ممتاز يا ' + childName + '! إجابة صحيحة.' : 'محاولة جميلة يا ' + childName + '. ' + question.hint}
        </div>}
        {showHint && <p className="mt-3 rounded-xl bg-indigo-50 p-3 font-bold text-indigo-900">{question.hint}</p>}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button onClick={() => setShowHint(v => !v)} className="rounded-xl bg-indigo-100 px-4 py-3 font-bold text-indigo-800">{showHint ? 'إخفاء التلميح' : 'أعطني تلميحاً'}</button>
          <button onClick={next} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-black text-white"><RefreshCw className="h-4 w-4" /> تمرين جديد</button>
        </div>
      </div>
      <p className="text-center text-xs font-semibold text-slate-500">تمارين أصلية مستوحاة من محاور التعلم المدرسية؛ وليست نسخاً حرفياً من صفحات الكتب.</p>
    </section>
  );
};
