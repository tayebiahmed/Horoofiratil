import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Star,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { CelebrationOverlay } from '../../components/CelebrationOverlay';
import { LetterIllustration } from '../../components/LetterIllustration';
import { HuroofiDatabaseState } from '../../data/database';
import { ARABIC_LETTERS } from '../../data/lettersData';
import {
  ArabicLetter,
  RecognitionEvaluation,
  RecognitionState,
} from '../../models/types';
import {
  evaluateSpokenLetter,
  speechRecognitionEngine,
} from '../../recognition/SpeechRecognitionEngine';

interface VoiceLearnViewProps {
  db: HuroofiDatabaseState;
  initialLetterId?: number;
  reviewOnly?: boolean;
  onRecordAttempt: (letterId: number, isCorrect: boolean) => void;
  onSaveSession: (
    correctCount: number,
    incorrectCount: number,
    startedAt: number
  ) => void;
  onBackHome: () => void;
}

export const VoiceLearnView: React.FC<VoiceLearnViewProps> = ({
  db,
  initialLetterId,
  reviewOnly = false,
  onRecordAttempt,
  onSaveSession,
  onBackHome,
}) => {
  const letterPool = React.useMemo(() => {
    if (reviewOnly) {
      const needsReview = ARABIC_LETTERS.filter((l) => {
        const p = db.progress[l.id];
        return p && p.attempts > 0 && !p.mastered;
      });
      if (needsReview.length > 0) return needsReview;
    }
    return ARABIC_LETTERS;
  }, [db.progress, reviewOnly]);

  const [currentIndex, setCurrentIndex] = useState(() => {
    if (initialLetterId) {
      const idx = letterPool.findIndex((l) => l.id === initialLetterId);
      return idx >= 0 ? idx : 0;
    }
    const firstUnmastered = letterPool.findIndex(
      (l) => !db.progress[l.id]?.mastered
    );
    return firstUnmastered >= 0 ? firstUnmastered : 0;
  });

  const [sessionCompletedCount, setSessionCompletedCount] = useState(0);
  const [recognitionState, setRecognitionState] =
    useState<RecognitionState>('IDLE');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [evaluation, setEvaluation] = useState<RecognitionEvaluation | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [autoAdvanceSeconds, setAutoAdvanceSeconds] = useState<number | null>(
    null
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [manualReviewPending, setManualReviewPending] = useState(false);

  const sessionStartRef = useRef<number>(Date.now());
  const sessionStatsRef = useRef<{ correct: number; incorrect: number }>({
    correct: 0,
    incorrect: 0,
  });
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const recognitionSessionIdRef = useRef<number>(0);

  const currentLetter: ArabicLetter =
    letterPool[currentIndex] || ARABIC_LETTERS[0];
  const speechSupported = speechRecognitionEngine.isSupported();

  useEffect(() => {
    return audioEngine.subscribeSpeaking(setIsSpeaking);
  }, []);

  const clearAutoAdvanceTimers = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setAutoAdvanceSeconds(null);
  }, []);

  const handleNextLetter = useCallback(() => {
    recognitionSessionIdRef.current += 1;
    clearAutoAdvanceTimers();
    setManualReviewPending(false);
    audioEngine.stopAllSpeech();
    speechRecognitionEngine.stopListening();
    setRecognitionState('IDLE');
    setIsAnalyzing(false);
    setAudioLevel(0);
    setEvaluation(null);
    setErrorMessage('');
    setCurrentIndex((prev) => (prev + 1) % letterPool.length);
  }, [clearAutoAdvanceTimers, letterPool.length]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      recognitionSessionIdRef.current += 1;
      clearAutoAdvanceTimers();
      speechRecognitionEngine.release?.();
      audioEngine.stopAllSpeech();
      if (
        sessionStatsRef.current.correct > 0 ||
        sessionStatsRef.current.incorrect > 0
      ) {
        onSaveSession(
          sessionStatsRef.current.correct,
          sessionStatsRef.current.incorrect,
          sessionStartRef.current
        );
      }
    };
  }, [clearAutoAdvanceTimers, onSaveSession]);

  useEffect(() => {
    audioEngine.prefetchEncouragement(db.settings.childName);
  }, [db.settings.childName]);

  useEffect(() => {
    if (!db.settings.soundEnabled) return;
    audioEngine.prefetchArabic(currentLetter.letterName);
    audioEngine.prefetchArabic(currentLetter.exampleWord);
  }, [
    db.settings.soundEnabled,
    currentLetter.letterName,
    currentLetter.exampleWord,
  ]);

  const handleEvaluationResult = (result: RecognitionEvaluation) => {
    if (!isMountedRef.current) return;
    setIsAnalyzing(false);
    setAudioLevel(0);
    setEvaluation(result);
    setRecognitionState(result.state);
    if (result.rawTranscript === 'LOCAL_AUDIO_CAPTURE') {
      setManualReviewPending(true);
      return;
    }
    setManualReviewPending(false);

    if (result.state === 'CORRECT') {
      clearAutoAdvanceTimers();
      sessionStatsRef.current.correct += 1;
      setSessionCompletedCount((c) => c + 1);
      onRecordAttempt(currentLetter.id, true);

      // Keep the successful letter on screen until the child chooses to continue.
      // This prevents short speech clips or timing fallbacks from skipping learning content.
      audioEngine.speakChildPraise(
        db.settings,
        `${currentLetter.letterName}، ${currentLetter.exampleWord}`
      );
      // Keep the personalized spoken praise playing; a later chime would cancel it.
    } else if (result.state === 'INCORRECT') {
      sessionStatsRef.current.incorrect += 1;
      onRecordAttempt(currentLetter.id, false);
      audioEngine.speakChildRetry(db.settings);
    } else if (result.state === 'UNCLEAR') {
      audioEngine.speakChildRetry(db.settings);
    }
  };

  const confirmOfflinePronunciation = (isCorrect: boolean) => {
    setManualReviewPending(false);
    setEvaluation({
      state: isCorrect ? 'CORRECT' : 'INCORRECT',
      rawTranscript: 'تأكيد يدوي دون إنترنت',
      normalizedTranscript: '',
      confidence: 1,
      feedbackTitle: isCorrect ? 'أكد ولي الأمر النطق الصحيح' : 'لنحاول مرة أخرى',
      feedbackMessage: isCorrect ? 'تم تسجيل التقدم محلياً.' : 'استمع إلى المقطع ثم أعد المحاولة.',
    });
    setRecognitionState(isCorrect ? 'CORRECT' : 'INCORRECT');
    if (isCorrect) {
      sessionStatsRef.current.correct += 1;
      setSessionCompletedCount((count) => count + 1);
      onRecordAttempt(currentLetter.id, true);
      audioEngine.speakChildPraise(db.settings);
    } else {
      sessionStatsRef.current.incorrect += 1;
      onRecordAttempt(currentLetter.id, false);
      audioEngine.speakChildRetry(db.settings);
    }
  };

  const handleStartMic = async () => {
    const sessionId = ++recognitionSessionIdRef.current;
    clearAutoAdvanceTimers();
    setManualReviewPending(false);
    audioEngine.stopAllSpeech();
    setErrorMessage('');
    setEvaluation(null);
    setAudioLevel(0);
    await speechRecognitionEngine.startListening(currentLetter, {
      onStateChange: (nextState) => {
        if (isMountedRef.current && sessionId === recognitionSessionIdRef.current) {
          setRecognitionState(nextState);
        }
      },
      onAudioLevel: (lvl) => {
        if (isMountedRef.current && sessionId === recognitionSessionIdRef.current) {
          setAudioLevel(lvl);
        }
      },
      onAnalyzingChange: (analyzing) => {
        if (isMountedRef.current && sessionId === recognitionSessionIdRef.current) {
          setIsAnalyzing(analyzing);
        }
      },
      onResult: (res) => {
        if (isMountedRef.current && sessionId === recognitionSessionIdRef.current) {
          handleEvaluationResult(res);
        }
      },
      onError: (errState, msg) => {
        if (!isMountedRef.current || sessionId !== recognitionSessionIdRef.current) {
          return;
        }
        setIsAnalyzing(false);
        setAudioLevel(0);
        setRecognitionState(errState);
        setErrorMessage(msg);
      },
    });
  };

  const lessonGoal = 5;
  const lessonStepProgress = Math.min(
    100,
    Math.round(((sessionCompletedCount % lessonGoal) / lessonGoal) * 100) ||
      (recognitionState === 'CORRECT' ? 20 : 8)
  );

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden w-full flex flex-col justify-between px-4 sm:px-8 py-4 sm:py-5">
      <CelebrationOverlay
        visible={recognitionState === 'CORRECT'}
        title={'أحسنت يا ' + (db.settings.childName || 'بطل') + '! ممتاز!'}
        subtitle={`${currentLetter.character} — ${currentLetter.exampleWord} (+1 نجمة)`}
      />

      {/* Modern Full-Screen Top Bar */}
      <header className="max-w-4xl w-full mx-auto flex items-center gap-4 shrink-0">
        <button
          type="button"
          onClick={() => {
            recognitionSessionIdRef.current += 1;
            clearAutoAdvanceTimers();
            speechRecognitionEngine.release?.();
            audioEngine.stopAllSpeech();
            onBackHome();
          }}
          aria-label="العودة للرئيسية"
          className="tactile-push w-11 h-11 rounded-2xl border-2 border-sky-200 border-b-4 border-b-sky-300 bg-white hover:bg-sky-50 text-slate-700 flex items-center justify-center shrink-0 transition-all cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex-1 h-4.5 rounded-full bg-white border border-sky-200 overflow-hidden p-0.5 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-l from-emerald-400 to-sky-500 transition-all duration-300"
            style={{
              width: `${
                recognitionState === 'CORRECT' &&
                sessionCompletedCount % lessonGoal === 0
                  ? 100
                  : lessonStepProgress
              }%`,
            }}
          />
        </div>

        <div className="px-3.5 py-1.5 rounded-2xl bg-amber-100 border-2 border-amber-300 border-b-4 flex items-center gap-1.5 text-amber-800 font-display text-lg font-extrabold shrink-0 tabular-nums">
          <Star
            className="w-5 h-5 fill-amber-400 text-amber-500"
            aria-hidden="true"
          />
          <span>{db.stars}</span>
        </div>
      </header>

      {/* Center Stage: Giant Letter Card + Mic Button */}
      <main className="flex-1 min-h-0 flex flex-col items-center justify-center py-3">
        <div className="w-full max-w-2xl flex flex-col items-center text-center gap-5">
          {recognitionState !== 'CORRECT' ? (
            <>
              <div
                className="w-60 h-60 sm:w-72 sm:h-72 rounded-[2.75rem] flex flex-col items-center justify-center border-2 border-b-[10px] select-none shadow-md transition-transform bg-white relative"
                style={{
                  backgroundColor: currentLetter.softBgColor,
                  borderColor: currentLetter.accentColor + '77',
                }}
              >
                <span
                  className="font-display text-[148px] sm:text-[178px] font-extrabold leading-none"
                  style={{ color: currentLetter.accentColor }}
                >
                  {currentLetter.character}
                </span>
                <span className="font-display text-base sm:text-lg font-extrabold text-slate-700 mt-1">
                  حرف {currentLetter.letterName}
                </span>
              </div>

              <div className="w-full max-w-md space-y-2.5">
                <div className="flex items-stretch gap-2.5">
                  <button
                    type="button"
                    onClick={
                      isAnalyzing
                        ? undefined
                        : recognitionState === 'LISTENING'
                        ? () => speechRecognitionEngine.finishListening?.()
                        : handleStartMic
                    }
                    disabled={!speechSupported || isAnalyzing}
                    className={`tactile-push flex-1 min-h-[68px] px-5 py-3.5 rounded-2xl font-display text-xl sm:text-2xl font-extrabold border-2 border-b-[6px] transition-all flex items-center justify-center gap-3 cursor-pointer shadow-sm ${
                      !speechSupported || isAnalyzing
                        ? 'bg-slate-200 border-slate-300 border-b-slate-400 text-slate-600 cursor-wait'
                        : recognitionState === 'LISTENING'
                        ? 'bg-sky-500 border-sky-600 border-b-sky-700 text-white ring-4 ring-sky-200'
                        : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-600 border-b-emerald-700 text-white'
                    }`}
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2
                          className="w-7 h-7 animate-spin"
                          aria-hidden="true"
                        />
                        <span>أتحقق من النطق...</span>
                      </>
                    ) : recognitionState === 'LISTENING' ? (
                      <>
                        <MicOff className="w-7 h-7" aria-hidden="true" />
                        <span>تحدث الآن... (إنهاء)</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-7 h-7" aria-hidden="true" />
                        <span>سجّل نطقك دون إنترنت</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.speakArabic(
                        currentLetter.letterName,
                        db.settings
                      )
                    }
                    title={`استمع لحرف ${currentLetter.letterName}`}
                    aria-label={`استمع لحرف ${currentLetter.letterName}`}
                    className={`tactile-push w-[68px] min-h-[68px] rounded-2xl border-2 border-b-[6px] flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-sm ${
                      isSpeaking
                        ? 'bg-amber-400 border-amber-500 border-b-amber-600 text-amber-950'
                        : 'bg-white hover:bg-sky-50 border-sky-200 border-b-sky-300 text-sky-600'
                    }`}
                  >
                    <Volume2 className="w-7 h-7" aria-hidden="true" />
                  </button>
                </div>

                <div className="h-3 flex items-center">
                  {recognitionState === 'LISTENING' && !isAnalyzing && (
                    <div
                      className="w-full h-2.5 rounded-full bg-sky-100 overflow-hidden p-0.5"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full bg-sky-500 transition-all duration-75"
                        style={{
                          width: `${Math.max(12, Math.round(audioLevel * 100))}%`,
                        }}
                      />
                    </div>
                  )}
                </div>

                {!speechSupported && (
                  <button
                    type="button"
                    onClick={() =>
                      handleEvaluationResult(
                        evaluateSpokenLetter(
                          currentLetter,
                          currentLetter.letterName,
                          0.95
                        )
                      )
                    }
                    className="tactile-push w-full min-h-[50px] px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 text-white font-display font-extrabold text-lg cursor-pointer"
                  >
                    تأكيد النطق الصحيح
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="w-full bg-white border-2 border-emerald-300 border-b-[8px] border-b-emerald-400 rounded-[2.25rem] p-5 sm:p-7 space-y-5 shadow-md">
              <div className="flex items-center justify-center gap-2.5 text-emerald-700">
                <CheckCircle2
                  className="w-8 h-8 text-emerald-600"
                  aria-hidden="true"
                />
                <span className="font-display text-2xl sm:text-3xl font-extrabold">
                  أحسنت! ممتاز!
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="bg-emerald-50/70 rounded-2xl border-2 border-emerald-200 p-4 flex flex-col items-center justify-center gap-1.5">
                  <span
                    className="font-display text-[104px] sm:text-[124px] font-extrabold leading-none"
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

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div className="text-sm font-extrabold text-emerald-900">
                  {autoAdvanceSeconds !== null
                    ? 'جاري الانتقال للحرف التالي...'
                    : 'أحسنت! خذ وقتك، ثم اضغط الحرف التالي.'}
                </div>
                <button
                  type="button"
                  onClick={handleNextLetter}
                  className="tactile-push w-full sm:w-auto min-h-[52px] px-8 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-600 border-b-[5px] border-b-emerald-700 text-white font-display text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>الحرف التالي</span>
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Fixed-height Bottom Retry / Permission Area */}
      <footer className="max-w-2xl w-full mx-auto min-h-[72px] shrink-0 flex items-center justify-center">
        {recognitionState === 'INCORRECT' && (
          <div className="w-full px-4 py-3 rounded-2xl bg-rose-50 border-2 border-rose-200 border-b-4 flex items-center justify-center gap-3 text-rose-800 shadow-xs">
            <XCircle
              className="w-6 h-6 text-rose-600 shrink-0"
              aria-hidden="true"
            />
            <div className="text-right">
              <div className="font-display text-base sm:text-lg font-extrabold">
                أعد يا {db.settings.childName}!
              </div>
              <div className="text-xs font-bold text-rose-700">
                قل «{currentLetter.letterName}» أو «{currentLetter.exampleWord}» بصوت واضح
              </div>
            </div>
          </div>
        )}

        {recognitionState === 'UNCLEAR' && (
          manualReviewPending ? (
            <div className="w-full rounded-2xl bg-amber-50 border-2 border-amber-200 p-3 text-center shadow-xs">
              <div className="font-extrabold text-amber-950">تم التقاط صوتك محلياً دون إنترنت.</div>
              <div className="mt-1 text-xs font-bold text-amber-800">استمع إلى النطق المرجعي، ثم اطلب من ولي أمرك تأكيد المحاولة.</div>
              <div className="mt-3 flex justify-center gap-2">
                <button type="button" onClick={() => confirmOfflinePronunciation(true)} className="rounded-xl bg-emerald-600 px-4 py-2 font-black text-white">النطق صحيح</button>
                <button type="button" onClick={() => confirmOfflinePronunciation(false)} className="rounded-xl bg-rose-600 px-4 py-2 font-black text-white">أعد المحاولة</button>
              </div>
            </div>
          ) : (
            <div className="w-full px-4 py-3 rounded-2xl bg-amber-50 border-2 border-amber-200 border-b-4 flex items-center justify-center gap-3 text-amber-950 shadow-xs">
              <RotateCcw className="w-5 h-5 text-amber-700 shrink-0" aria-hidden="true" />
              <div className="text-right">
                <div className="font-display text-base font-extrabold">أعد يا {db.settings.childName}!</div>
                <div className="text-xs font-bold text-amber-800">قل «{currentLetter.letterName}» أو «{currentLetter.exampleWord}» بصوت واضح</div>
              </div>
            </div>
          )
        )}

        {(recognitionState === 'PERMISSION_REQUIRED' ||
          recognitionState === 'ERROR') && (
          <div className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-sky-100 border-b-4 flex items-center justify-center gap-3 text-slate-800 text-sm font-bold shadow-xs">
            <AlertCircle
              className="w-5 h-5 text-amber-600 shrink-0"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
        )}
      </footer>
    </div>
  );
};
