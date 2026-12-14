import React, { useMemo, useState } from 'react';
import {
  ArrowRight, CheckCircle2, ChevronLeft, Calculator, Grid3X3,
  Minus, Plus, RotateCcw, Sparkles, Trophy, Volume2, BookOpen,
  Layers, Star
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import type { AppSettings } from '../../models/types';
import { GradeOnePracticeBank } from './GradeOnePracticeBank';
import { CelebrationOverlay } from '../../components/CelebrationOverlay';

type MathMode = 'numbers' | 'sticks' | 'place' | 'operations' | 'matrices' | 'games' | 'book';
type Props = {
  onBack: () => void;
  onEarnStar: (count: number) => void;
  stars: number;
  settings: AppSettings;
};

const modes: { id: MathMode; title: string; subtitle: string; icon: React.ReactNode; tint: string }[] = [
  { id: 'numbers', title: 'حديقة الأعداد', subtitle: 'الأعداد من 0 إلى 99', icon: <span className="text-3xl font-black">١٢٣</span>, tint: 'sky' },
  { id: 'sticks', title: 'الخشيبات', subtitle: 'نعدّ ونكوّن المجموعات', icon: <span className="text-3xl">🪵</span>, tint: 'amber' },
  { id: 'place', title: 'بيت العدد', subtitle: 'آحاد وعشرات حتى 99', icon: <Layers className="w-8 h-8" />, tint: 'emerald' },
  { id: 'operations', title: 'الحساب العمودي', subtitle: 'جمع وطرح خطوة بخطوة', icon: <Calculator className="w-8 h-8" />, tint: 'violet' },
  { id: 'matrices', title: 'أين توجد الصورة؟', subtitle: 'الأسطر والأعمدة والاتجاهات', icon: <Grid3X3 className="w-8 h-8" />, tint: 'rose' },
  { id: 'games', title: 'تحدّي النجوم', subtitle: 'أسئلة قصيرة وممتعة', icon: <Trophy className="w-8 h-8" />, tint: 'orange' },
  { id: 'book', title: 'تمارين الكتاب', subtitle: 'تطبيقات السنة الأولى', icon: <BookOpen className="w-8 h-8" />, tint: 'amber' },
];

const Stick = ({ small = false }: { small?: boolean }) => (
  <span aria-hidden="true" className={'inline-block rounded-full border border-amber-900/30 bg-gradient-to-b from-amber-200 via-amber-500 to-amber-700 shadow-sm ' + (small ? 'w-2 h-8' : 'w-3 h-12')} />
);

type MatrixItem = { emoji: string; name: string; row: number; col: number };
const matrixRounds: MatrixItem[][] = [
  [
    { emoji: '🐱', name: 'القطة', row: 1, col: 1 }, { emoji: '🐰', name: 'الأرنب', row: 1, col: 2 }, { emoji: '🐶', name: 'الكلب', row: 1, col: 3 }, { emoji: '🐓', name: 'الدجاجة', row: 1, col: 4 },
    { emoji: '🐼', name: 'الباندا', row: 2, col: 1 }, { emoji: '🦋', name: 'الفراشة', row: 2, col: 2 }, { emoji: '🐢', name: 'السلحفاة', row: 2, col: 3 }, { emoji: '🐸', name: 'الضفدع', row: 2, col: 4 },
    { emoji: '🐟', name: 'السمكة', row: 3, col: 1 }, { emoji: '🐝', name: 'النحلة', row: 3, col: 2 }, { emoji: '🦆', name: 'البطة', row: 3, col: 3 }, { emoji: '🐞', name: 'الدعسوقة', row: 3, col: 4 },
    { emoji: '🦁', name: 'الأسد', row: 4, col: 1 }, { emoji: '🐘', name: 'الفيل', row: 4, col: 2 }, { emoji: '🦒', name: 'الزرافة', row: 4, col: 3 }, { emoji: '🐥', name: 'الصوص', row: 4, col: 4 },
  ],
  [
    { emoji: '🍊', name: 'البرتقالة', row: 1, col: 1 }, { emoji: '🍎', name: 'التفاحة', row: 1, col: 2 }, { emoji: '🍉', name: 'البطيخة', row: 1, col: 3 }, { emoji: '🍌', name: 'الموزة', row: 1, col: 4 },
    { emoji: '🥕', name: 'الجزر', row: 2, col: 1 }, { emoji: '🍓', name: 'الفراولة', row: 2, col: 2 }, { emoji: '🍐', name: 'الإجاصة', row: 2, col: 3 }, { emoji: '🍋', name: 'الليمونة', row: 2, col: 4 },
    { emoji: '🍇', name: 'العنب', row: 3, col: 1 }, { emoji: '🥝', name: 'الكيوي', row: 3, col: 2 }, { emoji: '🍍', name: 'الأناناس', row: 3, col: 3 }, { emoji: '🥭', name: 'المانجو', row: 3, col: 4 },
    { emoji: '🍒', name: 'الكرز', row: 4, col: 1 }, { emoji: '🥥', name: 'جوز الهند', row: 4, col: 2 }, { emoji: '🍑', name: 'الخوخ', row: 4, col: 3 }, { emoji: '🫐', name: 'التوت', row: 4, col: 4 },
  ],
  [
    { emoji: '🔴', name: 'الدائرة', row: 1, col: 1 }, { emoji: '🟦', name: 'المربع', row: 1, col: 2 }, { emoji: '🔺', name: 'المثلث', row: 1, col: 3 }, { emoji: '⭐', name: 'النجمة', row: 1, col: 4 },
    { emoji: '❤️', name: 'القلب', row: 2, col: 1 }, { emoji: '🌙', name: 'الهلال', row: 2, col: 2 }, { emoji: '🔶', name: 'المعين', row: 2, col: 3 }, { emoji: '⬭', name: 'الشكل البيضاوي', row: 2, col: 4 },
    { emoji: '🟩', name: 'المستطيل', row: 3, col: 1 }, { emoji: '🔷', name: 'المعين الأزرق', row: 3, col: 2 }, { emoji: '🟡', name: 'الدائرة الصفراء', row: 3, col: 3 }, { emoji: '🟣', name: 'الدائرة البنفسجية', row: 3, col: 4 },
    { emoji: '🔻', name: 'المثلث المقلوب', row: 4, col: 1 }, { emoji: '🟠', name: 'الدائرة البرتقالية', row: 4, col: 2 }, { emoji: '💠', name: 'شكل ماسي', row: 4, col: 3 }, { emoji: '🌟', name: 'نجمة لامعة', row: 4, col: 4 },
  ],
  [
    { emoji: '📘', name: 'الكتاب', row: 1, col: 1 }, { emoji: '✏️', name: 'قلم الرصاص', row: 1, col: 2 }, { emoji: '🎒', name: 'الحقيبة', row: 1, col: 3 }, { emoji: '📏', name: 'المسطرة', row: 1, col: 4 },
    { emoji: '🖍️', name: 'قلم التلوين', row: 2, col: 1 }, { emoji: '📒', name: 'الدفتر', row: 2, col: 2 }, { emoji: '🧮', name: 'المعداد', row: 2, col: 3 }, { emoji: '🖊️', name: 'القلم', row: 2, col: 4 },
    { emoji: '📚', name: 'المكتبة', row: 3, col: 1 }, { emoji: '✂️', name: 'المقص', row: 3, col: 2 }, { emoji: '🖌️', name: 'الفرشاة', row: 3, col: 3 }, { emoji: '📐', name: 'المثلث', row: 3, col: 4 },
    { emoji: '🖇️', name: 'المشبك', row: 4, col: 1 }, { emoji: '🗂️', name: 'الملفات', row: 4, col: 2 }, { emoji: '📝', name: 'ورقة الكتابة', row: 4, col: 3 }, { emoji: '🖍️', name: 'الأقلام الملونة', row: 4, col: 4 },
  ],
];

export const MathLearningView: React.FC<Props> = ({ onBack, onEarnStar, stars, settings }) => {
  const [mode, setMode] = useState<MathMode>('numbers');
  const [number, setNumber] = useState(7);
  const [sticks, setSticks] = useState(8);
  const [tens, setTens] = useState(1);
  const [ones, setOnes] = useState(4);
  const [operation, setOperation] = useState<'+' | '−'>('+');
  const [left, setLeft] = useState(7);
  const [right, setRight] = useState(5);
  const [answer, setAnswer] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('');
  const [round, setRound] = useState(0);
  const [matrixChoice, setMatrixChoice] = useState<number | null>(null);
  const [matrixFeedback, setMatrixFeedback] = useState('');
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorAnswer, setTutorAnswer] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);

  const result = operation === '+' ? left + right : left - right;
  const matrixItems = matrixRounds[round % matrixRounds.length];
  const matrixTargetIndex = (round * 7 + 15) % matrixItems.length;
  const target = matrixItems[matrixTargetIndex];
  const options = useMemo(() => {
    const candidates = [result, Math.max(0, result - 1), result + 1];
    return [...new Set(candidates)].slice(0, 3);
  }, [result]);

  const speak = (text: string) => audioEngine.speakArabic(text, settings);
  const praise = () => audioEngine.speakChildPraise(settings);
  const retry = () => audioEngine.speakChildRetry(settings);

  const chooseAnswer = (value: number) => {
    setAnswer(value);
    if (value === result) {
      setFeedback('أحسنت! لقد وجدت العدد الصحيح ⭐');
      onEarnStar(1);
      praise();
    } else {
      setFeedback('محاولة جميلة. لنعدّ معاً مرة أخرى.');
      retry();
    }
  };

  const newQuestion = () => {
    const nextLeft = 4 + ((round * 3 + 3) % 10);
    const nextRight = operation === '−'
      ? 1 + ((round * 2 + 1) % Math.max(1, nextLeft))
      : 1 + ((round * 2 + 2) % 7);
    setLeft(nextLeft);
    setRight(nextRight);
    setRound((v) => v + 1);
    setAnswer(null);
    setFeedback('');
  };

  const chooseMatrixCell = (index: number) => {
    setMatrixChoice(index);
    if (index === matrixTargetIndex) {
      setMatrixFeedback('رائع! وجدت ' + target.name + ' في السطر ' + target.row + ' والعمود ' + target.col + '.');
      onEarnStar(1);
      praise();
    } else {
      setMatrixFeedback('ليست هذه الخانة يا ' + (settings.childName || 'بطل') + '. السطر أفقي والعمود عمودي. حاول مرة أخرى!');
      retry();
    }
  };

  const nextMatrix = () => {
    setRound((v) => v + 1);
    setMatrixChoice(null);
    setMatrixFeedback('');
  };

  const askTutor = () => {
    const question = tutorQuestion.trim();
    if (!question) return;
    setTutorLoading(true);
    const normalized = question.replace(/[×✕]/g, '*').replace(/[−–]/g, '-');
    const match = normalized.match(/(\d{1,2})\s*([+*-])\s*(\d{1,2})/);
    if (match) {
      const left = Number(match[1]);
      const right = Number(match[3]);
      const operator = match[2];
      if (left > 99 || right > 99) {
        setTutorAnswer('لنبدأ بأعداد من 0 إلى 99.');
      } else if (operator === '+') {
        setTutorAnswer('نضع ' + left + ' خشيبة، ثم نضيف ' + right + ' خشيبات. المجموع هو ' + (left + right) + '. جرّب العدّ خطوة خطوة.');
      } else if (operator === '-') {
        setTutorAnswer('لدينا ' + left + ' خشيبة. ننقص منها ' + right + '. يتبقى ' + (left - right) + ' إذا كان العدد الأول أكبر أو يساوي الثاني.');
      } else {
        setTutorAnswer('هذا النوع من العمليات ليس ضمن تماريننا الأساسية الآن. لنراجع الجمع والطرح أولاً.');
      }
    } else if (/مصفوفة|سطر|عمود/.test(question)) {
      setTutorAnswer('السطر يمتد أفقياً، والعمود يمتد عمودياً. نعدّ السطر أولاً ثم العمود لنحدد مكان الصورة.');
    } else if (/عشرات|آحاد/.test(question)) {
      setTutorAnswer('العشرات مجموعات من عشرة، والآحاد وحدات منفردة. مثال: 24 فيها عشرتان و4 آحاد.');
    } else {
      setTutorAnswer('اقرأ السؤال بهدوء، مثّل العدد بالخشيبات أو الصور، ثم عدّ خطوة خطوة. يمكنك اختيار تمرين من دفتر المدرسة.');
    }
    setTutorLoading(false);
    audioEngine.speakArabic('استمع جيداً', settings);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3 py-4 sm:px-6 sm:py-6" dir="rtl">
      <CelebrationOverlay
        visible={mode !== 'book' && (feedback.startsWith('أحسنت') || matrixFeedback.startsWith('رائع!'))}
        title={'أحسنت يا ' + (settings.childName || 'بطل') + '!'}
        subtitle="لقد ربحت نجمة جديدة ⭐"
        compact
      />
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => { audioEngine.stopAllSpeech(); onBack(); }} className="inline-flex items-center gap-2 rounded-2xl border-2 border-sky-100 bg-white px-4 py-3 font-extrabold text-slate-700 shadow-sm"><ArrowRight className="h-4 w-4" /> الرئيسية</button>
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 font-black text-amber-800"><Star className="h-4 w-4 fill-amber-400" /> {stars} نجمة</div>
      </div>

      <section className="relative overflow-hidden rounded-[2rem] border-b-8 border-indigo-800 bg-gradient-to-l from-indigo-600 via-sky-500 to-cyan-400 p-5 text-white shadow-lg sm:p-7">
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-sm font-extrabold"><Sparkles className="h-4 w-4" /> مغامرة السنة الأولى ابتدائي</div>
          <h1 className="text-3xl font-black sm:text-4xl">نلعب ونتعلّم معاً!</h1>
          <p className="font-semibold text-white/95">الأعداد، الخشيبات، الجمع والطرح، والشبكات المصوّرة.</p>
        </div>
        <div className="absolute left-3 top-1 text-7xl opacity-25">🌈</div>
        <div className="absolute bottom-0 left-24 text-6xl opacity-25">🧸</div>
      </section>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {modes.map((item) => (
          <button key={item.id} onClick={() => { audioEngine.stopAllSpeech(); setMode(item.id); }} className={'min-h-28 rounded-3xl border-2 p-3 text-right shadow-sm transition active:scale-95 ' + (mode === item.id ? 'border-slate-800 bg-slate-900 text-white' : 'border-white bg-white text-slate-800 hover:border-sky-200')}>
            <div className="mb-2 flex items-center justify-between"><span>{item.icon}</span>{mode === item.id && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}</div>
            <div className="font-black">{item.title}</div>
            <div className={'mt-1 text-xs font-semibold ' + (mode === item.id ? 'text-slate-300' : 'text-slate-500')}>{item.subtitle}</div>
          </button>
        ))}
      </section>

      {mode === 'numbers' && (
        <section className="space-y-4 rounded-[2rem] border-2 border-sky-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-2xl font-black text-sky-950">حديقة الأعداد</h2><p className="text-sm font-semibold text-slate-500">اضغط على العدد واسمع اسمه.</p></div>
            <div className="rounded-3xl bg-sky-100 px-5 py-3 text-4xl font-black text-sky-800">{number}</div>
          </div>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
            {Array.from({ length: 100 }, (_, n) => <button key={n} onClick={() => { setNumber(n); speak('العدد ' + n); }} className={'aspect-square rounded-2xl border-b-4 text-xl font-black shadow-sm ' + (number === n ? 'border-sky-800 bg-sky-500 text-white' : 'border-sky-100 bg-sky-50 text-sky-900')}>{n}</button>)}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button onClick={() => speak('العدد ' + number)} className="inline-flex items-center gap-2 rounded-2xl bg-sky-600 px-5 py-3 font-black text-white"><Volume2 className="h-5 w-5" /> اسمع العدد</button>
            <button onClick={() => { setNumber(0); audioEngine.stopAllSpeech(); }} className="inline-flex items-center gap-2 rounded-2xl bg-slate-100 px-4 py-3 font-bold text-slate-700"><RotateCcw className="h-4 w-4" /> من جديد</button>
          </div>
        </section>
      )}

      {mode === 'sticks' && (
        <section className="space-y-5 rounded-[2rem] border-2 border-amber-200 bg-gradient-to-b from-amber-50 to-orange-50 p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-2xl font-black text-amber-950">ورشة الخشيبات</h2><p className="font-semibold text-amber-800">كل عشر خشيبات نجمعها في حزمة واحدة.</p></div><button onClick={() => speak('لدينا ' + sticks + ' خشيبة. كل عشر خشيبات نجمعها في حزمة واحدة.')} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 font-bold text-amber-800"><Volume2 className="h-4 w-4" /> اسمع الشرح</button></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-3xl border-2 border-amber-200 bg-white p-4">
              <div className="mb-3 text-center font-black text-amber-900">حزم العشرات</div>
              <div className="flex min-h-24 flex-wrap items-center justify-center gap-3">
                {Array.from({ length: Math.floor(sticks / 10) }, (_, i) => <div key={i} className="rounded-2xl border-2 border-amber-300 bg-amber-100 p-3 text-3xl">🪵<span className="block text-center text-sm font-black text-amber-900">10</span></div>)}
                {Math.floor(sticks / 10) === 0 && <span className="text-sm text-slate-400">لا توجد حزمة بعد</span>}
              </div>
            </div>
            <div className="rounded-3xl border-2 border-amber-200 bg-white p-4">
              <div className="mb-3 text-center font-black text-amber-900">الخشيبات المفردة</div>
              <div className="flex min-h-24 flex-wrap items-center justify-center gap-2">
                {Array.from({ length: sticks % 10 }, (_, i) => <Stick key={i} />)}
                {sticks % 10 === 0 && <span className="text-sm text-slate-400">كلها في حزم</span>}
              </div>
            </div>
          </div>
          <div className="rounded-3xl bg-white p-4 text-center">
            <div className="text-sm font-bold text-amber-700">عدد الخشيبات</div><div className="text-5xl font-black text-amber-950">{sticks}</div>
            <div className="mt-1 font-extrabold text-amber-800">{Math.floor(sticks / 10)} عشرات و {sticks % 10} آحاد</div>
            <div className="mt-4 flex items-center justify-center gap-4">
              <button onClick={() => setSticks((v) => Math.max(0, v - 1))} className="h-14 w-14 rounded-2xl bg-rose-100 text-rose-700"><Minus /></button>
              <button onClick={() => setSticks((v) => Math.min(20, v + 1))} className="h-14 w-14 rounded-2xl bg-emerald-100 text-emerald-700"><Plus /></button>
              <button onClick={() => setSticks((v) => Math.min(20, v + 10))} className="rounded-2xl bg-amber-600 px-4 py-3 font-black text-white">أضف حزمة 10</button>
            </div>
          </div>
        </section>
      )}

      {mode === 'place' && (
        <section className="space-y-5 rounded-[2rem] border-2 border-emerald-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-2xl font-black text-emerald-950">بيت العدد</h2><p className="font-semibold text-slate-500">كوّن عدداً بتحريك الآحاد والعشرات حتى 99.</p></div><button onClick={() => speak('العدد الذي صنعته هو ' + (tens * 10 + ones) + '. ' + tens + ' عشرات و' + ones + ' آحاد.')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-100 px-4 py-2 font-bold text-emerald-800"><Volume2 className="h-4 w-4" /> اسمع الشرح</button></div>
          <div className="grid grid-cols-2 gap-3">
            {[{ label: 'العشرات', value: tens, set: setTens, color: 'bg-rose-500', unit: 'عشرة' }, { label: 'الآحاد', value: ones, set: setOnes, color: 'bg-sky-500', unit: 'واحد' }].map((col) => (
              <div key={col.label} className="rounded-2xl border-2 border-emerald-100 bg-emerald-50 p-2 text-center sm:p-4">
                <div className="font-black text-emerald-950">{col.label}</div>
                <div className="my-3 flex min-h-24 flex-wrap content-center justify-center gap-1">
                  {Array.from({ length: col.value }, (_, i) => <span key={i} className={'h-4 w-4 rounded-full border-2 border-white shadow ' + col.color} />)}
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button onClick={() => col.set((v) => Math.max(0, v - 1))} className="h-9 w-9 rounded-xl bg-white text-xl font-black">−</button>
                  <span className="text-2xl font-black">{col.value}</span>
                  <button onClick={() => col.set((v) => Math.min(9, v + 1))} className="h-9 w-9 rounded-xl bg-white text-xl font-black">+</button>
                </div>
                <div className="mt-2 text-xs font-bold text-slate-500">{col.value} {col.unit}</div>
              </div>
            ))}
          </div>
          <div className="rounded-3xl bg-emerald-100 p-5 text-center">
            <div className="text-sm font-black text-emerald-800">العدد الذي صنعته</div>
            <div className="my-1 text-5xl font-black text-emerald-950">{tens * 10 + ones}</div>
            <p className="font-bold text-emerald-900">{tens} عشرات + {ones} آحاد</p>
          </div>
        </section>
      )}

      {(mode === 'operations' || mode === 'games') && (
        <section className="space-y-5 rounded-[2rem] border-2 border-violet-100 bg-white p-4 shadow-sm sm:p-6">
          <div><h2 className="text-2xl font-black text-violet-950">{mode === 'games' ? 'تحدّي الحساب' : 'الحساب العمودي'}</h2><p className="font-semibold text-slate-500">نبدأ بأعداد صغيرة مناسبة للسنة الأولى.</p></div>
          <div className="flex justify-center gap-3">
            {(['+', '−'] as const).map((op) => <button key={op} onClick={() => { setOperation(op); setAnswer(null); setFeedback(''); if (op === '−') { setLeft(9); setRight(4); } else { setLeft(7); setRight(5); } }} className={'h-12 w-16 rounded-2xl border-2 text-3xl font-black ' + (operation === op ? 'border-violet-800 bg-violet-600 text-white' : 'border-violet-100 bg-violet-50 text-violet-700')}>{op}</button>)}
          </div>
          <div className="mx-auto max-w-sm rounded-3xl bg-violet-50 p-5 text-center">
            <div className="mx-auto w-40 rounded-2xl border-2 border-violet-200 bg-white p-4 text-left" dir="ltr">
              <div className="pr-2 text-4xl font-black text-violet-950">{left}</div>
              <div className="flex items-center border-b-4 border-violet-300 pb-2"><span className="w-9 text-3xl font-black text-violet-600">{operation}</span><span className="text-4xl font-black text-violet-950">{right}</span></div>
              <div className="pt-2 text-3xl font-black text-violet-700">؟</div>
            </div>
            <div className="my-4 flex flex-wrap items-center justify-center gap-1">
              {Array.from({ length: left }, (_, i) => <Stick small key={'a' + i} />)}
              <span className="mx-2 text-xl font-black text-violet-500">{operation}</span>
              {Array.from({ length: right }, (_, i) => <Stick small key={'b' + i} />)}
            </div>
            <div className="grid grid-cols-3 gap-3">
              {options.map((value) => <button key={value} onClick={() => chooseAnswer(value)} className={'rounded-2xl border-2 py-4 text-2xl font-black ' + (answer === value ? 'border-violet-700 bg-violet-200' : 'border-violet-100 bg-white text-violet-900')}>{value}</button>)}
            </div>
            {feedback && <div className="mt-4 rounded-2xl bg-white p-3 font-extrabold text-violet-900">{feedback}</div>}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button onClick={() => speak('' + left + (operation === '+' ? ' زائد ' : ' ناقص ') + right)} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 font-bold text-violet-700"><Volume2 className="h-4 w-4" /> اسمع المسألة</button>
              <button onClick={newQuestion} className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-3 font-bold text-white">مسألة جديدة <ChevronLeft className="h-4 w-4" /></button>
            </div>
          </div>
        </section>
      )}

      {mode === 'matrices' && (
        <section className="space-y-5 rounded-[2rem] border-2 border-rose-100 bg-white p-4 shadow-sm sm:p-6">
          <div><h2 className="text-2xl font-black text-rose-950">لعبة الأسطر والأعمدة</h2><p className="font-semibold text-slate-500">انظر إلى الشبكة، ثم اضغط على الصورة المطلوبة.</p></div>
          <div className="rounded-3xl bg-rose-50 p-4 text-center">
            <div className="text-sm font-extrabold text-rose-700">أين توجد الصورة؟</div>
            <div className="my-2 flex items-center justify-center gap-3 text-2xl font-black text-rose-950"><span className="text-5xl" role="img" aria-label={target.name}>{target.emoji}</span><span>ابحث عن {target.name} في الشبكة</span></div>
            <button onClick={() => speak('ابحث عن ' + target.name + '. أين توجد في الشبكة؟')} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 font-bold text-rose-700"><Volume2 className="h-4 w-4" /> استمع للسؤال</button>
          </div>
          <div className="mx-auto max-w-lg rounded-3xl border-4 border-rose-200 bg-rose-50 p-3 sm:p-5">
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2 text-center">
              <div className="rounded-xl bg-rose-100 py-2 text-[10px] sm:text-xs font-black text-rose-800">السطر</div>
              {[1, 2, 3, 4].map((n) => <div key={n} className="rounded-xl bg-rose-200 py-2 text-[10px] sm:text-xs font-black text-rose-950">عمود {n}</div>)}
              {[1, 2, 3, 4].map((row) => (
                <React.Fragment key={row}>
                  <div className="flex items-center justify-center rounded-xl bg-rose-200 text-sm font-black text-rose-950">{row}</div>
                  {matrixItems.filter((item) => item.row === row).map((item) => {
                    const index = matrixItems.indexOf(item);
                    return <button key={item.name} onClick={() => chooseMatrixCell(index)} aria-label={'السطر ' + item.row + ' العمود ' + item.col + ': ' + item.name} className={'flex aspect-square flex-col items-center justify-center rounded-2xl border-2 bg-white shadow-sm transition active:scale-95 ' + (matrixChoice === index ? (index === matrixTargetIndex ? 'border-emerald-500 bg-emerald-50' : 'border-rose-500 bg-rose-50') : 'border-rose-100 hover:border-rose-300')}>
                      <span className="text-4xl sm:text-5xl">{item.emoji}</span>
                      <span className="mt-1 text-xs font-extrabold text-slate-600">{item.name}</span>
                    </button>;
                  })}
                </React.Fragment>
              ))}
            </div>
          </div>
          {matrixFeedback && <div className="rounded-2xl bg-emerald-50 p-4 text-center font-extrabold text-emerald-900">{matrixFeedback}</div>}
          <div className="flex justify-center"><button onClick={nextMatrix} className="rounded-2xl bg-rose-600 px-5 py-3 font-black text-white">نشاط جديد</button></div>
        </section>
      )}

      {mode === 'book' && <GradeOnePracticeBank settings={settings} onEarnStar={onEarnStar} />}

      <section className="space-y-3 rounded-[2rem] border-2 border-indigo-100 bg-indigo-50 p-4 sm:p-5">
        <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white"><BookOpen /></div><div><h2 className="text-lg font-black text-indigo-950">المعلّم دون إنترنت</h2><p className="text-sm font-semibold text-indigo-800">شرح محلي بسيط يعمل دون اتصال بالإنترنت.</p></div></div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={tutorQuestion} onChange={(event) => setTutorQuestion(event.target.value)} maxLength={300} placeholder="مثلاً: كيف أجمع 3 + 2؟" className="min-w-0 flex-1 rounded-2xl border-2 border-indigo-100 bg-white px-4 py-3 text-slate-900" />
          <button disabled={!tutorQuestion.trim() || tutorLoading} onClick={askTutor} className="rounded-2xl bg-indigo-600 px-5 py-3 font-black text-white disabled:opacity-50">{tutorLoading ? 'يفكر...' : 'اسأل المعلّم'}</button>
        </div>
        {tutorAnswer && <div className="rounded-2xl bg-white p-4 font-semibold text-indigo-950">{tutorAnswer}</div>}
      </section>
    </div>
  );
};
