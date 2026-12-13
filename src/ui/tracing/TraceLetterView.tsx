import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eraser,
  Sparkles,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { CelebrationOverlay } from '../../components/CelebrationOverlay';
import { LetterIllustration } from '../../components/LetterIllustration';
import { HuroofiDatabaseState } from '../../data/database';
import { ARABIC_LETTERS } from '../../data/lettersData';
import { ArabicLetter } from '../../models/types';

interface TraceLetterViewProps {
  db: HuroofiDatabaseState;
  initialLetterId?: number;
  onRecordAttempt: (letterId: number, isCorrect: boolean) => void;
  onBackHome: () => void;
}

interface TraceCheckpoint {
  x: number;
  y: number;
  componentId: number;
  covered: boolean;
}

const CANVAS_SIZE = 360;
const BRUSH_COLORS = [
  { id: 'sky', hex: '#0284C7', label: 'أزرق' },
  { id: 'green', hex: '#16A34A', label: 'أخضر' },
  { id: 'orange', hex: '#EA580C', label: 'برتقالي' },
  { id: 'purple', hex: '#7C3AED', label: 'بنفسجي' },
  { id: 'rose', hex: '#E11D48', label: 'وردي' },
];

function extractGlyphCheckpoints(character: string): TraceCheckpoint[] {
  if (typeof document === 'undefined') return [];
  const offscreen = document.createElement('canvas');
  offscreen.width = CANVAS_SIZE;
  offscreen.height = CANVAS_SIZE;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return [];

  ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  ctx.fillStyle = '#000000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 225px Cairo, Tajawal, system-ui, sans-serif';
  ctx.fillText(character, CANVAS_SIZE / 2, CANVAS_SIZE / 2 + 10);

  const imgData = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;

  const cell = 4;
  const cols = Math.floor(CANVAS_SIZE / cell);
  const rows = Math.floor(CANVAS_SIZE / cell);
  const active = new Uint8Array(cols * rows);
  const visited = new Uint8Array(cols * rows);

  for (let r = 2; r < rows - 2; r++) {
    for (let c = 2; c < cols - 2; c++) {
      const px = c * cell + 2;
      const py = r * cell + 2;
      const alpha = imgData[(py * CANVAS_SIZE + px) * 4 + 3];
      if (alpha > 100) {
        active[r * cols + c] = 1;
      }
    }
  }

  const components: { pts: { x: number; y: number }[] }[] = [];
  const dirs = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (!active[idx] || visited[idx]) continue;

      const queue: number[] = [idx];
      visited[idx] = 1;
      const compPts: { x: number; y: number }[] = [];

      while (queue.length > 0) {
        const cur = queue.pop()!;
        const cr = Math.floor(cur / cols);
        const cc = cur % cols;
        compPts.push({ x: cc * cell + 2, y: cr * cell + 2 });

        for (const [dc, dr] of dirs) {
          const nc = cc + dc;
          const nr = cr + dr;
          if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
          const nIdx = nr * cols + nc;
          if (active[nIdx] && !visited[nIdx]) {
            visited[nIdx] = 1;
            queue.push(nIdx);
          }
        }
      }

      if (compPts.length >= 2) {
        components.push({ pts: compPts });
      }
    }
  }

  components.sort((a, b) => b.pts.length - a.pts.length);

  const result: TraceCheckpoint[] = [];
  const minDistSq = 24 * 24;

  components.forEach((comp, componentId) => {
    const pts = [...comp.pts].sort((a, b) => b.x - a.x || a.y - b.y);
    const compThinned: TraceCheckpoint[] = [];

    if (pts.length <= 24) {
      const avgX = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const avgY = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      compThinned.push({
        x: Math.round(avgX),
        y: Math.round(avgY),
        componentId,
        covered: false,
      });
    } else {
      for (const pt of pts) {
        const tooClose = compThinned.some(
          (existing) =>
            (existing.x - pt.x) ** 2 + (existing.y - pt.y) ** 2 < minDistSq
        );
        if (!tooClose) {
          compThinned.push({
            x: pt.x,
            y: pt.y,
            componentId,
            covered: false,
          });
        }
      }
    }

    result.push(...compThinned);
  });

  return result;
}

function evaluateFullLetterCompletion(pts: TraceCheckpoint[]): {
  isComplete: boolean;
  hasUncoveredSegments: boolean;
} {
  if (pts.length === 0) {
    return { isComplete: false, hasUncoveredSegments: false };
  }

  const totalCovered = pts.filter((p) => p.covered).length;
  const overallRatio = totalCovered / pts.length;

  const byComponent = new Map<number, TraceCheckpoint[]>();
  for (const pt of pts) {
    const arr = byComponent.get(pt.componentId) || [];
    arr.push(pt);
    byComponent.set(pt.componentId, arr);
  }

  let allComponentsComplete = true;
  let primaryBodyMostlyDone = false;

  for (const [compId, compPts] of byComponent.entries()) {
    const coveredInComp = compPts.filter((p) => p.covered).length;
    const compRatio = coveredInComp / compPts.length;
    if (compId === 0 && compRatio >= 0.88) {
      primaryBodyMostlyDone = true;
    }

    if (compPts.length <= 4) {
      if (coveredInComp < compPts.length) {
        allComponentsComplete = false;
      }
    } else if (compRatio < 0.92) {
      allComponentsComplete = false;
    }
  }

  const isComplete = allComponentsComplete && overallRatio >= 0.93;
  const hasUncoveredSegments =
    !isComplete && primaryBodyMostlyDone && byComponent.size > 1;

  return { isComplete, hasUncoveredSegments };
}

export const TraceLetterView: React.FC<TraceLetterViewProps> = ({
  db,
  initialLetterId,
  onRecordAttempt,
  onBackHome,
}) => {
  const [currentIndex, setCurrentIndex] = useState(() => {
    if (initialLetterId) {
      const idx = ARABIC_LETTERS.findIndex((l) => l.id === initialLetterId);
      return idx >= 0 ? idx : 0;
    }
    const firstUnmastered = ARABIC_LETTERS.findIndex(
      (l) => !db.progress[l.id]?.mastered
    );
    return firstUnmastered >= 0 ? firstUnmastered : 0;
  });

  const [brushColor, setBrushColor] = useState<string>(BRUSH_COLORS[0].hex);
  const [checkpoints, setCheckpoints] = useState<TraceCheckpoint[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [hintIndex, setHintIndex] = useState<number | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);
  const [needsRemainingSegments, setNeedsRemainingSegments] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const checkpointsRef = useRef<TraceCheckpoint[]>([]);
  const completedRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);

  const currentLetter: ArabicLetter =
    ARABIC_LETTERS[currentIndex] || ARABIC_LETTERS[0];

  const stopHintAnimation = useCallback(() => {
    if (hintTimerRef.current !== null) {
      window.clearInterval(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setHintIndex(null);
  }, []);

  const clearCanvasDrawing = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const resetCurrentLetter = useCallback(() => {
    stopHintAnimation();
    completedRef.current = false;
    setIsCompleted(false);
    setShowCelebration(false);
    setNeedsRemainingSegments(false);
    setStrokeCount(0);
    isDrawingRef.current = false;
    lastPointRef.current = null;
    clearCanvasDrawing();

    const pts = extractGlyphCheckpoints(currentLetter.character);
    checkpointsRef.current = pts;
    setCheckpoints(pts);
  }, [clearCanvasDrawing, currentLetter.character, stopHintAnimation]);

  useEffect(() => {
    resetCurrentLetter();

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (cancelled) return;
        if (strokeCount === 0 && !completedRef.current) {
          const pts = extractGlyphCheckpoints(currentLetter.character);
          if (pts.length > 0) {
            checkpointsRef.current = pts;
            setCheckpoints(pts);
          }
        }
      });
    }

    return () => {
      cancelled = true;
      stopHintAnimation();
      audioEngine.stopAllSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, currentLetter.character]);

  const coveredCount = useMemo(
    () => checkpoints.filter((c) => c.covered).length,
    [checkpoints]
  );

  const coveragePercent = useMemo(() => {
    if (checkpoints.length === 0) return 0;
    return Math.min(100, Math.round((coveredCount / checkpoints.length) * 100));
  }, [checkpoints.length, coveredCount]);

  const remainingPointsCount = Math.max(0, checkpoints.length - coveredCount);

  const getLocalCoords = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): { x: number; y: number } => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE,
    };
  };

  const markCheckpointsAlongSegment = useCallback(
    (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
      const pts = checkpointsRef.current;
      if (pts.length === 0) return;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dist = Math.hypot(dx, dy);
      const samples = Math.max(1, Math.ceil(dist / 8));
      const hitRadiusSq = 28 * 28;
      let changed = false;

      for (let s = 0; s <= samples; s++) {
        const sx = p1.x + (dx * s) / samples;
        const sy = p1.y + (dy * s) / samples;
        for (let i = 0; i < pts.length; i++) {
          if (!pts[i].covered) {
            const pdx = pts[i].x - sx;
            const pdy = pts[i].y - sy;
            if (pdx * pdx + pdy * pdy <= hitRadiusSq) {
              pts[i] = { ...pts[i], covered: true };
              changed = true;
            }
          }
        }
      }

      if (changed) {
        const snapshot = [...pts];
        checkpointsRef.current = snapshot;
        setCheckpoints(snapshot);

        const { isComplete, hasUncoveredSegments } =
          evaluateFullLetterCompletion(snapshot);
        setNeedsRemainingSegments(hasUncoveredSegments);

        if (!completedRef.current && isComplete) {
          completedRef.current = true;
          isDrawingRef.current = false;
          setNeedsRemainingSegments(false);
          setIsCompleted(true);
          setShowCelebration(true);
          onRecordAttempt(currentLetter.id, true);
          // The personalized spoken praise replaces the short chime to avoid interrupting speech.
          audioEngine.speakPraiseAndLetterWord(currentLetter, db.settings);
        }
      }
    },
    [currentLetter, db.settings, onRecordAttempt]
  );

  const drawSegment = (
    p1: { x: number; y: number },
    p2: { x: number; y: number }
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = canvas.width / CANVAS_SIZE;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.strokeStyle = brushColor;
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (completedRef.current) return;
    stopHintAnimation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLocalCoords(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;
    setStrokeCount((c) => c + 1);
    drawSegment(pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
    markCheckpointsAlongSegment(pt, pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || completedRef.current) return;
    const pt = getLocalCoords(e);
    const prev = lastPointRef.current || pt;
    drawSegment(prev, pt);
    markCheckpointsAlongSegment(prev, pt);
    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handlePlayGuide = () => {
    stopHintAnimation();
    audioEngine.speakArabic(currentLetter.letterName, db.settings);
    if (checkpointsRef.current.length === 0) return;

    let idx = 0;
    setHintIndex(0);
    hintTimerRef.current = window.setInterval(() => {
      idx += 1;
      if (idx >= checkpointsRef.current.length) {
        stopHintAnimation();
      } else {
        setHintIndex(idx);
      }
    }, 65);
  };

  const handlePrevLetter = () => {
    audioEngine.stopAllSpeech();
    audioEngine.playTapSound(db.settings);
    setCurrentIndex(
      (prev) => (prev - 1 + ARABIC_LETTERS.length) % ARABIC_LETTERS.length
    );
  };

  const handleNextLetter = () => {
    audioEngine.stopAllSpeech();
    audioEngine.playTapSound(db.settings);
    setCurrentIndex((prev) => (prev + 1) % ARABIC_LETTERS.length);
  };

  const dpr =
    typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden w-full flex flex-col justify-between px-4 sm:px-6 py-4">
      <CelebrationOverlay
        visible={showCelebration}
        title="أحسنت في الكتابة!"
        subtitle={`${currentLetter.letterName} — ${currentLetter.exampleWord} (+1 نجمة)`}
      />

      {/* Modern Top Bar */}
      <header className="max-w-4xl w-full mx-auto flex items-center gap-4 shrink-0">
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

        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-700">
            <span>تتبّع كامل حرف ({currentLetter.letterName})</span>
            <span className="tabular-nums text-emerald-700">
              {coveragePercent}%
            </span>
          </div>
          <div className="w-full h-4 rounded-full bg-white border border-sky-200 overflow-hidden p-0.5 shadow-inner">
            <div
              className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-sky-500 transition-all duration-150"
              style={{ width: `${Math.max(4, coveragePercent)}%` }}
            />
          </div>
        </div>

        <div className="px-3.5 py-1.5 rounded-2xl bg-amber-100 border-2 border-amber-300 border-b-4 flex items-center gap-1.5 text-amber-800 font-display text-lg font-extrabold shrink-0 tabular-nums">
          <Star
            className="w-5 h-5 fill-amber-400 text-amber-500"
            aria-hidden="true"
          />
          <span>{db.stars}</span>
        </div>
      </header>

      {/* Center Tracing Stage */}
      <main className="flex-1 min-h-0 flex flex-col items-center justify-center py-2">
        {!isCompleted ? (
          <div className="w-full max-w-xl flex flex-col items-center gap-3">
            <div className="text-center">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                ارسم كامل حرف ({currentLetter.letterName}) مع نقاطه
              </h1>
              <p className="text-xs sm:text-sm font-bold text-slate-600 mt-0.5">
                {needsRemainingSegments
                  ? `رائع! بقي رسم النقاط أو الأجزاء المتبقية (${remainingPointsCount})`
                  : 'مرّر القلم على كامل الحرف وكل نقاطه حتى تضيء كلها بالأخضر'}
              </p>
            </div>

            {/* Interactive Drawing Easel */}
            <div className="relative w-full max-w-[290px] sm:max-w-[320px] xl:max-w-[348px] aspect-square rounded-[2.25rem] bg-white border-2 border-sky-100 border-b-[8px] border-b-sky-200 shadow-md overflow-hidden select-none">
              <svg
                viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <line
                  x1="24"
                  y1={CANVAS_SIZE / 2}
                  x2={CANVAS_SIZE - 24}
                  y2={CANVAS_SIZE / 2}
                  stroke="#E0F2FE"
                  strokeWidth="2.5"
                  strokeDasharray="8 8"
                />
                <text
                  x={CANVAS_SIZE / 2}
                  y={CANVAS_SIZE / 2 + 12}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#F0F9FF"
                  stroke="#BAE6FD"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                  style={{
                    fontFamily: 'Cairo, Tajawal, sans-serif',
                    fontWeight: 800,
                    fontSize: '225px',
                  }}
                >
                  {currentLetter.character}
                </text>

                {checkpoints.map((pt, idx) => {
                  const isSecondary = pt.componentId > 0;
                  return (
                    <circle
                      key={idx}
                      cx={pt.x}
                      cy={pt.y}
                      r={pt.covered ? 5 : isSecondary ? 6.5 : 4.5}
                      fill={
                        pt.covered
                          ? '#22C55E'
                          : isSecondary
                          ? '#F59E0B'
                          : '#94A3B8'
                      }
                      opacity={pt.covered ? 0.92 : isSecondary ? 0.88 : 0.68}
                    />
                  );
                })}

                {hintIndex !== null && checkpoints[hintIndex] && (
                  <g>
                    <circle
                      cx={checkpoints[hintIndex].x}
                      cy={checkpoints[hintIndex].y}
                      r="14"
                      fill="#EA580C"
                      opacity="0.3"
                    />
                    <circle
                      cx={checkpoints[hintIndex].x}
                      cy={checkpoints[hintIndex].y}
                      r="8"
                      fill="#EA580C"
                    />
                  </g>
                )}
              </svg>

              <canvas
                ref={canvasRef}
                width={CANVAS_SIZE * dpr}
                height={CANVAS_SIZE * dpr}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ touchAction: 'none' }}
                aria-label={`لوحة رسم حرف ${currentLetter.letterName}`}
                className="relative z-10 w-full h-full cursor-crosshair"
              />
            </div>

            {/* Crayon Color Picker */}
            <div
              className="flex items-center justify-center gap-2.5 bg-white/80 px-4 py-2 rounded-2xl border border-sky-100"
              aria-label="اختر لون القلم"
            >
              {BRUSH_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  aria-label={color.label}
                  aria-pressed={brushColor === color.hex}
                  onClick={() => {
                    audioEngine.playTapSound(db.settings);
                    setBrushColor(color.hex);
                  }}
                  className={`w-8 h-8 rounded-full border-3 transition-transform cursor-pointer ${
                    brushColor === color.hex
                      ? 'border-slate-900 scale-115 shadow-sm ring-2 ring-sky-200'
                      : 'border-white shadow-xs hover:scale-105'
                  }`}
                  style={{ backgroundColor: color.hex }}
                />
              ))}
            </div>

            {/* Tactile Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
              <button
                type="button"
                onClick={handlePlayGuide}
                className="tactile-push min-h-[46px] px-4 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 border-2 border-amber-600 border-b-[5px] border-b-amber-700 text-white font-display font-extrabold text-sm flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>شاهد كيف يُكتب</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  audioEngine.speakArabic(currentLetter.letterName, db.settings)
                }
                className="tactile-push min-h-[46px] px-4 py-2 rounded-2xl bg-sky-500 hover:bg-sky-400 border-2 border-sky-600 border-b-[5px] border-b-sky-700 text-white font-display font-extrabold text-sm flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>اسمع الحرف</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioEngine.playTapSound(db.settings);
                  resetCurrentLetter();
                }}
                className="tactile-push min-h-[46px] px-4 py-2 rounded-2xl bg-white hover:bg-sky-50 border-2 border-sky-200 border-b-[5px] border-b-sky-300 text-slate-700 font-display font-extrabold text-sm flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Eraser className="w-4 h-4 text-rose-500" aria-hidden="true" />
                <span>مسح</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-2xl bg-white border-2 border-emerald-300 border-b-[8px] border-b-emerald-400 rounded-[2.25rem] p-5 sm:p-7 space-y-5 text-center shadow-md">
            <div className="flex items-center justify-center gap-2.5 text-emerald-700">
              <CheckCircle2
                className="w-8 h-8 text-emerald-600"
                aria-hidden="true"
              />
              <span className="font-display text-2xl sm:text-3xl font-extrabold">
                رائع! رسمت الحرف كاملاً بإتقان!
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="bg-emerald-50/70 rounded-2xl border-2 border-emerald-200 p-4 flex flex-col items-center justify-center gap-1.5">
                <span
                  className="font-display text-[104px] sm:text-[120px] font-extrabold leading-none"
                  style={{ color: currentLetter.accentColor }}
                >
                  {currentLetter.character}
                </span>
                <div className="font-display text-3xl font-extrabold text-slate-900">
                  {currentLetter.exampleWord}
                </div>
                <div className="text-sm font-bold text-slate-500">
                  ({currentLetter.letterName})
                </div>
              </div>

              <div className="flex flex-col items-center gap-3">
                <LetterIllustration
                  letter={currentLetter}
                  className="w-full h-44 sm:h-48"
                />
                <button
                  type="button"
                  onClick={() =>
                    audioEngine.speakLetterAndWord(currentLetter, db.settings)
                  }
                  className="tactile-push w-full min-h-[46px] px-4 py-2 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-200 border-b-4 border-b-sky-300 text-sky-900 font-display font-extrabold text-base flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 text-sky-600" aria-hidden="true" />
                  <span>اسمع {currentLetter.exampleWord}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={resetCurrentLetter}
                className="tactile-push min-h-[48px] px-6 py-2 rounded-2xl bg-white hover:bg-sky-50 border-2 border-sky-200 border-b-4 border-b-sky-300 text-slate-800 font-display text-base font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <Eraser className="w-4 h-4" aria-hidden="true" />
                <span>أعد الرسم</span>
              </button>

              <button
                type="button"
                onClick={handleNextLetter}
                className="tactile-push min-h-[48px] px-8 py-2 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 text-white font-display text-lg font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <span>الحرف التالي</span>
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Prev/Next Letter Stepper */}
      <footer className="max-w-xl w-full mx-auto flex items-center justify-between gap-4 shrink-0">
        <button
          type="button"
          onClick={handlePrevLetter}
          className="tactile-push min-h-[44px] px-4 py-1.5 rounded-2xl bg-white hover:bg-sky-50 border-2 border-sky-200 border-b-4 border-b-sky-300 text-slate-800 font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 text-sky-600" aria-hidden="true" />
          <span>الحرف السابق</span>
        </button>

        <span className="px-3.5 py-1 rounded-xl bg-white/90 border border-sky-200 text-xs sm:text-sm font-extrabold text-slate-700 tabular-nums">
          حرف {currentIndex + 1} من {ARABIC_LETTERS.length}
        </span>

        <button
          type="button"
          onClick={handleNextLetter}
          className="tactile-push min-h-[44px] px-4 py-1.5 rounded-2xl bg-white hover:bg-sky-50 border-2 border-sky-200 border-b-4 border-b-sky-300 text-slate-800 font-display font-extrabold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
        >
          <span>الحرف التالي</span>
          <ArrowLeft className="w-4 h-4 text-sky-600" aria-hidden="true" />
        </button>
      </footer>
    </div>
  );
};
