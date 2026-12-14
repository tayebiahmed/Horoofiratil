import { useCallback, useEffect, useState } from 'react';
import { Award, X } from 'lucide-react';
import { audioEngine } from './audio/AudioEngine';
import { speechRecognitionEngine } from './recognition/SpeechRecognitionEngine';
import {
  clearDatabase,
  evaluateAchievements,
  loadDatabase,
  saveDatabase,
} from './data/database';
import { AchievementRecord, AppSettings, AppView, GameId } from './models/types';
import { TopNav } from './components/TopNav';
import { HomeView } from './ui/home/HomeView';
import { VoiceLearnView } from './ui/learning/VoiceLearnView';
import { TraceLetterView } from './ui/tracing/TraceLetterView';
import { TashkeelView } from './ui/tashkeel/TashkeelView';
import { WordSplittingView } from './ui/words/WordSplittingView';
import { LettersGalleryView } from './ui/letters/LettersGalleryView';
import { LevelsView } from './ui/levels/LevelsView';
import { GamesHubView } from './ui/games/GamesHubView';
import { AchievementsView } from './ui/progress/AchievementsView';
import { ParentDashboardView } from './ui/parent/ParentDashboardView';
import { StoriesView } from './ui/stories/StoriesView';
import { ChildSetupModal } from './components/ChildSetupModal';
import { MathLearningView } from './ui/math/MathLearningView';

export default function App() {
  const [db, setDb] = useState(() => loadDatabase());
  const [currentView, setCurrentView] = useState<AppView>('home');
  const [showNameModal, setShowNameModal] = useState(
    () => !db.settings.isChildSetupDone
  );
  const [selectedLearnLetterId, setSelectedLearnLetterId] = useState<
    number | undefined
  >(undefined);
  const [selectedGameId, setSelectedGameId] = useState<GameId | null>(null);
  const [unlockedToast, setUnlockedToast] = useState<AchievementRecord | null>(
    null
  );

  // Track active learning time locally in 15s intervals
  useEffect(() => {
    const interval = window.setInterval(() => {
      setDb((prev) => {
        const updated = {
          ...prev,
          totalLearningSeconds: prev.totalLearningSeconds + 15,
        };
        saveDatabase(updated);
        return updated;
      });
    }, 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (db.settings.soundEnabled && db.settings.isChildSetupDone) {
      audioEngine.prefetchEncouragement(db.settings.childName);
    }
  }, [db.settings.soundEnabled, db.settings.isChildSetupDone, db.settings.childName]);

  const handleRecordAttempt = useCallback(
    (letterId: number, isCorrect: boolean, isSimilarGame: boolean = false) => {
      setDb((prev) => {
        const existing = prev.progress[letterId] || {
          letterId,
          attempts: 0,
          correctAnswers: 0,
          lastLearnedAt: null,
          mastered: false,
        };
        const nextCorrect = existing.correctAnswers + (isCorrect ? 1 : 0);
        const nextState = {
          ...prev,
          stars: prev.stars + (isCorrect ? 1 : 0),
          similarGameCorrectCount:
            prev.similarGameCorrectCount +
            (isCorrect && isSimilarGame ? 1 : 0),
          progress: {
            ...prev.progress,
            [letterId]: {
              ...existing,
              attempts: existing.attempts + 1,
              correctAnswers: nextCorrect,
              lastLearnedAt: Date.now(),
              mastered: existing.mastered || nextCorrect >= 1,
            },
          },
        };

        const { nextState: evaluated, newlyUnlocked } =
          evaluateAchievements(nextState);
        saveDatabase(evaluated);

        if (newlyUnlocked.length > 0) {
          setUnlockedToast(newlyUnlocked[0]);
        }

        return evaluated;
      });
    },
    []
  );

  const handleSaveSession = useCallback(
    (correctCount: number, incorrectCount: number, startedAt: number) => {
      setDb((prev) => {
        const session = {
          id: `ses_${Date.now()}`,
          mode: 'جلسة نطق الحروف',
          startedAt,
          completedAt: Date.now(),
          correctCount,
          incorrectCount,
        };
        const next = {
          ...prev,
          sessions: [session, ...prev.sessions].slice(0, 50),
        };
        saveDatabase(next);
        return next;
      });
    },
    []
  );

  const handleUpdateSettings = useCallback((partial: Partial<AppSettings>) => {
    setDb((prev) => {
      const next = {
        ...prev,
        settings: {
          ...prev.settings,
          ...partial,
        },
      };
      saveDatabase(next);
      return next;
    });
  }, []);


  const handleEarnMathStar = useCallback((count: number) => {
    setDb((prev) => {
      const next = {
        ...prev,
        stars: prev.stars + count,
        mathStars: prev.mathStars + count,
        mathExercisesCompleted: prev.mathExercisesCompleted + 1,
      };
      saveDatabase(next);
      return next;
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = clearDatabase();
    setDb(fresh);
  }, []);

  const handleSaveChildName = useCallback(
    (newName: string) => {
      handleUpdateSettings({ childName: newName, isChildSetupDone: true });
      setShowNameModal(false);
    },
    [handleUpdateSettings]
  );

  const handleNavigate = (view: AppView) => {
    audioEngine.stopAllSpeech();
    speechRecognitionEngine.stopListening();
    if (view !== 'learn' && view !== 'trace' && view !== 'tashkeel' && view !== 'word_splitting') {
      setSelectedLearnLetterId(undefined);
    }
    if (view !== 'games') {
      setSelectedGameId(null);
    }
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLesson = useCallback((view: AppView, letterId?: number) => {
    audioEngine.stopAllSpeech();
    speechRecognitionEngine.stopListening();
    setSelectedLearnLetterId(letterId);
    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isFullScreenLesson =
    currentView === 'learn' ||
    currentView === 'trace' ||
    currentView === 'tashkeel' ||
    currentView === 'word_splitting';

  return (
    <div
      className={`min-h-dvh flex flex-col text-slate-900 ${
        isFullScreenLesson ? '' : 'pb-16 md:pb-0'
      }`}
    >
      {!isFullScreenLesson && (
        <TopNav
          currentView={currentView}
          childName={db.settings.childName}
          soundEnabled={db.settings.soundEnabled}
          onNavigate={handleNavigate}
          onToggleSound={() => {
            const nextSound = !db.settings.soundEnabled;
            if (!nextSound) {
              audioEngine.stopAllSpeech();
            }
            handleUpdateSettings({ soundEnabled: nextSound });
          }}
          onOpenNameSetup={() => setShowNameModal(true)}
        />
      )}

      <main className="flex-1">
        {currentView === 'home' && (
          <HomeView
            db={db}
            onNavigate={handleNavigate}
            onOpenNameSetup={() => setShowNameModal(true)}
            onStartLetterLesson={(letterId) => openLesson('learn', letterId)}
            onStartTraceLesson={(letterId) => openLesson('trace', letterId)}
            onStartTashkeelLesson={(letterId) => openLesson('tashkeel', letterId)}
            onStartWordSplittingLesson={(letterId) =>
              openLesson('word_splitting', letterId)
            }
          />
        )}

        {currentView === 'learn' && (
          <VoiceLearnView
            db={db}
            initialLetterId={selectedLearnLetterId}
            onRecordAttempt={handleRecordAttempt}
            onSaveSession={handleSaveSession}
            onBackHome={() => handleNavigate('home')}
          />
        )}

        {currentView === 'trace' && (
          <TraceLetterView
            db={db}
            initialLetterId={selectedLearnLetterId}
            onRecordAttempt={handleRecordAttempt}
            onBackHome={() => handleNavigate('home')}
          />
        )}

        {currentView === 'tashkeel' && (
          <TashkeelView
            db={db}
            initialLetterId={selectedLearnLetterId}
            onRecordAttempt={(id, ok) => handleRecordAttempt(id, ok)}
            onBackHome={() => handleNavigate('home')}
          />
        )}

        {currentView === 'word_splitting' && (
          <WordSplittingView
            db={db}
            initialLetterId={selectedLearnLetterId}
            onBackHome={() => handleNavigate('home')}
          />
        )}

        {currentView === 'stories' && (
          <StoriesView
            db={db}
            onNavigateHome={() => handleNavigate('home')}
          />
        )}

        {currentView === 'letters' && (
          <LettersGalleryView
            db={db}
            initialFilter="all"
            onPracticeLetterWithMic={(letterId) => openLesson('learn', letterId)}
            onTraceLetter={(letterId) => openLesson('trace', letterId)}
            onPracticeTashkeel={(letterId) => openLesson('tashkeel', letterId)}
          />
        )}

        {currentView === 'review' && (
          <LettersGalleryView
            db={db}
            initialFilter="review"
            onPracticeLetterWithMic={(letterId) => openLesson('learn', letterId)}
            onTraceLetter={(letterId) => openLesson('trace', letterId)}
            onPracticeTashkeel={(letterId) => openLesson('tashkeel', letterId)}
          />
        )}

        {currentView === 'levels' && (
          <LevelsView
            db={db}
            onStartVoiceLearning={() => handleNavigate('learn')}
            onRecordAttempt={(id, ok) => handleRecordAttempt(id, ok)}
            onOpenParentSettings={() => handleNavigate('parent')}
          />
        )}

        {currentView === 'games' && (
          <GamesHubView
            db={db}
            initialGameId={selectedGameId}
            onLaunchSpeakGame={() => handleNavigate('learn')}
            onRecordAttempt={handleRecordAttempt}
          />
        )}

        {currentView === 'math' && (
          <MathLearningView onBack={() => handleNavigate('home')} onEarnStar={handleEarnMathStar} stars={db.mathStars} settings={db.settings} />
        )}

        {currentView === 'achievements' && <AchievementsView db={db} />}

        {currentView === 'parent' && (
          <ParentDashboardView
            db={db}
            onUpdateSettings={handleUpdateSettings}
            onResetProgress={handleResetProgress}
            onPracticeReviewLetters={() => handleNavigate('review')}
            onJumpToLetter={(letterId) => openLesson('learn', letterId)}
          />
        )}
      </main>

      {/* Achievement Unlock Celebration Banner */}
      {unlockedToast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 max-w-sm bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 shadow-lg flex items-center gap-3"
        >
          <div className="w-11 h-11 rounded-xl bg-amber-400 text-amber-950 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-amber-800">أحسنت يا {db.settings.childName || "بطل"}! وسام جديد!</div>
            <div className="font-display text-base font-extrabold text-slate-900 truncate">
              {unlockedToast.title}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUnlockedToast(null)}
            aria-label="إغلاق التنبيه"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Child Name Setup Modal */}
      {showNameModal && (
        <ChildSetupModal
          settings={db.settings}
          canClose={db.settings.isChildSetupDone}
          onClose={() => setShowNameModal(false)}
          onSaveName={handleSaveChildName}
        />
      )}
    </div>
  );
}
