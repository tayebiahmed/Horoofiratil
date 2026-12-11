import React, { useState } from 'react';

interface MascotGuideProps {
  message: string;
  mood?: 'happy' | 'listening' | 'celebrate' | 'encourage';
  compact?: boolean;
}

export const MascotGuide: React.FC<MascotGuideProps> = ({
  message,
  mood = 'happy',
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const moodRing =
    mood === 'celebrate'
      ? 'border-[#58CC02] bg-[#D7FFB8]/60 shadow-sm'
      : mood === 'listening'
      ? 'border-[#1CB0F6] bg-sky-50'
      : mood === 'encourage'
      ? 'border-[#FF9600] bg-amber-50'
      : 'border-violet-200 bg-white';

  return (
    <div
      className={`flex items-center gap-4 rounded-2xl border-2 p-4 transition-all ${moodRing}`}
    >
      <div
        className={`${
          compact ? 'w-14 h-14' : 'w-20 h-20'
        } shrink-0 rounded-2xl overflow-hidden border-2 border-amber-200 bg-amber-50 flex items-center justify-center transition-transform ${
          mood === 'celebrate' ? 'animate-bounce' : ''
        }`}
      >
        {!imgFailed ? (
          <img
            src="/src/assets/images/mascot_guide_owl_1796903257622.jpg"
            alt="المرشد حكيم"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <svg viewBox="0 0 64 64" className="w-12 h-12" aria-hidden="true">
            <circle cx="32" cy="34" r="22" fill="#B45309" />
            <circle cx="24" cy="30" r="6" fill="#FFFFFF" />
            <circle cx="40" cy="30" r="6" fill="#FFFFFF" />
            <circle cx="24" cy="30" r="3" fill="#1E293B" />
            <circle cx="40" cy="30" r="3" fill="#1E293B" />
            <polygon points="29,36 35,36 32,42" fill="#F59E0B" />
          </svg>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-xs font-extrabold text-violet-700 mb-1">
          حكيم صديق الحروف
        </div>
        <p className="text-sm sm:text-base font-bold text-slate-800 leading-relaxed">
          {message}
        </p>
      </div>
    </div>
  );
};
