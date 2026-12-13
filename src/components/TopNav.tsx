import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calculator,
  Gamepad2,
  Home,
  Layers,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import { AppView } from '../models/types';
import mascotAvatar from '../assets/images/mascot_avatar_modern_1797002548767.jpg';

interface TopNavProps {
  currentView: AppView;
  childName?: string;
  soundEnabled: boolean;
  onNavigate: (view: AppView) => void;
  onToggleSound: () => void;
  onOpenNameSetup?: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'letters', label: 'الحروف' },
  { id: 'stories', label: 'القصص' },
  { id: 'games', label: 'الألعاب' },
  { id: 'math', label: 'الرياضيات' },
  { id: 'levels', label: 'المستويات' },
  { id: 'achievements', label: 'إنجازاتي' },
];

export const TopNav: React.FC<TopNavProps> = ({
  currentView,
  childName,
  soundEnabled,
  onNavigate,
  onToggleSound,
  onOpenNameSetup,
}) => {
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return audioEngine.subscribeSpeaking(setIsSpeaking);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-xl border-b border-sky-100 shadow-[0_6px_24px_-12px_rgba(2,132,199,0.2)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-full flex items-center justify-between gap-2 sm:gap-6">
          {/* Zone 1: Tactile Brand Emblem + Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 sm:gap-2.5 font-display text-base sm:text-2xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-400 border-b-3 border-sky-700 text-white flex items-center justify-center text-lg font-extrabold shadow-xs">
              أ
            </span>
            <span>حروفي الذكية</span>
          </button>

          {/* Zone 2: Sleek Segmented Track Navigation */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden md:flex items-center gap-1 p-1 bg-sky-50/90 border border-sky-100 rounded-2xl text-sm font-extrabold"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                currentView === item.id ||
                (item.id === 'letters' && currentView === 'review');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`px-3.5 py-1.5 rounded-xl whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white text-sky-700 shadow-xs border-b-2 border-sky-400'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Sound Reactive Control + Child Chip + Parent Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'كتم الصوت' : 'تشغيل الصوت'}
              title={soundEnabled ? 'الصوت الموحد مفعل' : 'الصوت مكتوم'}
              className={`h-10 px-3 rounded-xl border border-b-3 flex items-center gap-1.5 transition-all cursor-pointer ${
                soundEnabled
                  ? 'bg-sky-50 border-sky-200 border-b-sky-300 text-sky-700 hover:bg-sky-100'
                  : 'bg-slate-100 border-slate-200 border-b-slate-300 text-slate-500 hover:bg-slate-200'
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  {isSpeaking && (
                    <span className="flex items-center gap-0.5 h-3.5" aria-hidden="true">
                      <span className="w-0.5 h-2.5 bg-sky-500 rounded-full huroofi-wave-bar" />
                      <span
                        className="w-0.5 h-3.5 bg-sky-600 rounded-full huroofi-wave-bar"
                        style={{ animationDelay: '0.15s' }}
                      />
                      <span
                        className="w-0.5 h-2 bg-sky-500 rounded-full huroofi-wave-bar"
                        style={{ animationDelay: '0.3s' }}
                      />
                    </span>
                  )}
                </>
              ) : (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {childName && onOpenNameSetup && (
              <button
                type="button"
                onClick={onOpenNameSetup}
                title="تغيير اسم الطفل"
                className="hidden sm:inline-flex h-10 pl-3 pr-1.5 rounded-xl text-sm font-extrabold whitespace-nowrap shrink-0 transition-all border border-emerald-200 border-b-3 border-b-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 items-center gap-2 cursor-pointer"
              >
                <img
                  src={mascotAvatar}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-lg object-cover border border-emerald-300"
                />
                <span>{childName}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('parent')}
              className={`h-10 px-3.5 rounded-xl text-sm font-extrabold whitespace-nowrap shrink-0 transition-all flex items-center gap-1.5 border border-b-3 cursor-pointer ${
                currentView === 'parent'
                  ? 'bg-slate-900 border-slate-950 text-white'
                  : 'bg-white border-slate-200 border-b-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span className="hidden min-[380px]:inline">ولي الأمر</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom thumb-zone navigation */}
      <nav
        aria-label="التنقل السريع"
        className="huroofi-mobile-nav md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-xl border-t border-sky-100"
      >
        <div className="grid grid-cols-6 h-14 items-center">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold ${
              currentView === 'home' ? 'text-sky-600' : 'text-slate-500'
            }`}
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            <span>الرئيسية</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('letters')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold ${
              currentView === 'letters' || currentView === 'review'
                ? 'text-sky-600'
                : 'text-slate-500'
            }`}
          >
            <BookOpen className="w-4 h-4" aria-hidden="true" />
            <span>الحروف</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('math')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold ${currentView === 'math' ? 'text-amber-600' : 'text-slate-500'}`}
          >
            <Calculator className="w-4 h-4" aria-hidden="true" />
            <span>الحساب</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('stories')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold ${
              currentView === 'stories' ? 'text-sky-600' : 'text-slate-500'
            }`}
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
            <span>القصص</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('games')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold ${
              currentView === 'games' ? 'text-sky-600' : 'text-slate-500'
            }`}
          >
            <Gamepad2 className="w-4 h-4" aria-hidden="true" />
            <span>الألعاب</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('achievements')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold ${
              currentView === 'achievements' ? 'text-sky-600' : 'text-slate-500'
            }`}
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            <span>إنجازاتي</span>
          </button>
        </div>
      </nav>
    </>
  );
};
