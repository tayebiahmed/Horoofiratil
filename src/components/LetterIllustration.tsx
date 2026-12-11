import React, { useEffect, useState } from 'react';
import { ArabicLetter } from '../models/types';

interface LetterIllustrationProps {
  letter: ArabicLetter;
  className?: string;
}

function renderStorybookSvg(svgKey: string, accent: string): React.ReactNode {
  switch (svgKey) {
    case 'bear':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="bear-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F5F3FF" />
              <stop offset="100%" stopColor="#EDE9FE" />
            </linearGradient>
            <radialGradient id="bear-fur" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#92400E" />
            </radialGradient>
          </defs>
          <rect width="160" height="120" rx="16" fill="url(#bear-sky)" />
          <ellipse cx="80" cy="108" rx="68" ry="18" fill="#BBF7D0" />
          <circle cx="50" cy="34" r="14" fill="#92400E" />
          <circle cx="50" cy="34" r="7" fill="#FDE68A" />
          <circle cx="110" cy="34" r="14" fill="#92400E" />
          <circle cx="110" cy="34" r="7" fill="#FDE68A" />
          <circle cx="80" cy="64" r="34" fill="url(#bear-fur)" />
          <ellipse cx="80" cy="74" rx="16" ry="12" fill="#FEF3C7" />
          <circle cx="66" cy="56" r="4.5" fill="#1E293B" />
          <circle cx="67.5" cy="54.5" r="1.5" fill="#FFFFFF" />
          <circle cx="94" cy="56" r="4.5" fill="#1E293B" />
          <circle cx="95.5" cy="54.5" r="1.5" fill="#FFFFFF" />
          <ellipse cx="58" cy="68" rx="5" ry="3" fill="#FCA5A5" opacity="0.6" />
          <ellipse cx="102" cy="68" rx="5" ry="3" fill="#FCA5A5" opacity="0.6" />
          <ellipse cx="80" cy="70" rx="6" ry="4" fill="#451A03" />
          <path d="M74 78 Q80 83 86 78" stroke="#78350F" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'corn':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#FEFCE8" />
          <ellipse cx="80" cy="106" rx="60" ry="14" fill="#DCFCE7" />
          <ellipse cx="80" cy="54" rx="20" ry="34" fill="#FACC15" stroke="#EAB308" strokeWidth="2" />
          <line x1="65" y1="36" x2="95" y2="36" stroke="#CA8A04" strokeWidth="2.2" />
          <line x1="62" y1="48" x2="98" y2="48" stroke="#CA8A04" strokeWidth="2.2" />
          <line x1="62" y1="60" x2="98" y2="60" stroke="#CA8A04" strokeWidth="2.2" />
          <line x1="65" y1="72" x2="95" y2="72" stroke="#CA8A04" strokeWidth="2.2" />
          <line x1="73" y1="22" x2="73" y2="82" stroke="#EAB308" strokeWidth="1.5" />
          <line x1="87" y1="22" x2="87" y2="82" stroke="#EAB308" strokeWidth="1.5" />
          <path d="M58 58 Q56 96 80 100 Q46 92 46 54 Z" fill="#22C55E" />
          <path d="M102 58 Q104 96 80 100 Q114 92 114 54 Z" fill="#16A34A" />
          <circle cx="72" cy="48" r="2.8" fill="#422006" />
          <circle cx="88" cy="48" r="2.8" fill="#422006" />
          <path d="M74 56 Q80 61 86 56" stroke="#713F12" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'pomegranate':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="pom-grad" cx="38%" cy="34%" r="65%">
              <stop offset="0%" stopColor="#F87171" />
              <stop offset="65%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#991B1B" />
            </radialGradient>
          </defs>
          <rect width="160" height="120" rx="16" fill="#FFF1F2" />
          <ellipse cx="80" cy="102" rx="46" ry="9" fill="#FECDD3" />
          <polygon points="70,28 75,16 80,24 85,16 90,28" fill="#B91C1C" />
          <circle cx="80" cy="64" r="34" fill="url(#pom-grad)" />
          <ellipse cx="64" cy="50" rx="7" ry="12" fill="#FECACA" opacity="0.45" transform="rotate(-22 64 50)" />
          <circle cx="92" cy="66" r="4" fill="#991B1B" opacity="0.55" />
          <circle cx="84" cy="76" r="3.5" fill="#991B1B" opacity="0.55" />
          <circle cx="96" cy="75" r="3" fill="#991B1B" opacity="0.55" />
          <ellipse cx="100" cy="28" rx="11" ry="5.5" fill="#22C55E" transform="rotate(-24 100 28)" />
        </svg>
      );
    case 'giraffe':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#FFFBEB" />
          <ellipse cx="80" cy="110" rx="72" ry="16" fill="#D9F99D" />
          <rect x="70" y="42" width="18" height="66" rx="9" fill="#FBBF24" />
          <ellipse cx="96" cy="94" rx="24" ry="15" fill="#F59E0B" />
          <circle cx="76" cy="34" r="16" fill="#FBBF24" />
          <ellipse cx="64" cy="36" rx="9" ry="7" fill="#FEF3C7" />
          <line x1="73" y1="20" x2="70" y2="10" stroke="#92400E" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="83" y1="20" x2="86" y2="10" stroke="#92400E" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="70" cy="10" r="3" fill="#78350F" />
          <circle cx="86" cy="10" r="3" fill="#78350F" />
          <circle cx="74" cy="31" r="3" fill="#1E293B" />
          <circle cx="75" cy="30" r="1" fill="#FFFFFF" />
          <circle cx="79" cy="60" r="4.5" fill="#B45309" />
          <circle cx="80" cy="78" r="5" fill="#B45309" />
          <circle cx="98" cy="92" r="5.5" fill="#B45309" />
        </svg>
      );
    case 'fish':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="sea-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
            <linearGradient id="fish-body" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
          </defs>
          <rect width="160" height="120" rx="16" fill="url(#sea-bg)" />
          <path d="M24 106 Q56 96 86 106 T144 106" stroke="#7DD3FC" strokeWidth="4" fill="none" />
          <polygon points="32,60 56,40 56,80" fill="#0369A1" />
          <ellipse cx="86" cy="60" rx="34" ry="22" fill="url(#fish-body)" />
          <path d="M74 39 Q86 24 98 40" fill="#FACC15" />
          <ellipse cx="80" cy="66" rx="12" ry="7" fill="#FDE047" opacity="0.9" />
          <circle cx="105" cy="54" r="5" fill="#FFFFFF" />
          <circle cx="106" cy="54" r="2.6" fill="#0F172A" />
          <path d="M106 66 Q112 70 116 65" stroke="#0C4A6E" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="132" cy="40" r="4" fill="#FFFFFF" opacity="0.7" />
          <circle cx="138" cy="28" r="2.8" fill="#FFFFFF" opacity="0.7" />
        </svg>
      );
    case 'rocket':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#1E1B4B" />
          <circle cx="28" cy="26" r="2" fill="#FDE047" />
          <circle cx="128" cy="30" r="2.5" fill="#FDE047" />
          <circle cx="136" cy="76" r="2" fill="#E0E7FF" />
          <circle cx="34" cy="86" r="1.8" fill="#E0E7FF" />
          <polygon points="80,14 98,46 62,46" fill="#EF4444" />
          <rect x="62" y="46" width="36" height="40" rx="6" fill="#F8FAFC" />
          <circle cx="80" cy="64" r="10" fill="#38BDF8" stroke="#4F46E5" strokeWidth="3" />
          <circle cx="77" cy="61" r="3" fill="#E0F2FE" />
          <polygon points="62,68 46,88 62,86" fill="#EF4444" />
          <polygon points="98,68 114,88 98,86" fill="#EF4444" />
          <polygon points="70,86 80,108 90,86" fill="#F97316" />
          <polygon points="74,86 80,100 86,86" fill="#FACC15" />
        </svg>
      );
    case 'frog':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#ECFDF5" />
          <ellipse cx="80" cy="96" rx="58" ry="14" fill="#38BDF8" opacity="0.35" />
          <ellipse cx="80" cy="92" rx="46" ry="10" fill="#16A34A" />
          <circle cx="58" cy="40" r="13" fill="#22C55E" />
          <circle cx="102" cy="40" r="13" fill="#22C55E" />
          <circle cx="58" cy="40" r="7" fill="#FFFFFF" />
          <circle cx="102" cy="40" r="7" fill="#FFFFFF" />
          <circle cx="58" cy="40" r="3.5" fill="#0F172A" />
          <circle cx="102" cy="40" r="3.5" fill="#0F172A" />
          <ellipse cx="80" cy="68" rx="36" ry="23" fill="#4ADE80" />
          <ellipse cx="80" cy="75" rx="22" ry="12" fill="#DCFCE7" />
          <ellipse cx="52" cy="66" rx="6" ry="3.5" fill="#FCA5A5" opacity="0.65" />
          <ellipse cx="108" cy="66" rx="6" ry="3.5" fill="#FCA5A5" opacity="0.65" />
          <path d="M62 66 Q80 78 98 66" stroke="#14532D" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'plane':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#E0F2FE" />
          <ellipse cx="38" cy="30" rx="20" ry="10" fill="#FFFFFF" />
          <ellipse cx="122" cy="26" rx="22" ry="10" fill="#FFFFFF" />
          <path d="M28 66 L124 48 Q138 48 134 58 L36 76 Z" fill="#0EA5E9" />
          <polygon points="66,58 90,22 102,24 84,55" fill="#38BDF8" />
          <polygon points="68,69 90,98 98,94 82,66" fill="#0284C7" />
          <polygon points="28,66 18,46 32,48 40,64" fill="#EF4444" />
          <circle cx="114" cy="54" r="4" fill="#FEF08A" />
          <circle cx="96" cy="57" r="3.2" fill="#FFFFFF" />
          <circle cx="80" cy="60" r="3.2" fill="#FFFFFF" />
        </svg>
      );
    case 'envelope':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#F5F3FF" />
          <rect x="30" y="30" width="100" height="64" rx="10" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="3.5" />
          <polyline points="30,34 80,68 130,34" fill="none" stroke="#7C3AED" strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx="80" cy="66" r="9" fill="#F43F5E" />
          <path d="M77 66 L80 69 L84 63" stroke="#FFFFFF" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'bird':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#E0F2FE" />
          <path d="M18 96 Q80 86 142 96" stroke="#92400E" strokeWidth="6" fill="none" strokeLinecap="round" />
          <circle cx="34" cy="90" r="7" fill="#22C55E" />
          <ellipse cx="76" cy="66" rx="28" ry="20" fill="#38BDF8" />
          <circle cx="98" cy="48" r="15" fill="#0EA5E9" />
          <polygon points="112,46 126,51 112,55" fill="#F59E0B" />
          <ellipse cx="68" cy="66" rx="15" ry="9" fill="#BAE6FD" />
          <circle cx="102" cy="45" r="3" fill="#0F172A" />
          <circle cx="103" cy="44" r="1" fill="#FFFFFF" />
        </svg>
      );
    case 'gazelle':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#FEF3C7" />
          <ellipse cx="80" cy="108" rx="68" ry="16" fill="#BBF7D0" />
          <path d="M68 32 Q60 12 52 14" stroke="#78350F" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M92 32 Q100 12 108 14" stroke="#78350F" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="56" cy="40" rx="10" ry="5" fill="#D97706" transform="rotate(-20 56 40)" />
          <ellipse cx="104" cy="40" rx="10" ry="5" fill="#D97706" transform="rotate(20 104 40)" />
          <ellipse cx="80" cy="60" rx="22" ry="28" fill="#F59E0B" />
          <ellipse cx="80" cy="74" rx="11" ry="12" fill="#FEF3C7" />
          <circle cx="70" cy="54" r="3.5" fill="#1E293B" />
          <circle cx="90" cy="54" r="3.5" fill="#1E293B" />
          <ellipse cx="80" cy="70" rx="4.5" ry="3" fill="#78350F" />
        </svg>
      );
    case 'butterfly':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#FDF2F8" />
          <ellipse cx="52" cy="48" rx="24" ry="20" fill="#EC4899" />
          <ellipse cx="108" cy="48" rx="24" ry="20" fill="#EC4899" />
          <ellipse cx="56" cy="78" rx="18" ry="15" fill="#F472B6" />
          <ellipse cx="104" cy="78" rx="18" ry="15" fill="#F472B6" />
          <circle cx="50" cy="46" r="7" fill="#FDE047" />
          <circle cx="110" cy="46" r="7" fill="#FDE047" />
          <circle cx="56" cy="78" r="5" fill="#38BDF8" />
          <circle cx="104" cy="78" r="5" fill="#38BDF8" />
          <rect x="76" y="34" width="8" height="56" rx="4" fill="#4C1D95" />
          <path d="M78 34 Q70 20 62 22" stroke="#4C1D95" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M82 34 Q90 20 98 22" stroke="#4C1D95" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'moon':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#1E1B4B" />
          <circle cx="80" cy="60" r="34" fill="#FEF08A" />
          <circle cx="68" cy="48" r="6" fill="#FDE047" />
          <circle cx="94" cy="68" r="5" fill="#FDE047" />
          <circle cx="78" cy="74" r="3.5" fill="#FACC15" />
          <circle cx="69" cy="57" r="3" fill="#78350F" />
          <circle cx="91" cy="57" r="3" fill="#78350F" />
          <path d="M73 66 Q80 71 87 66" stroke="#78350F" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <circle cx="30" cy="28" r="3" fill="#FACC15" />
          <circle cx="132" cy="34" r="3" fill="#FACC15" />
          <circle cx="122" cy="88" r="2.2" fill="#FDE047" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#F0FDFA" />
          <rect x="26" y="34" width="108" height="62" rx="8" fill="#0F766E" />
          <path d="M32 32 Q56 24 80 34 L80 90 Q56 80 32 88 Z" fill="#FFFFFF" stroke="#14B8A6" strokeWidth="2" />
          <path d="M128 32 Q104 24 80 34 L80 90 Q104 80 128 88 Z" fill="#F8FAFC" stroke="#0D9488" strokeWidth="2" />
          <line x1="44" y1="48" x2="70" y2="52" stroke="#14B8A6" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="44" y1="62" x2="70" y2="66" stroke="#99F6E4" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="90" y1="52" x2="116" y2="48" stroke="#14B8A6" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="90" y1="66" x2="116" y2="62" stroke="#99F6E4" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'lemon':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#FEFCE8" />
          <ellipse cx="80" cy="96" rx="44" ry="8" fill="#FEF08A" />
          <ellipse cx="80" cy="64" rx="38" ry="26" fill="#FACC15" stroke="#EAB308" strokeWidth="2.5" />
          <circle cx="42" cy="64" r="5" fill="#FACC15" />
          <circle cx="118" cy="64" r="5" fill="#FACC15" />
          <ellipse cx="88" cy="34" rx="13" ry="6.5" fill="#22C55E" transform="rotate(-18 88 34)" />
          <ellipse cx="64" cy="54" rx="8" ry="4" fill="#FEF9C3" opacity="0.8" transform="rotate(-18 64 54)" />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#FFFBEB" />
          <path d="M36 78 Q82 106 120 34 Q96 72 36 78 Z" fill="#FACC15" stroke="#EAB308" strokeWidth="3.5" strokeLinejoin="round" />
          <rect x="116" y="28" width="8" height="8" rx="2.5" fill="#78350F" />
          <path d="M52 72 Q84 78 106 46" stroke="#FEF08A" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'palm':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#ECFDF5" />
          <ellipse cx="80" cy="108" rx="64" ry="14" fill="#FDE68A" />
          <path d="M78 104 Q84 72 80 44" stroke="#92400E" strokeWidth="11" fill="none" strokeLinecap="round" />
          <path d="M80 42 Q48 26 36 48" stroke="#16A34A" strokeWidth="8" fill="none" strokeLinecap="round" />
          <path d="M80 42 Q112 26 124 48" stroke="#16A34A" strokeWidth="8" fill="none" strokeLinecap="round" />
          <path d="M80 42 Q56 16 44 26" stroke="#22C55E" strokeWidth="7" fill="none" strokeLinecap="round" />
          <path d="M80 42 Q104 16 116 26" stroke="#22C55E" strokeWidth="7" fill="none" strokeLinecap="round" />
          <circle cx="72" cy="48" r="4.5" fill="#78350F" />
          <circle cx="88" cy="48" r="4.5" fill="#78350F" />
        </svg>
      );
    case 'crescent':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#2E1065" />
          <path d="M90 22 A36 36 0 1 0 110 86 A28 28 0 1 1 90 22 Z" fill="#FACC15" />
          <polygon points="110,36 113,44 121,44 115,49 117,57 110,52 103,57 105,49 99,44 107,44" fill="#FEF08A" />
          <circle cx="32" cy="30" r="2.5" fill="#E9D5FF" />
          <circle cx="132" cy="84" r="2.2" fill="#E9D5FF" />
        </svg>
      );
    case 'rose':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#FFF1F2" />
          <line x1="80" y1="60" x2="80" y2="104" stroke="#16A34A" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="64" cy="84" rx="11" ry="5.5" fill="#22C55E" transform="rotate(-22 64 84)" />
          <ellipse cx="96" cy="82" rx="11" ry="5.5" fill="#22C55E" transform="rotate(22 96 82)" />
          <circle cx="68" cy="44" r="14" fill="#F43F5E" />
          <circle cx="92" cy="44" r="14" fill="#F43F5E" />
          <circle cx="80" cy="54" r="14" fill="#FB7185" />
          <circle cx="80" cy="41" r="10" fill="#E11D48" />
          <path d="M74 40 Q80 35 86 40" stroke="#FECDD3" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'hand':
      return (
        <svg viewBox="0 0 160 120" className="w-full h-full" aria-hidden="true">
          <rect width="160" height="120" rx="16" fill="#EFF6FF" />
          <rect x="60" y="54" width="42" height="42" rx="14" fill="#FDBA74" stroke="#FB923C" strokeWidth="2" />
          <rect x="60" y="28" width="8" height="32" rx="4" fill="#FDBA74" stroke="#FB923C" strokeWidth="1.5" />
          <rect x="71" y="22" width="8" height="36" rx="4" fill="#FDBA74" stroke="#FB923C" strokeWidth="1.5" />
          <rect x="82" y="25" width="8" height="34" rx="4" fill="#FDBA74" stroke="#FB923C" strokeWidth="1.5" />
          <rect x="93" y="34" width="8" height="28" rx="4" fill="#FDBA74" stroke="#FB923C" strokeWidth="1.5" />
          <rect x="46" y="60" width="16" height="8" rx="4" fill="#FDBA74" stroke="#FB923C" strokeWidth="1.5" transform="rotate(-28 54 64)" />
        </svg>
      );
    default:
      return (
        <div
          className="w-full h-full flex items-center justify-center font-display text-5xl font-bold"
          style={{ color: accent }}
        >
          {svgKey}
        </div>
      );
  }
}

export const LetterIllustration: React.FC<LetterIllustrationProps> = ({
  letter,
  className = 'w-full h-40',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [letter.id, letter.imagePath]);

  if (letter.imagePath && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden rounded-[1.5rem] border-2 border-sky-100 border-b-4 border-b-sky-200 shadow-sm ${className}`}
        style={{ backgroundColor: letter.softBgColor }}
      >
        <img
          src={letter.imagePath}
          alt={`${letter.letterName} - ${letter.exampleWord}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-200 hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden rounded-[1.5rem] border-2 border-sky-100 border-b-4 border-b-sky-200 p-2 shadow-sm ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 25%, #FFFFFFCC 0%, ${letter.softBgColor} 100%)`,
      }}
    >
      {renderStorybookSvg(letter.svgKey, letter.accentColor)}
    </div>
  );
};
