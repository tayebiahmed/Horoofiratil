import React, { useEffect, useState } from 'react';
import { Check, Sparkles, Volume2, X } from 'lucide-react';
import { audioEngine } from '../audio/AudioEngine';
import { AppSettings } from '../models/types';

interface ChildSetupModalProps {
  settings: AppSettings;
  canClose?: boolean;
  onClose?: () => void;
  onSaveName: (name: string) => void;
}

const POPULAR_NAMES = [
  'محمد',
  'أحمد',
  'فاطمة',
  'سارة',
  'مريم',
  'علي',
  'يوسف',
  'رتيل',
  'جميل',
  'أصيل',
  'نور',
  'عمر',
];

export const ChildSetupModal: React.FC<ChildSetupModalProps> = ({
  settings,
  canClose = false,
  onClose,
  onSaveName,
}) => {
  const [nameInput, setNameInput] = useState(settings.childName || 'محمد');
  const [error, setError] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      audioEngine.speakArabic(
        'مرحباً بك في حروفي الذكية! ما هو اسمك يا بطل؟',
        settings
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [settings]);

  const handleSelectPopularName = (name: string) => {
    setNameInput(name);
    setError(false);
    audioEngine.speakArabic(`أهلاً يا ${name}`, settings);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    const arabicOnlyRegex = /^[\u0600-\u06FF\s]+$/;
    if (!trimmed || !arabicOnlyRegex.test(trimmed)) {
      setError(true);
      audioEngine.speakArabic('يرجى إدخال اسم باللغة العربية يا بطل', settings);
      return;
    }
    setError(false);
    audioEngine.speakArabic(`أهلاً بك يا ${trimmed}! هيا نبدأ!`, settings);
    onSaveName(trimmed);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-[2rem] border-2 border-sky-200 p-6 sm:p-8 max-w-lg w-full shadow-2xl text-center space-y-5 relative my-auto">
        {canClose && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 left-5 w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="w-24 h-24 rounded-3xl overflow-hidden border-2 border-sky-200 mx-auto shadow-md bg-sky-50">
          <img
            src="/src/assets/images/mascot_avatar_modern_1797002548767.jpg"
            alt="المرشد حكيم"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            ما هو اسمك يا بطل؟
          </h1>
          <p className="text-sm sm:text-base font-medium text-slate-600">
            اختر اسمك الجميل أو اكتبه بالعربية لنشجعك به في كل لعبة!
          </p>
        </div>

        <div className="space-y-2 text-right">
          <span className="text-xs font-extrabold text-slate-500 block text-center">
            اختر اسمك بلمسة واحدة:
          </span>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {POPULAR_NAMES.map((name) => {
              const isSelected = nameInput.trim() === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => handleSelectPopularName(name)}
                  className={`min-h-[44px] rounded-xl font-display text-sm sm:text-base font-extrabold border-2 border-b-4 transition-all flex items-center justify-center gap-1 cursor-pointer tactile-push ${
                    isSelected
                      ? 'bg-sky-600 text-white border-sky-700 border-b-sky-800'
                      : 'bg-sky-50/60 text-slate-800 border-sky-100 border-b-sky-200 hover:bg-sky-100'
                  }`}
                >
                  {isSelected && <Check className="w-4 h-4" />}
                  <span>{name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                setError(false);
              }}
              placeholder="أو اكتب اسمك بالعربية هنا"
              className="w-full min-h-[54px] px-4 py-2 rounded-2xl border-2 border-sky-200 text-center text-2xl font-display font-extrabold text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-100"
              maxLength={20}
            />
            {error && (
              <p className="text-xs font-extrabold text-rose-600 text-center">
                يرجى إدخال اسم صحيح باللغة العربية فقط.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (nameInput.trim()) {
                audioEngine.speakArabic(`أهلاً بك يا ${nameInput.trim()}`, settings);
              }
            }}
            className="min-h-[40px] px-4 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-800 font-display text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            <span>استمع لنطق اسمي</span>
          </button>

          <button
            type="submit"
            className="w-full min-h-[58px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-600 border-b-[6px] border-b-emerald-700 text-white font-display text-xl sm:text-2xl font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer tactile-push"
          >
            <Sparkles className="w-6 h-6" aria-hidden="true" />
            <span>ابدأ المغامرة يا {nameInput.trim() || 'بطل'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
