import React, { useMemo, useState } from 'react';
import { apiUrl } from '../../api';
import {
  ArrowRight, Brain, Calculator, CheckCircle2, ChevronLeft,
  Minus, Plus, RotateCcw, Sparkles, Trophy, Volume2
} from 'lucide-react';

type MathMode = 'numbers' | 'sticks' | 'abacus' | 'operations' | 'games';
type Props = { onBack: () => void; onEarnStar: (count: number) => void; stars: number };

const modes: { id: MathMode; title: string; subtitle: string; icon: React.ReactNode; color: string }[] = [
  { id: 'numbers', title: 'عالم الأرقام', subtitle: 'تعرّف على الأرقام من 0 إلى 100', icon: <span className="text-3xl font-black">123</span>, color: 'sky' },
  { id: 'sticks', title: 'الخشيبات الخشبية', subtitle: 'عدّ واجمع واطرح بيديك', icon: <span className="text-3xl">🪵</span>, color: 'amber' },
  { id: 'abacus', title: 'المعداد', subtitle: 'الآحاد والعشرات والمئات', icon: <span className="text-3xl">🧮</span>, color: 'emerald' },
  { id: 'operations', title: 'الحساب الممتع', subtitle: 'الجمع والطرح والضرب والقسمة', icon: <Calculator className="w-8 h-8" />, color: 'violet' },
  { id: 'games', title: 'تحدّي الأذكياء', subtitle: 'أسئلة قصيرة واجمع النجوم', icon: <Trophy className="w-8 h-8" />, color: 'rose' },
];

const Stick = ({ small = false }: { small?: boolean }) => (
  <span aria-hidden="true" className={`inline-block rounded-full border border-amber-900/30 shadow-[inset_0_2px_2px_rgba(255,255,255,.5),0_2px_2px_rgba(80,40,10,.18)] bg-gradient-to-b from-amber-200 via-amber-500 to-amber-700 ${small ? 'w-2 h-8' : 'w-3 h-12'}`} />
);

const StickBundle = ({ count }: { count: number }) => (
  <div className="flex items-end gap-1 rounded-xl border border-amber-300 bg-amber-100/80 p-2" aria-label={`حزمة من ${count} خشيبات`}>
    {Array.from({ length: count }, (_, i) => <Stick key={i} small />)}
    <span className="mr-1 text-xs font-black text-amber-900">{count}</span>
  </div>
);

export const MathLearningView: React.FC<Props> = ({ onBack, onEarnStar, stars }) => {
  const [mode, setMode] = useState<MathMode>('numbers');
  const [number, setNumber] = useState(7);
  const [sticks, setSticks] = useState(3);
  const [hundreds, setHundreds] = useState(1);
  const [tens, setTens] = useState(2);
  const [ones, setOnes] = useState(4);
  const [operation, setOperation] = useState<'+' | '−' | '×' | '÷'>('+');
  const [left, setLeft] = useState(2);
  const [right, setRight] = useState(3);
  const [answer, setAnswer] = useState<number | null>(null);
  const [feedback, setFeedback] = useState('');
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorAnswer, setTutorAnswer] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);

  const result = operation === '+' ? left + right : operation === '−' ? left - right : operation === '×' ? left * right : right === 0 ? 0 : left / right;
  const options = useMemo(() => [...new Set([result, result + 1, Math.max(0, result - 1)])].sort((a, b) => ((a * 7 + quizIndex) % 5) - ((b * 7 + quizIndex) % 5)), [result, quizIndex]);

  const askTutor = async () => {
    const question = tutorQuestion.trim();
    if (!question || tutorLoading) return;
    setTutorLoading(true);
    setTutorAnswer('');
    try {
      const response = await fetch(apiUrl('/api/math-tutor'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, level: 'مبتدئ', context: 'تعليم الأرقام والخشيبات والجمع والطرح' }),
      });
      const data = await response.json() as { answer?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'تعذر الحصول على الإجابة.');
      setTutorAnswer(data.answer || 'لنحاول بسؤال آخر!');
    } catch (error) {
      setTutorAnswer(error instanceof Error ? error.message : 'حدث خطأ مؤقت.');
    } finally {
      setTutorLoading(false);
    }
  };

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    }
  };

  const chooseAnswer = (value: number) => {
    setAnswer(value);
    if (value === result) {
      setFeedback('أحسنت! إجابة صحيحة ⭐');
      onEarnStar(1);
      setQuizDone(true);
    } else {
      setFeedback('محاولة جميلة! عدّ الخشيبات مرة أخرى.');
      setQuizDone(false);
    }
  };

  const nextQuestion = () => {
    if (operation === '−') {
      const a = 3 + ((quizIndex * 3 + 4) % 7);
      const b = 1 + ((quizIndex * 2 + 1) % (a - 1));
      setLeft(a); setRight(b);
    } else if (operation === '÷') {
      const divisor = 2 + (quizIndex % 4);
      const quotient = 2 + ((quizIndex * 3) % 5);
      setLeft(divisor * quotient); setRight(divisor);
    } else {
      setLeft(2 + ((quizIndex * 3 + 1) % 8));
      setRight(1 + ((quizIndex * 2 + 2) % 8));
    }
    setQuizIndex((v) => v + 1);
    setAnswer(null);
    setFeedback('');
    setQuizDone(false);
    setShowSteps(false);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between gap-3">
        <button onClick={onBack} className="inline-flex items-center gap-2 rounded-xl px-4 py-2 bg-white border border-sky-100 font-bold text-slate-700 hover:bg-sky-50"><ArrowRight className="w-4 h-4" /> الرئيسية</button>
        <div className="flex items-center gap-2 rounded-full bg-amber-50 border border-amber-200 px-4 py-2 text-amber-800 font-extrabold"><Trophy className="w-4 h-4" /> {stars} نجمة</div>
      </div>

      <section className="rounded-[2rem] p-6 sm:p-8 text-white bg-gradient-to-l from-indigo-600 via-sky-600 to-cyan-500 shadow-lg overflow-hidden relative">
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-bold"><Sparkles className="w-4 h-4" /> استوديو الرياضيات</div>
          <h1 className="font-display text-3xl sm:text-4xl font-black">هيا نكتشف عالم الأرقام!</h1>
          <p className="text-white/90 font-semibold">نتعلّم باللعب واللمس والخشيبات الخشبية، خطوة بخطوة.</p>
        </div>
        <div className="absolute left-5 bottom-0 text-8xl opacity-20 select-none">🔢</div>
      </section>

      {mode === 'numbers' && (
        <section className="rounded-3xl bg-white border border-sky-100 p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-2xl font-black text-slate-900">الأرقام من 0 إلى 100</h2><p className="text-slate-500">اضغط على أي رقم لتسمع اسمه.</p></div>
            <div className="rounded-2xl bg-sky-50 px-5 py-3 text-4xl font-black text-sky-700 tabular-nums">{number}</div>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {Array.from({ length: 101 }, (_, i) => i).map((n) => (
              <button key={n} onClick={() => { setNumber(n); speak(String(n)); }} className={`aspect-square rounded-xl border-2 font-black text-lg tabular-nums tactile-push ${number === n ? 'bg-sky-500 border-sky-700 text-white shadow-md' : 'bg-sky-50 border-sky-100 text-sky-800 hover:bg-sky-100'}`}>{n}</button>
            ))}
          </div>
          <div className="flex justify-center"><button onClick={() => speak(`الرقم ${number}`)} className="rounded-xl bg-sky-600 text-white px-5 py-3 font-extrabold inline-flex items-center gap-2"><Volume2 className="w-5 h-5" /> اسمع الرقم</button></div>
        </section>
      )}

      {mode === 'sticks' && (
        <section className="rounded-3xl bg-white border border-amber-100 p-5 sm:p-7 space-y-5">
          <div><h2 className="text-2xl font-black">الخشيبات الخشبية</h2><p className="text-slate-500">أضف خشبية أو أنقصها، ثم عدّها.</p></div>
          <div className="rounded-3xl border-4 border-amber-200 bg-gradient-to-b from-amber-50 to-orange-100 p-5 min-h-48 flex flex-wrap items-end justify-center gap-2 shadow-inner">
            {Array.from({ length: Math.floor(sticks / 10) }, (_, i) => <StickBundle key={`t-${i}`} count={10} />)}
            <div className="flex flex-wrap items-end justify-center gap-1 rounded-xl border border-amber-200 bg-white/70 p-2">
              {Array.from({ length: sticks % 10 }, (_, i) => <Stick key={`o-${i}`} />)}
              <span className="text-xs font-black text-amber-900">الآحاد: {sticks % 10}</span>
            </div>
            {sticks === 0 && <span className="text-amber-800 font-bold self-center">الصندوق فارغ! أضف خشبية.</span>}
          </div>
          <div className="flex items-center justify-center gap-4">
            <button onClick={() => setSticks((v) => Math.max(0, v - 1))} className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 border-b-4 border-rose-300 flex items-center justify-center"><Minus /></button>
            <div className="text-4xl font-black text-amber-800 tabular-nums min-w-16 text-center">{sticks}</div>
            <button onClick={() => setSticks((v) => Math.min(99, v + 1))} className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 border-b-4 border-emerald-300 flex items-center justify-center"><Plus /></button>
          </div>
          <div className="rounded-2xl bg-amber-50 p-4 text-center font-bold text-amber-900 space-y-1"><div className="text-3xl font-black tabular-nums">{sticks}</div><div>{Math.floor(sticks / 10)} عشرات + {sticks % 10} آحاد</div><div>أنا أرى {sticks} خشيبة. هيا نعدّها معاً!</div><button onClick={() => setSticks((v) => Math.min(99, v + 10))} className="mt-2 rounded-xl bg-amber-700 px-4 py-2 text-white">أضف حزمة عشرة</button></div>
          <div className="flex justify-center"><button onClick={() => { setSticks(0); }} className="inline-flex items-center gap-2 text-slate-500 font-bold"><RotateCcw className="w-4 h-4" /> ابدأ من جديد</button></div>
        </section>
      )}

      {mode === 'abacus' && (
        <section className="rounded-3xl bg-white border border-emerald-100 p-5 sm:p-7 space-y-5">
          <div><h2 className="text-2xl font-black">المعداد: الآحاد والعشرات</h2><p className="text-slate-500">حرّك الخرز لتكوين العدد.</p></div>
          <div className="rounded-3xl bg-amber-50 border-4 border-amber-300 p-4 sm:p-7 grid grid-cols-3 gap-3 sm:gap-5">
            {[{ label: 'المئات', value: hundreds, set: setHundreds, color: 'bg-violet-500' }, { label: 'العشرات', value: tens, set: setTens, color: 'bg-rose-500' }, { label: 'الآحاد', value: ones, set: setOnes, color: 'bg-sky-500' }].map((col) => (
              <div key={col.label} className="space-y-3 text-center">
                <div className="font-black text-amber-950">{col.label}</div>
                <div className="min-h-40 rounded-2xl bg-amber-100 border-2 border-amber-200 flex flex-wrap content-center justify-center items-center gap-2 p-3">
                  {Array.from({ length: col.value }, (_, i) => <span key={i} className={`w-6 h-6 rounded-full ${col.color} border-2 border-white shadow`} />)}
                </div>
                <div className="flex justify-center gap-3">
                  <button onClick={() => col.set((v) => Math.max(0, v - 1))} className="w-10 h-10 rounded-xl bg-white border text-xl font-black">−</button>
                  <span className="text-2xl font-black tabular-nums">{col.value}</span>
                  <button onClick={() => col.set((v) => Math.min(9, v + 1))} className="w-10 h-10 rounded-xl bg-white border text-xl font-black">+</button>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center rounded-2xl bg-emerald-50 p-5"><div className="text-sm font-bold text-emerald-700">العدد الذي صنعته</div><div className="text-5xl font-black text-emerald-800 tabular-nums">{hundreds * 100 + tens * 10 + ones}</div><p className="text-emerald-700 font-bold mt-2">{hundreds} مئات و {tens} عشرات و {ones} آحاد</p></div>
        </section>
      )}

      {(mode === 'operations' || mode === 'games') && (
        <section className="rounded-3xl bg-white border border-violet-100 p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-2xl font-black">{mode === 'games' ? 'تحدّي الحساب' : 'الحساب خطوة بخطوة'}</h2><p className="text-slate-500">استعمل الخشيبات لمساعدتك في الحل.</p></div><Brain className="w-9 h-9 text-violet-500" /></div>
          <div className="flex flex-wrap justify-center gap-2">
            {(['+', '−', '×', '÷'] as const).map((op) => <button key={op} onClick={() => { setOperation(op); setAnswer(null); setFeedback(''); setShowSteps(false); if (op === '−') { setLeft(8); setRight(3); } else if (op === '÷') { setLeft(12); setRight(3); } else { setLeft(4); setRight(3); } }} className={`w-14 h-12 rounded-xl border-2 text-2xl font-black ${operation === op ? 'bg-violet-600 border-violet-800 text-white' : 'bg-violet-50 border-violet-100 text-violet-700'}`}>{op}</button>)}
          </div>
          <div className="rounded-3xl bg-violet-50 p-5 sm:p-8 text-center space-y-4">
            <div className="mx-auto w-52 rounded-2xl border-2 border-violet-200 bg-white p-4 text-right shadow-inner" aria-label="المسألة الحسابية مرتبة عمودياً"><div className="mb-2 text-center text-xs font-bold text-violet-500">نرتّب العملية خطوة بخطوة</div><div className="grid grid-cols-[2rem_1fr] items-center gap-x-2"><span /><span className="py-1 text-4xl font-black text-violet-900 tabular-nums">{left}</span><span className="text-3xl font-black text-violet-500">{operation}</span><span className="border-b-4 border-violet-300 py-1 text-4xl font-black text-violet-900 tabular-nums">{right}</span><span /><span className="pt-2 text-3xl font-black text-violet-700">= ؟</span></div></div>
            <div className="flex justify-center flex-wrap gap-2">
              {Array.from({ length: Math.min(12, left) }, (_, i) => <Stick small key={i} />)}
              <span className="text-2xl font-black text-violet-600 self-center mx-2">{operation}</span>
              {Array.from({ length: Math.min(12, right) }, (_, i) => <Stick small key={i} />)}
            </div>
            <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
              {options.map((v, i) => <button key={`${v}-${i}`} onClick={() => chooseAnswer(v)} className="rounded-2xl bg-white border-2 border-violet-200 py-4 text-2xl font-black text-violet-800 hover:bg-violet-100">{v}</button>)}
            </div>
            <div className="flex justify-center"><button onClick={() => setShowSteps((v) => !v)} className="rounded-xl border-2 border-violet-200 bg-white px-4 py-2 font-extrabold text-violet-700">{showSteps ? 'إخفاء خطوات الحل' : 'ورّيني خطوات الحل'}</button></div>
            {showSteps && <div className="mx-auto max-w-lg rounded-2xl border border-violet-200 bg-white p-4 text-right text-violet-950 space-y-2"><div className="font-black text-violet-700">نفكّر معاً:</div>{operation === '+' && <><p>1. نضع {left} خشيبات في المجموعة الأولى.</p><p>2. نضيف إليها {right} خشيبات أخرى.</p><p>3. نعدّ المجموع لنجد {result}.</p></>}{operation === '−' && <><p>1. لدينا {left} خشيبات.</p><p>2. نزيل {right} خشيبات.</p><p>3. نعدّ ما بقي: {result}.</p></>}{operation === '×' && <><p>1. نكوّن {left} مجموعات.</p><p>2. في كل مجموعة {right} خشيبات.</p><p>3. نجمع المجموعات: {result} خشيبة.</p></>}{operation === '÷' && <><p>1. لدينا {left} خشيبة.</p><p>2. نوزّعها بالتساوي على {right} مجموعات.</p><p>3. في كل مجموعة {result} خشيبات.</p></>}</div>}
            {feedback && <div className={`font-extrabold text-lg ${quizDone ? 'text-emerald-700' : 'text-amber-700'}`}>{feedback}</div>}
            <div className="flex justify-center gap-2">
              <button onClick={() => speak(`${left} ${operation} ${right}`)} className="rounded-xl bg-white px-4 py-2 font-bold text-violet-700 inline-flex gap-2 items-center"><Volume2 className="w-4 h-4" /> اسمع المسألة</button>
              <button onClick={nextQuestion} className="rounded-xl bg-violet-600 text-white px-4 py-2 font-bold inline-flex gap-2 items-center">مسألة جديدة <ChevronLeft className="w-4 h-4" /></button>
            </div>
          </div>
        </section>
      )}

      <section className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {modes.map((item) => <button key={item.id} onClick={() => setMode(item.id)} className={`text-right rounded-2xl p-4 border-2 transition-all tactile-push ${mode === item.id ? 'bg-slate-900 border-slate-900 text-white shadow-lg' : 'bg-white border-slate-100 hover:border-sky-200 text-slate-800'}`}><div className="flex items-center justify-between mb-2"><span>{item.icon}</span>{mode === item.id && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}</div><div className="font-black">{item.title}</div><div className={`text-xs mt-1 ${mode === item.id ? 'text-slate-300' : 'text-slate-500'}`}>{item.subtitle}</div></button>)}
      </section>

      <section className="rounded-3xl border border-indigo-100 bg-indigo-50 p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0"><Brain className="w-5 h-5" /></div>
          <div><div className="font-black text-indigo-950 text-lg">المعلّم الذكي Gemini</div><p className="text-sm text-indigo-800">اسأل عن مسألة، وسيشرح لك خطوة بخطوة مع أمثلة بالخشيبات.</p></div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input value={tutorQuestion} onChange={(event) => setTutorQuestion(event.target.value)} maxLength={500} placeholder="مثلاً: كيف نحسب 3 + 2؟" className="min-w-0 flex-1 rounded-xl border border-indigo-200 bg-white px-4 py-3 text-slate-900 outline-none focus:ring-2 focus:ring-indigo-300" />
          <button type="button" disabled={!tutorQuestion.trim() || tutorLoading} onClick={askTutor} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-5 py-3 font-extrabold inline-flex items-center justify-center gap-2">{tutorLoading ? 'يفكر...' : 'اسأل المعلّم'} <Sparkles className="w-4 h-4" /></button>
        </div>
        {tutorAnswer && <div className="rounded-2xl bg-white border border-indigo-100 p-4 text-indigo-950 font-semibold whitespace-pre-wrap">{tutorAnswer}</div>}
        <p className="text-xs text-indigo-700">لا يحتاج الطفل إلى حساب أو إدخال معلومات شخصية. مفتاح Gemini محفوظ على الخادم فقط.</p>
      </section>
    </div>
  );
};
