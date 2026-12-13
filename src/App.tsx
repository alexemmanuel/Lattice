import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  RotateCcw,
  Swords,
  Undo2,
  User as LucideUser,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { auth } from './firebase';
import {
  ChallengeBannerInfo,
  DailyRunSummary,
  DailyScoreEntry,
  GridCoord,
  PlayerProfile,
  PlayerTrack,
  StageCompletionRecord,
} from './types/game';
import {
  computeDailyScore,
  coordKey,
  evaluatePath,
  formatCountdown,
  formatDurationMs,
  formatReadableDate,
  generateDailyGauntlet,
  getChallengeNumber,
  getMsUntilNextUtcDay,
  getTodayUtcDateKey,
  isAdjacent,
} from './engine/pictureEngine';
import { soundEngine } from './engine/sound';
import {
  ensureAndUpdateProfileIdentity,
  fetchMyAssociationDailyScore,
  fetchMyDailyScore,
  fetchMyQuoteDailyScore,
  fetchUserProfile,
  publishAssociationDailyResultAtomic,
  publishDailyResultAtomic,
  publishQuoteDailyResultAtomic,
  subscribeAssociationDailyLeaderboard,
  subscribeDailyLeaderboard,
  subscribeGlobalProfiles,
  subscribeQuoteDailyLeaderboard,
} from './services/firestoreService';
import { QuoteDailyScoreEntry, QuoteDailySummary } from './types/quote';
import { AssociationDailyScoreEntry, AssociationDailySummary } from './types/association';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PictureBoard } from './components/PictureBoard';
import { DailySummaryPanel } from './components/DailySummaryPanel';
import { LeaderboardView } from './components/LeaderboardView';
import { PracticeView } from './components/PracticeView';
import { QuoteLatticeView } from './components/QuoteLatticeView';
import { AssociationLatticeView } from './components/AssociationLatticeView';
import { HowToPlayView } from './components/HowToPlayView';
import { ProfileModal } from './components/ProfileModal';
import { AuthModal } from './components/AuthModal';
import { LegalView } from './components/LegalView';
import { CrossSpannersIcon } from './components/CrossSpannersIcon';
import { ThemeIcon } from './components/ThemeIcon';

type NavTab =
  | 'daily'
  | 'quote'
  | 'associations'
  | 'leaderboard'
  | 'guide'
  | 'privacy'
  | 'terms';
type ThemeMode = 'light' | 'dark';

function localSummaryStorageKey(dateKey: string): string {
  return `lattice_fullboard_daily_v3_${dateKey}`;
}

function parseChallengeParams(): ChallengeBannerInfo | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const scoreRaw = params.get('challenge');
  const by = params.get('by');
  const date = params.get('date');
  const timeRaw = params.get('time');
  if (!scoreRaw || !by) return null;
  const targetScore = Number(scoreRaw);
  const targetTimeMs = Number(timeRaw || 60000);
  if (!Number.isFinite(targetScore) || targetScore < 100 || targetScore > 1000) return null;
  return {
    challengerName: by.slice(0, 32),
    targetScore: Math.round(targetScore),
    targetTimeMs: Number.isFinite(targetTimeMs) ? targetTimeMs : 60000,
    dateKey: date || getTodayUtcDateKey(),
  };
}

function LatticeApp() {
  const todayKey = useMemo(() => getTodayUtcDateKey(), []);
  const challengeNumber = useMemo(() => getChallengeNumber(todayKey), [todayKey]);
  const dailyStages = useMemo(() => generateDailyGauntlet(todayKey), [todayKey]);
  const challengeBanner = useMemo(() => parseChallengeParams(), []);

  // Navigation & Global State
  const [activeTab, setActiveTab] = useState<NavTab>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const page = params.get('page');
      if (page === 'privacy') return 'privacy';
      if (page === 'terms') return 'terms';
      const mode = params.get('mode');
      if (mode === 'quote') return 'quote';
      if (mode === 'association') return 'associations';
    }
    return 'daily';
  });
  const [pictureMode, setPictureMode] = useState<'daily' | 'practice'>('daily');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('lattice_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [countdownMs, setCountdownMs] = useState(() => getMsUntilNextUtcDay());
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup' | null>(null);
  const [legalReturnContext, setLegalReturnContext] = useState<{
    tab: NavTab;
    authMode: 'signin' | 'signup' | null;
  } | null>(null);

  // Apply light / dark theme class on document root across all pages
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('lattice_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Firebase Auth & Firestore Leaderboard State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [submittedEntry, setSubmittedEntry] = useState<DailyScoreEntry | null>(null);
  const [submittedQuoteEntry, setSubmittedQuoteEntry] = useState<QuoteDailyScoreEntry | null>(null);
  const [submittedAssociationEntry, setSubmittedAssociationEntry] =
    useState<AssociationDailyScoreEntry | null>(null);
  const [dailyLeaderboard, setDailyLeaderboard] = useState<DailyScoreEntry[]>([]);
  const [quoteLeaderboard, setQuoteLeaderboard] = useState<QuoteDailyScoreEntry[]>([]);
  const [associationLeaderboard, setAssociationLeaderboard] = useState<
    AssociationDailyScoreEntry[]
  >([]);
  const [careerProfiles, setCareerProfiles] = useState<PlayerProfile[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [isPublishingQuote, setIsPublishingQuote] = useState(false);
  const [publishQuoteError, setPublishQuoteError] = useState<string | null>(null);
  const [isPublishingAssociation, setIsPublishingAssociation] = useState(false);
  const [publishAssociationError, setPublishAssociationError] = useState<string | null>(null);

  // Daily 3-Picture Journey State Machine
  const [dailySummary, setDailySummary] = useState<DailyRunSummary | null>(() => {
    try {
      const saved = localStorage.getItem(localSummaryStorageKey(todayKey));
      return saved ? (JSON.parse(saved) as DailyRunSummary) : null;
    } catch {
      return null;
    }
  });
  const [stageIdx, setStageIdx] = useState<0 | 1 | 2>(0);
  const [completedStages, setCompletedStages] = useState<StageCompletionRecord[]>([]);
  const [path, setPath] = useState<GridCoord[]>(() => [dailyStages[0].solutionPath[0]]);
  const [stageMoves, setStageMoves] = useState(1);
  const [stageHints, setStageHints] = useState(0);
  const [stageStartMs, setStageStartMs] = useState(() => Date.now());
  const [stageElapsedMs, setStageElapsedMs] = useState(0);
  const [stageCleared, setStageCleared] = useState(false);

  const currentStage = dailyStages[stageIdx];
  const prevCheckpointsRef = useRef(1);

  // Countdown tick
  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdownMs(getMsUntilNextUtcDay());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const [prof, myScore, myQuoteScore, myAssociationScore] = await Promise.all([
            fetchUserProfile(nextUser.uid),
            fetchMyDailyScore(todayKey, nextUser.uid),
            fetchMyQuoteDailyScore(todayKey, nextUser.uid),
            fetchMyAssociationDailyScore(todayKey, nextUser.uid),
          ]);
          setProfile(prof);
          if (myQuoteScore) {
            setSubmittedQuoteEntry(myQuoteScore);
          }
          if (myAssociationScore) {
            setSubmittedAssociationEntry(myAssociationScore);
          }
          if (myScore) {
            setSubmittedEntry(myScore);
            setDailySummary((existing) => {
              if (existing) return existing;
              const reconstructed: DailyRunSummary = {
                dateKey: myScore.dateKey,
                challengeNumber: getChallengeNumber(myScore.dateKey),
                stages: [0, 1, 2].map((i) => ({
                  stageNumber: (i + 1) as 1 | 2 | 3,
                  pictureId: dailyStages[i].id,
                  pictureName: dailyStages[i].name,
                  mode: dailyStages[i].mode,
                  startLabel: dailyStages[i].startLabel,
                  endLabel: dailyStages[i].endLabel,
                  timeMs: myScore.stageTimesMs[i] ?? 1000,
                  moves: Math.max(
                    dailyStages[i].parMoves,
                    Math.round(myScore.totalMoves / 3)
                  ),
                  parMoves: dailyStages[i].parMoves,
                  hintsUsed: i === 0 ? myScore.hintsUsed : 0,
                  gridSize: dailyStages[i].size,
                  artColors: dailyStages[i].artColors,
                })),
                totalTimeMs: myScore.totalTimeMs,
                totalMoves: myScore.totalMoves,
                parMoves: myScore.parMoves,
                hintsUsed: myScore.hintsUsed,
                score: myScore.score,
                precisionPct: Math.round(
                  Math.min(1, myScore.parMoves / Math.max(myScore.parMoves, myScore.totalMoves)) *
                    100
                ),
                archetype:
                  myScore.score >= 920
                    ? 'Master Visionary'
                    : myScore.score >= 800
                      ? 'Creative Thinker'
                      : 'Sharp Pattern Finder',
              };
              return reconstructed;
            });
          }
        } catch {
          // Handled inside firestoreService
        }
      } else {
        setProfile(null);
        setSubmittedEntry(null);
        setSubmittedQuoteEntry(null);
        setSubmittedAssociationEntry(null);
      }
    });
    return () => unsub();
  }, [todayKey, dailyStages]);

  // Live Global Leaderboard Subscriptions
  useEffect(() => {
    if (!authReady) return;
    setLeaderboardLoading(true);
    const unsubDaily = subscribeDailyLeaderboard(
      todayKey,
      (entries) => {
        setDailyLeaderboard(entries);
        setLeaderboardLoading(false);
        setLeaderboardError(null);
      },
      (err) => {
        setLeaderboardError(err.message);
        setLeaderboardLoading(false);
      }
    );
    const unsubQuote = subscribeQuoteDailyLeaderboard(
      todayKey,
      (entries) => {
        setQuoteLeaderboard(entries);
      },
      () => {}
    );
    const unsubAssociation = subscribeAssociationDailyLeaderboard(
      todayKey,
      (entries) => {
        setAssociationLeaderboard(entries);
      },
      () => {}
    );
    const unsubCareer = subscribeGlobalProfiles(
      (profiles) => {
        setCareerProfiles(profiles);
      },
      () => {}
    );
    return () => {
      unsubDaily();
      unsubQuote();
      unsubAssociation();
      unsubCareer();
    };
  }, [todayKey, authReady]);

  // Active stage timer
  useEffect(() => {
    if (dailySummary || stageCleared || activeTab !== 'daily' || pictureMode !== 'daily') return;
    const id = window.setInterval(() => {
      setStageElapsedMs(Date.now() - stageStartMs);
    }, 100);
    return () => window.clearInterval(id);
  }, [dailySummary, stageCleared, stageStartMs, activeTab, pictureMode]);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEngine.setEnabled(next);
      return next;
    });
  }, []);

  const evaluation = useMemo(() => evaluatePath(currentStage, path), [currentStage, path]);

  // Audio feedback on anchor lock + full-board picture reveal detection
  useEffect(() => {
    if (dailySummary || stageCleared) return;

    if (
      evaluation.matchedCheckpoints.size > prevCheckpointsRef.current &&
      !evaluation.isSolved
    ) {
      soundEngine.playReceiverLock();
    }
    prevCheckpointsRef.current = evaluation.matchedCheckpoints.size;

    if (evaluation.isSolved) {
      const finalStageMs = Math.max(1000, Date.now() - stageStartMs);
      setStageElapsedMs(finalStageMs);
      setStageCleared(true);

      const record: StageCompletionRecord = {
        stageNumber: currentStage.stageNumber,
        pictureId: currentStage.id,
        pictureName: currentStage.name,
        mode: currentStage.mode,
        startLabel: currentStage.startLabel,
        endLabel: currentStage.endLabel,
        timeMs: finalStageMs,
        moves: Math.max(currentStage.parMoves, stageMoves),
        parMoves: currentStage.parMoves,
        hintsUsed: stageHints,
        gridSize: currentStage.size,
        artColors: currentStage.artColors,
      };

      if (stageIdx < 2) {
        soundEngine.playStageClear();
        setCompletedStages((prev) => [...prev, record]);
      } else {
        soundEngine.playGauntletComplete();
        const allThree = [...completedStages, record];
        setCompletedStages(allThree);
      }
    }
  }, [
    evaluation.isSolved,
    evaluation.matchedCheckpoints.size,
    dailySummary,
    stageCleared,
    stageStartMs,
    currentStage,
    stageMoves,
    stageHints,
    stageIdx,
    completedStages,
  ]);

  const finishDailyAndShowSummary = useCallback(() => {
    const scored = computeDailyScore(completedStages);
    const summary: DailyRunSummary = {
      dateKey: todayKey,
      challengeNumber,
      stages: completedStages,
      ...scored,
    };
    setDailySummary(summary);
    try {
      localStorage.setItem(localSummaryStorageKey(todayKey), JSON.stringify(summary));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedStages, todayKey, challengeNumber]);

  const advanceToNextStage = useCallback(() => {
    if (stageIdx >= 2) {
      finishDailyAndShowSummary();
      return;
    }
    const nextIdx = (stageIdx + 1) as 0 | 1 | 2;
    const nextStage = dailyStages[nextIdx];
    setStageIdx(nextIdx);
    setPath([nextStage.solutionPath[0]]);
    setStageMoves(1);
    setStageHints(0);
    setStageStartMs(Date.now());
    setStageElapsedMs(0);
    setStageCleared(false);
    prevCheckpointsRef.current = 1;
  }, [stageIdx, dailyStages, finishDailyAndShowSummary]);

  const handleStepTo = useCallback(
    (row: number, col: number) => {
      if (stageCleared || dailySummary) return;
      const targetKey = coordKey(row, col);
      const existingIdx = path.findIndex((c) => coordKey(c.row, c.col) === targetKey);

      if (existingIdx !== -1 && existingIdx < path.length - 1) {
        setPath(path.slice(0, existingIdx + 1));
        soundEngine.playRemove();
        return;
      }
      if (existingIdx === path.length - 1) return;

      const head = path[path.length - 1];
      if (!head || !isAdjacent(head, { row, col })) return;
      if (path.length >= currentStage.totalSteps) return;

      const cp = currentStage.checkpoints.find((c) => c.row === row && c.col === col);
      if (cp && cp.step !== path.length + 1) return;

      setPath((prev) => [...prev, { row, col }]);
      setStageMoves((m) => m + 1);
      soundEngine.playPlace();
    },
    [stageCleared, dailySummary, path, currentStage]
  );

  const handleUndo = useCallback(() => {
    if (stageCleared || dailySummary || path.length <= 1) return;
    setPath((prev) => prev.slice(0, -1));
    soundEngine.playRemove();
  }, [stageCleared, dailySummary, path.length]);

  const handleReset = useCallback(() => {
    if (stageCleared || dailySummary || path.length <= 1) return;
    setPath([currentStage.solutionPath[0]]);
    soundEngine.playRemove();
  }, [stageCleared, dailySummary, path.length, currentStage]);

  const handleHint = useCallback(() => {
    if (stageCleared || dailySummary) return;
    let prefixLen = 0;
    while (
      prefixLen < path.length &&
      prefixLen < currentStage.solutionPath.length &&
      path[prefixLen].row === currentStage.solutionPath[prefixLen].row &&
      path[prefixLen].col === currentStage.solutionPath[prefixLen].col
    ) {
      prefixLen++;
    }
    const nextCp = currentStage.checkpoints.find((cp) => cp.step > prefixLen);
    const targetLen = nextCp
      ? Math.min(nextCp.step, prefixLen + 4)
      : Math.min(currentStage.totalSteps, prefixLen + 3);
    const nextPath = currentStage.solutionPath.slice(0, Math.max(prefixLen + 1, targetLen));
    setPath(nextPath);
    setStageMoves((m) => m + Math.max(1, nextPath.length - prefixLen));
    setStageHints((h) => h + 1);
    soundEngine.playReceiverLock();
  }, [stageCleared, dailySummary, path, currentStage]);

  // Arrow keys & keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeTab !== 'daily' || pictureMode !== 'daily' || dailySummary || profileModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (stageCleared) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          advanceToNextStage();
        }
        return;
      }
      const head = path[path.length - 1];
      if (!head) return;

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (head.row > 0) handleStepTo(head.row - 1, head.col);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (head.row < currentStage.size - 1) handleStepTo(head.row + 1, head.col);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (head.col > 0) handleStepTo(head.row, head.col - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (head.col < currentStage.size - 1) handleStepTo(head.row, head.col + 1);
      } else if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 'r') {
        handleReset();
      } else if (e.key.toLowerCase() === 'h') {
        handleHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    pictureMode,
    dailySummary,
    stageCleared,
    profileModalOpen,
    path,
    currentStage.size,
    handleStepTo,
    handleUndo,
    handleReset,
    handleHint,
    advanceToNextStage,
  ]);

  // Legal & Navigation Helpers
  const syncLegalUrl = useCallback((page: 'privacy' | 'terms' | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (page) {
      url.searchParams.set('page', page);
    } else {
      url.searchParams.delete('page');
    }
    window.history.pushState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const page = params.get('page');
      if (page === 'privacy' || page === 'terms') {
        setActiveTab(page);
      } else {
        const mode = params.get('mode');
        if (mode === 'quote') setActiveTab('quote');
        else if (mode === 'association') setActiveTab('associations');
        else setActiveTab('daily');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectNavTab = useCallback(
    (tab: 'daily' | 'quote' | 'associations' | 'leaderboard' | 'guide') => {
      if (activeTab === 'privacy' || activeTab === 'terms') {
        syncLegalUrl(null);
      }
      setLegalReturnContext(null);
      setActiveTab(tab);
    },
    [activeTab, syncLegalUrl]
  );

  const handleOpenLegal = useCallback(
    (section: 'privacy' | 'terms', fromAuthMode: 'signin' | 'signup' | null = null) => {
      const originTab: NavTab =
        activeTab === 'privacy' || activeTab === 'terms'
          ? legalReturnContext?.tab ?? 'daily'
          : activeTab;
      setLegalReturnContext({
        tab: originTab,
        authMode: fromAuthMode ?? legalReturnContext?.authMode ?? null,
      });
      setAuthModalMode(null);
      setActiveTab(section);
      syncLegalUrl(section);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeTab, legalReturnContext, syncLegalUrl]
  );

  const handleSwitchLegalSection = useCallback(
    (section: 'privacy' | 'terms') => {
      setActiveTab(section);
      syncLegalUrl(section);
    },
    [syncLegalUrl]
  );

  const handleBackFromLegal = useCallback(() => {
    const nextTab = legalReturnContext?.tab ?? 'daily';
    const nextAuthMode = legalReturnContext?.authMode ?? null;
    syncLegalUrl(null);
    setLegalReturnContext(null);
    setActiveTab(nextTab);
    if (nextAuthMode && !user) {
      setAuthModalMode(nextAuthMode);
    }
  }, [legalReturnContext, syncLegalUrl, user]);

  // Auth Actions
  const handleSignIn = useCallback((mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
  }, []);

  const handleSignOut = async () => {
    await signOut(auth);
    setProfileModalOpen(false);
  };

  const handleSaveProfile = async (
    displayName: string,
    headline: string,
    track: PlayerTrack
  ) => {
    if (!user) return;
    const updated = await ensureAndUpdateProfileIdentity(user, displayName, headline, track);
    setProfile(updated);
  };

  const handlePublishScore = async (
    displayName: string,
    headline: string,
    track: PlayerTrack
  ) => {
    if (!user || !dailySummary) return;
    setIsPublishing(true);
    setPublishError(null);
    try {
      const result = await publishDailyResultAtomic(
        user,
        dailySummary,
        displayName,
        headline,
        track
      );
      setProfile(result.profile);
      setSubmittedEntry(result.entry);
    } catch (err) {
      setPublishError(
        err instanceof Error
          ? 'Could not post score. Please ensure you are signed in with a verified email or OAuth account.'
          : 'Publishing failed.'
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const handlePublishQuoteScore = async (
    summary: QuoteDailySummary,
    displayName: string,
    headline: string,
    track: PlayerTrack
  ) => {
    if (!user) return;
    setIsPublishingQuote(true);
    setPublishQuoteError(null);
    try {
      const result = await publishQuoteDailyResultAtomic(
        user,
        summary,
        displayName,
        headline,
        track
      );
      setProfile(result.profile);
      setSubmittedQuoteEntry(result.entry);
    } catch (err) {
      setPublishQuoteError(
        err instanceof Error
          ? 'Could not post Quote score. Please ensure you are signed in with a verified email or OAuth account.'
          : 'Publishing failed.'
      );
    } finally {
      setIsPublishingQuote(false);
    }
  };

  const handlePublishAssociationScore = async (
    summary: AssociationDailySummary,
    displayName: string,
    headline: string,
    track: PlayerTrack
  ) => {
    if (!user) return;
    setIsPublishingAssociation(true);
    setPublishAssociationError(null);
    try {
      const result = await publishAssociationDailyResultAtomic(
        user,
        summary,
        displayName,
        headline,
        track
      );
      setProfile(result.profile);
      setSubmittedAssociationEntry(result.entry);
    } catch (err) {
      setPublishAssociationError(
        err instanceof Error
          ? 'Could not post Association score. Please ensure you are signed in with a verified email or OAuth account.'
          : 'Publishing failed.'
      );
    } finally {
      setIsPublishingAssociation(false);
    }
  };

  const progressPct = Math.round((path.length / currentStage.totalSteps) * 100);
  const stepsToNext = Math.max(
    1,
    (evaluation.nextCheckpoint?.step ?? currentStage.totalSteps) - path.length
  );

  return (
    <div className="min-h-screen bg-[#F8F7F4] dark:bg-[#0F1115] text-[#1C1917] dark:text-[#F5F5F4] flex flex-col transition-colors duration-150">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#171A21]/95 backdrop-blur-xs border-b border-[#E5E2DC] dark:border-[#2B303B]">
        <div className="max-w-[1260px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => {
              handleSelectNavTab('daily');
              setPictureMode('daily');
            }}
            className="font-display text-xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            LATTICE
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-3 sm:gap-6 overflow-x-auto"
          >
            {(
              [
                { id: 'daily', label: 'Picture' },
                { id: 'quote', label: 'Quotes' },
                { id: 'associations', label: 'Associations' },
                { id: 'leaderboard', label: 'Leaderboard' },
                { id: 'guide', label: 'How to Play' },
              ] as const
            ).map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNavTab(item.id)}
                  className={`py-1.5 text-sm transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'font-semibold text-[#1C1917] dark:text-[#F5F5F4] border-[#2563EB] dark:border-[#60A5FA]'
                      : 'font-medium text-[#78716C] dark:text-[#9CA3AF] border-transparent hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-[#1C1917] dark:text-[#F5F5F4] bg-[#F3F1EC] dark:bg-[#222731] hover:bg-[#E7E5E4] dark:hover:bg-[#2D3340] transition-colors shrink-0"
            >
              <ThemeIcon isDark={theme === 'dark'} className="w-4 h-4" />
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="w-9 h-9 rounded-full bg-[#2563EB] text-white font-bold text-xs flex items-center justify-center shadow-xs hover:bg-[#1D4ED8] transition-colors"
                title={profile?.displayName || user.displayName || user.email || 'Account'}
                aria-label="Open player profile and account settings"
              >
                {(profile?.displayName || user.displayName || user.email || 'U').charAt(0).toUpperCase()}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSignIn('signin')}
                className="w-9 h-9 rounded-full bg-[#F3F1EC] dark:bg-[#222731] border border-[#E5E2DC] dark:border-[#373E4C] text-[#1C1917] dark:text-[#F5F5F4] flex items-center justify-center hover:bg-[#E7E5E4] dark:hover:bg-[#2D3340] transition-colors"
                title="Sign In / Sign Up"
                aria-label="Open Sign In and Sign Up options"
              >
                <LucideUser className="w-4 h-4 text-[#78716C] dark:text-[#9CA3AF]" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1260px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {challengeBanner &&
          (activeTab === 'daily' || activeTab === 'quote' || activeTab === 'associations') && (
            <div className="mb-6 bg-white dark:bg-[#171A21] border border-[#2563EB]/30 dark:border-[#60A5FA]/35 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-sm">
                <Swords className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                <span>
                  <strong className="font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                    {challengeBanner.challengerName}
                  </strong>{' '}
                  scored{' '}
                  <strong className="font-mono text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                    {challengeBanner.targetScore}
                  </strong>{' '}
                  ({formatDurationMs(challengeBanner.targetTimeMs)})
                </span>
              </div>
              {activeTab === 'daily' && dailySummary && (
                <span className="font-mono text-xs font-semibold tabular-nums text-[#059669] dark:text-[#34D399]">
                  {dailySummary.score > challengeBanner.targetScore
                    ? `+${dailySummary.score - challengeBanner.targetScore} pts ahead`
                    : dailySummary.score === challengeBanner.targetScore
                      ? 'Tie'
                      : `${challengeBanner.targetScore - dailySummary.score} pts behind`}
                </span>
              )}
            </div>
          )}

        {activeTab === 'daily' && (
          <div className="space-y-6">
            {pictureMode === 'practice' ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF]">
                    Picture Lattice · Free Play
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setPictureMode('daily')}
                      className="px-3 py-1.5 text-xs font-medium rounded-md text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] transition-colors whitespace-nowrap"
                    >
                      Daily Challenge
                    </button>
                    <button
                      type="button"
                      onClick={() => setPictureMode('practice')}
                      className="px-3 py-1.5 text-xs font-medium rounded-md bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs transition-colors whitespace-nowrap"
                    >
                      Free Play
                    </button>
                  </div>
                </div>
                <PracticeView soundEnabled={soundEnabled} onToggleSound={handleToggleSound} />
              </div>
            ) : dailySummary ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF]">
                    Picture Lattice · Daily #{challengeNumber}
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg">
                    <button
                      type="button"
                      onClick={() => setPictureMode('daily')}
                      className="px-3 py-1.5 text-xs font-medium rounded-md bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs transition-colors whitespace-nowrap"
                    >
                      Daily Challenge
                    </button>
                    <button
                      type="button"
                      onClick={() => setPictureMode('practice')}
                      className="px-3 py-1.5 text-xs font-medium rounded-md text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] transition-colors whitespace-nowrap"
                    >
                      Free Play
                    </button>
                  </div>
                </div>
                <DailySummaryPanel
                  summary={dailySummary}
                  user={user}
                  profile={profile}
                  submittedEntry={submittedEntry}
                  dailyLeaderboard={dailyLeaderboard}
                  isPublishing={isPublishing}
                  publishError={publishError}
                  onSignIn={handleSignIn}
                  onPublishScore={handlePublishScore}
                  onOpenLeaderboard={() => setActiveTab('leaderboard')}
                  onOpenPractice={() => setPictureMode('practice')}
                />
              </div>
            ) : (
              <div className="space-y-6">
                {/* Concise Daily Header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF] flex flex-wrap items-center gap-2">
                      <span className="font-mono tabular-nums text-[#1C1917] dark:text-[#F5F5F4]">
                        Daily #{challengeNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Stage {currentStage.stageNumber} of 3</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentStage.tierLabel}</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4] text-balance">
                      {stageCleared
                        ? currentStage.name
                        : `Connect ${currentStage.startLabel} → ${currentStage.endLabel}`}
                    </h1>
                    <p className="text-sm text-[#57534E] dark:text-[#D1D5DB]">
                      {stageCleared
                        ? `${currentStage.category} · ${currentStage.clue}`
                        : `Clue: ${currentStage.clue}`}
                    </p>
                  </div>

                  {/* Mode Switch + 3-Stage Dots */}
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="flex items-center gap-2">
                      {([1, 2, 3] as const).map((num) => {
                        const done = num - 1 < stageIdx || (num - 1 === stageIdx && stageCleared);
                        const active = num - 1 === stageIdx;
                        return (
                          <div key={num} className="flex items-center gap-1.5">
                            <div
                              className={`w-7 h-7 rounded-lg font-mono text-xs font-semibold flex items-center justify-center transition-colors ${
                                done
                                  ? 'bg-[#059669] text-white'
                                  : active
                                    ? 'bg-[#2563EB] text-white'
                                    : 'bg-white dark:bg-[#171A21] border border-[#D6D3CD] dark:border-[#373E4C] text-[#78716C] dark:text-[#9CA3AF]'
                              }`}
                            >
                              {done ? <Check className="w-3.5 h-3.5" /> : num}
                            </div>
                            {num < 3 && (
                              <div
                                className={`w-4 h-[1.5px] ${
                                  done ? 'bg-[#059669]' : 'bg-[#D6D3CD] dark:bg-[#373E4C]'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPictureMode('daily')}
                        className="px-3 py-1.5 text-xs font-medium rounded-md bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs transition-colors whitespace-nowrap"
                      >
                        Daily
                      </button>
                      <button
                        type="button"
                        onClick={() => setPictureMode('practice')}
                        className="px-3 py-1.5 text-xs font-medium rounded-md text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] transition-colors whitespace-nowrap"
                      >
                        Free Play
                      </button>
                    </div>
                  </div>
                </div>

                {/* Primary 2-Column Workspace */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left: Full-Grid Interactive Board */}
                  <div className="lg:col-span-7 bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-4 sm:p-6">
                    <PictureBoard
                      stage={currentStage}
                      path={path}
                      evaluation={evaluation}
                      onStepTo={handleStepTo}
                      disabled={stageCleared}
                    />
                  </div>

                  {/* Right: Live Progress & Controls */}
                  <div className="lg:col-span-5 space-y-5">
                    <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 sm:p-6 space-y-5">
                      <div className="grid grid-cols-3 gap-4 pb-4 border-b border-[#E5E2DC] dark:border-[#2B303B]">
                        <div>
                          <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Time</div>
                          <div className="mt-0.5 font-mono text-xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                            {formatDurationMs(stageElapsedMs)}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Boxes</div>
                          <div className="mt-0.5 font-mono text-xl font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                            {path.length} / {currentStage.totalSteps}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Next</div>
                          <div className="mt-0.5 font-mono text-xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                            {evaluation.nextCheckpoint
                              ? evaluation.nextCheckpoint.label
                              : 'Done'}
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs text-[#78716C] dark:text-[#9CA3AF] mb-1.5">
                          <span>
                            {evaluation.remainingBoxes === 0
                              ? 'Picture complete'
                              : `${evaluation.remainingBoxes} left`}
                          </span>
                          <span className="font-mono tabular-nums">{progressPct}%</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#EFECE6] dark:bg-[#222731] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-150 ${
                              stageCleared ? 'bg-[#059669]' : 'bg-[#2563EB]'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      {stageCleared ? (
                        <div className="space-y-4">
                          <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/35 border border-[#059669]/30 dark:border-[#10B981]/35 text-[#065F46] dark:text-[#6EE7B7] space-y-1">
                            <div className="text-sm font-semibold flex items-center gap-2">
                              <Check className="w-4 h-4 shrink-0" />
                              <span>
                                Revealed in {formatDurationMs(stageElapsedMs)}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={advanceToNextStage}
                            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#2563EB] rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                          >
                            <span>
                              {stageIdx < 2
                                ? `Next Stage (${dailyStages[stageIdx + 1]?.size}×${dailyStages[stageIdx + 1]?.size})`
                                : 'See Final Score'}
                            </span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="p-3 rounded-xl bg-[#FAF9F7] dark:bg-[#1E222B] border border-[#ECEAE4] dark:border-[#2B303B] text-xs sm:text-sm text-[#44403C] dark:text-[#D1D5DB]">
                            Drag or tap from{' '}
                            <strong className="font-mono text-[#1C1917] dark:text-[#F5F5F4]">
                              {evaluation.currentLabel}
                            </strong>{' '}
                            to{' '}
                            <strong className="font-mono text-[#2563EB] dark:text-[#60A5FA]">
                              {evaluation.nextCheckpoint?.label ?? currentStage.endLabel}
                            </strong>{' '}
                            ({stepsToNext} {stepsToNext === 1 ? 'step' : 'steps'}). Visit all boxes.
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E2DC] dark:border-[#2B303B]">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={path.length <= 1}
                                onClick={handleUndo}
                                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                              >
                                <Undo2 className="w-3.5 h-3.5" />
                                <span>Undo</span>
                              </button>

                              <button
                                type="button"
                                disabled={path.length <= 1}
                                onClick={handleReset}
                                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reset</span>
                              </button>

                              <button
                                type="button"
                                onClick={handleHint}
                                title="Extends path toward next clue (−45 pts)"
                                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#92400E] dark:text-[#FCD34D] bg-[#FFFBEB] dark:bg-[#78350F]/30 border border-[#F59E0B]/40 dark:border-[#F59E0B]/45 rounded-lg hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/45 transition-colors whitespace-nowrap"
                              >
                                <CrossSpannersIcon className="w-3.5 h-3.5" />
                                <span>Hint</span>
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={handleToggleSound}
                              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] bg-white dark:bg-[#1E222B] border border-[#E5E2DC] dark:border-[#373E4C] rounded-lg hover:text-[#1C1917] dark:hover:text-[#F5F5F4] transition-colors whitespace-nowrap"
                            >
                              {soundEnabled ? (
                                <Volume2 className="w-3.5 h-3.5" />
                              ) : (
                                <VolumeX className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Sequence Clues Roadmap */}
                    <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                          Clues
                        </h2>
                        <span className="text-[11px] font-mono text-[#78716C] dark:text-[#9CA3AF] tabular-nums">
                          {formatCountdown(countdownMs)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {currentStage.checkpoints.map((cp, idx) => {
                          const reached = evaluation.matchedCheckpoints.has(cp.step);
                          const isNext = evaluation.nextCheckpoint?.step === cp.step;
                          return (
                            <React.Fragment key={cp.step}>
                              <span
                                className={`px-2.5 py-1 rounded-md font-mono text-xs font-semibold tabular-nums border ${
                                  reached
                                    ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#059669]/40 dark:border-[#10B981]/45 text-[#065F46] dark:text-[#34D399]'
                                    : isNext
                                      ? 'bg-[#EFF6FF] dark:bg-[#1E3A8A]/45 border-[#2563EB] dark:border-[#60A5FA] text-[#1D4ED8] dark:text-[#93C5FD]'
                                      : 'bg-[#FAF9F7] dark:bg-[#1E222B] border-[#E5E2DC] dark:border-[#323844] text-[#78716C] dark:text-[#9CA3AF]'
                                }`}
                              >
                                {cp.label}
                              </span>
                              {idx < currentStage.checkpoints.length - 1 && (
                                <span className="text-xs text-[#A8A29E] dark:text-[#6B7280]" aria-hidden="true">
                                  →
                                </span>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'quote' && (
          <QuoteLatticeView
            dateKey={todayKey}
            user={user}
            profile={profile}
            submittedEntry={submittedQuoteEntry}
            quoteLeaderboard={quoteLeaderboard}
            isPublishing={isPublishingQuote}
            publishError={publishQuoteError}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onSignIn={handleSignIn}
            onPublishScore={handlePublishQuoteScore}
            onOpenLeaderboard={() => setActiveTab('leaderboard')}
          />
        )}

        {activeTab === 'associations' && (
          <AssociationLatticeView
            dateKey={todayKey}
            user={user}
            profile={profile}
            submittedEntry={submittedAssociationEntry}
            associationLeaderboard={associationLeaderboard}
            isPublishing={isPublishingAssociation}
            publishError={publishAssociationError}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onSignIn={handleSignIn}
            onPublishScore={handlePublishAssociationScore}
            onOpenLeaderboard={() => setActiveTab('leaderboard')}
          />
        )}

        {activeTab === 'leaderboard' && (
          <LeaderboardView
            dateKey={todayKey}
            countdownMs={countdownMs}
            dailyEntries={dailyLeaderboard}
            quoteEntries={quoteLeaderboard}
            associationEntries={associationLeaderboard}
            careerProfiles={careerProfiles}
            currentUserId={user?.uid ?? null}
            loading={leaderboardLoading}
            error={leaderboardError}
            onPlayDaily={() => {
              setActiveTab('daily');
              setPictureMode('daily');
            }}
            onPlayQuote={() => setActiveTab('quote')}
            onPlayAssociation={() => setActiveTab('associations')}
          />
        )}

        {activeTab === 'guide' && (
          <HowToPlayView
            onStartDaily={() => {
              handleSelectNavTab('daily');
              setPictureMode('daily');
            }}
            onStartQuote={() => handleSelectNavTab('quote')}
            onStartAssociation={() => handleSelectNavTab('associations')}
          />
        )}

        {(activeTab === 'privacy' || activeTab === 'terms') && (
          <LegalView
            section={activeTab}
            onChangeSection={handleSwitchLegalSection}
            onBack={handleBackFromLegal}
            backLabel={legalReturnContext?.authMode && !user ? 'Back to Sign In' : 'Back to Puzzles'}
          />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E5E2DC] dark:border-[#2B303B] bg-white dark:bg-[#171A21]">
        <div className="max-w-[1260px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78716C] dark:text-[#9CA3AF]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1">
            <span>Lattice · Picture, Quote &amp; Association Puzzles</span>
            <span aria-hidden="true">·</span>
            <a
              href="?page=privacy"
              onClick={(e) => {
                e.preventDefault();
                handleOpenLegal('privacy', null);
              }}
              className="hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:underline transition-colors"
            >
              Privacy Policy
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="?page=terms"
              onClick={(e) => {
                e.preventDefault();
                handleOpenLegal('terms', null);
              }}
              className="hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:underline transition-colors"
            >
              Terms &amp; Conditions
            </a>
          </div>
          <span>Daily reset 00:00 UTC</span>
        </div>
      </footer>

      {profileModalOpen && user && (
        <ProfileModal
          user={user}
          profile={profile}
          onSave={handleSaveProfile}
          onSignOut={handleSignOut}
          onClose={() => setProfileModalOpen(false)}
        />
      )}

      {authModalMode !== null && !user && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onOpenLegal={(section, currentMode) => handleOpenLegal(section, currentMode)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LatticeApp />
    </ErrorBoundary>
  );
}
