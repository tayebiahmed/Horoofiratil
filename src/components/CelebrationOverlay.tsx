import React, { useMemo } from 'react';
import { Sparkles, Star } from 'lucide-react';

interface CelebrationOverlayProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

const CONFETTI_COLORS = [
  '#10B981',
  '#F59E0B',
  '#0EA5E9',
  '#8B5CF6',
  '#FACC15',
  '#F43F5E',
];

export const CelebrationOverlay: React.FC<CelebrationOverlayProps> = ({
  visible,
  title = 'أحسنت يا بطل!',
  subtitle,
  compact = false,
}) => {
  const particles = useMemo(
    () =>
      Array.from({ length: compact ? 14 : 24 }, (_, idx) => ({
        id: idx,
        left: `${6 + ((idx * 37) % 88)}%`,
        delay: `${(idx % 6) * 0.07}s`,
        duration: `${1.15 + (idx % 4) * 0.18}s`,
        color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
        size: idx % 2 === 0 ? 10 : 8,
        drift: idx % 2 === 0 ? '18px' : '-18px',
      })),
    [compact]
  );

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden flex items-start justify-center pt-10 sm:pt-14"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="huroofi-confetti-piece absolute top-0 rounded-full"
          style={
            {
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size * 1.4}px`,
              backgroundColor: p.color,
              animationDelay: p.delay,
              animationDuration: p.duration,
              '--confetti-drift': p.drift,
            } as React.CSSProperties
          }
        />
      ))}

      <div className="huroofi-pop-badge bg-white/95 backdrop-blur-md border-2 border-emerald-400 border-b-[6px] border-b-emerald-500 rounded-3xl px-6 py-4 shadow-xl flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-400 text-amber-950 flex items-center justify-center shrink-0">
          <Star className="w-7 h-7 fill-amber-950" />
        </div>
        <div className="text-right">
          <div className="font-display text-xl sm:text-2xl font-extrabold text-emerald-700 flex items-center gap-1.5">
            <span>{title}</span>
            <Sparkles className="w-5 h-5 text-amber-500" />
          </div>
          {subtitle && (
            <div className="text-sm font-bold text-slate-600">{subtitle}</div>
          )}
        </div>
      </div>
    </div>
  );
};
