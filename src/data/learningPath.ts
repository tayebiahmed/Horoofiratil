import { ARABIC_LETTERS } from './lettersData';
import { ArabicLetter } from '../models/types';

export interface LearningUnit {
  id: number;
  title: string;
  subtitle: string;
  bannerBg: string;
  bannerBorder: string;
  accentHex: string;
  letterIds: number[];
}

export const LEARNING_UNITS: LearningUnit[] = [
  {
    id: 1,
    title: 'الوحدة الأولى: الحروف الأولى',
    subtitle: 'ألف · باء · تاء · ثاء',
    bannerBg: 'bg-[#58CC02]',
    bannerBorder: 'border-[#46A302]',
    accentHex: '#58CC02',
    letterIds: [1, 2, 3, 4],
  },
  {
    id: 2,
    title: 'الوحدة الثانية: عائلة الجيم والدال',
    subtitle: 'جيم · حاء · خاء · دال · ذال',
    bannerBg: 'bg-[#1CB0F6]',
    bannerBorder: 'border-[#0B89C7]',
    accentHex: '#1CB0F6',
    letterIds: [5, 6, 7, 8, 9],
  },
  {
    id: 3,
    title: 'الوحدة الثالثة: الحروف السريعة والصفير',
    subtitle: 'راء · زاي · سين · شين · صاد · ضاد',
    bannerBg: 'bg-[#CE82FF]',
    bannerBorder: 'border-[#A855F7]',
    accentHex: '#A855F7',
    letterIds: [10, 11, 12, 13, 14, 15],
  },
  {
    id: 4,
    title: 'الوحدة الرابعة: الحروف المفخمة والعين',
    subtitle: 'طاء · ظاء · عين · غين',
    bannerBg: 'bg-[#FF9600]',
    bannerBorder: 'border-[#D97706]',
    accentHex: '#FF9600',
    letterIds: [16, 17, 18, 19],
  },
  {
    id: 5,
    title: 'الوحدة الخامسة: حروف الكلمات اليومية',
    subtitle: 'فاء · قاف · كاف · لام · ميم · نون',
    bannerBg: 'bg-[#0EA5E9]',
    bannerBorder: 'border-[#0284C7]',
    accentHex: '#0EA5E9',
    letterIds: [20, 21, 22, 23, 24, 25],
  },
  {
    id: 6,
    title: 'الوحدة السادسة: ختام الأبجدية',
    subtitle: 'هاء · واو · ياء',
    bannerBg: 'bg-[#EC4899]',
    bannerBorder: 'border-[#DB2777]',
    accentHex: '#EC4899',
    letterIds: [26, 27, 28],
  },
];

export function getUnitLetters(unit: LearningUnit): ArabicLetter[] {
  return unit.letterIds
    .map((id) => ARABIC_LETTERS.find((l) => l.id === id))
    .filter((l): l is ArabicLetter => Boolean(l));
}
