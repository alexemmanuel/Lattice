import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PLAYER_TRACKS, PlayerProfile, PlayerTrack } from '../types/game';
import {
  QuoteDailyScoreEntry,
  QuoteDailySummary,
  QuoteMatrixCell,
  QuoteStageRecord,
} from '../types/quote';
import {
  areGridIndicesAdjacent,
  computeQuoteDailyScore,
  evaluateQuoteGrid,
  generateDailyQuoteChallenge,
  generateQuotePuzzle,
} from '../engine/quoteEngine';
import { formatDurationMs, formatReadableDate, getChallengeNumber } from '../engine/pictureEngine';
import {
  buildQuoteLinkedInPostText,
  downloadQuoteShareCardPng,
} from '../engine/quoteShareCard';
import { soundEngine } from '../engine/sound';
import { QuoteBoard } from './QuoteBoard';
import { CrossSpannersIcon } from './CrossSpannersIcon';
import { EmailVerificationNotice } from './EmailVerificationNotice';

interface QuoteLatticeViewProps {
  dateKey: string;
  user: User | null;
  profile: PlayerProfile | null;
  submittedEntry: QuoteDailyScoreEntry | null;
  quoteLeaderboard: QuoteDailyScoreEntry[];
  isPublishing: boolean;
  publishError: string | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSignIn: (mode?: 'signin' | 'signup') => void;
  onPublishScore: (
    summary: QuoteDailySummary,
    displayName: string,
    headline: string,
    track: PlayerTrack
  ) => Promise<void>;
  onOpenLeaderboard: () => void;
}

function quoteLocalStorageKey(dateKey: string): string {
  return `lattice_quote_daily_v1_${dateKey}`;
}

const LiveClock: React.FC<{ startMs: number; stopped: boolean; finalMs: number }> = ({
  startMs,
  stopped,
  finalMs,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (stopped) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 100);
    return () => window.clearInterval(id);
  }, [startMs, stopped]);

  return <>{formatDurationMs(stopped ? finalMs : Math.max(0, nowMs - startMs))}</>;
};

export const QuoteLatticeView: React.FC<QuoteLatticeViewProps> = ({
  dateKey,
  user,
  profile,
  submittedEntry,
  quoteLeaderboard,
  isPublishing,
  publishError,
  soundEnabled,
  onToggleSound,
  onSignIn,
  onPublishScore,
  onOpenLeaderboard,
}) => {
  const challengeNumber = useMemo(() => getChallengeNumber(dateKey), [dateKey]);
  const dailyStages = useMemo(() => generateDailyQuoteChallenge(dateKey), [dateKey]);

  const [playMode, setPlayMode] = useState<'daily' | 'free'>('daily');
  const [freeSize, setFreeSize] = useState<4 | 5 | 6>(4);
  const [freeDiagonal, setFreeDiagonal] = useState(false);
  const [freeSeed, setFreeSeed] = useState(0);

  // Daily Progress State
  const [dailySummary, setDailySummary] = useState<QuoteDailySummary | null>(() => {
    try {
      const saved = localStorage.getItem(quoteLocalStorageKey(dateKey));
      return saved ? (JSON.parse(saved) as QuoteDailySummary) : null;
    } catch {
      return null;
    }
  });
  const [dailyStageIdx, setDailyStageIdx] = useState<0 | 1>(0);
  const [dailyRecords, setDailyRecords] = useState<QuoteStageRecord[]>([]);

  // Reconstruct dailySummary if user already submitted on Firestore today
  useEffect(() => {
    if (!submittedEntry || dailySummary) return;
    const reconstructed: QuoteDailySummary = {
      dateKey: submittedEntry.dateKey,
      challengeNumber: getChallengeNumber(submittedEntry.dateKey),
      stages: [0, 1].map((i) => ({
        stageNumber: (i + 1) as 1 | 2,
        size: dailyStages[i].size,
        diagonalMode: dailyStages[i].diagonalMode,
        timeMs: submittedEntry.stageTimesMs[i] ?? 1000,
        moves: Math.max(dailyStages[i].parMoves, Math.round(submittedEntry.totalMoves / 2)),
        parMoves: dailyStages[i].parMoves,
        insightsUsed: i === 0 ? submittedEntry.hintsUsed : 0,
      })),
      totalTimeMs: submittedEntry.totalTimeMs,
      totalMoves: submittedEntry.totalMoves,
      parMoves: submittedEntry.parMoves,
      hintsUsed: submittedEntry.hintsUsed,
      score: submittedEntry.score,
      precisionPct: Math.round(
        Math.min(1, submittedEntry.parMoves / Math.max(submittedEntry.parMoves, submittedEntry.totalMoves)) *
          100
      ),
      archetype:
        submittedEntry.score >= 910
          ? 'Grand Historian'
          : submittedEntry.score >= 780
            ? 'Quote Strategist'
            : 'Matrix Scholar',
    };
    setDailySummary(reconstructed);
  }, [submittedEntry, dailySummary, dailyStages]);

  const activePuzzle = useMemo(() => {
    if (playMode === 'daily') {
      return dailyStages[dailyStageIdx];
    }
    return generateQuotePuzzle({
      id: `quote-free-${freeSize}-${freeDiagonal}-${freeSeed}`,
      size: freeSize,
      diagonalMode: freeDiagonal,
      seedKey: `free-${freeSize}-${freeDiagonal}-${freeSeed}`,
      prePlacedPairs: freeSize === 4 ? (freeDiagonal ? 1 : 2) : freeSize === 5 ? 1 : 1,
    });
  }, [playMode, dailyStages, dailyStageIdx, freeSize, freeDiagonal, freeSeed]);

  const [gridState, setGridState] = useState<{
    puzzleId: string;
    cells: QuoteMatrixCell[];
  }>(() => ({
    puzzleId: activePuzzle.id,
    cells: activePuzzle.initialGrid.map((c) => ({ ...c })),
  }));

  const grid = useMemo(() => {
    if (
      gridState.puzzleId === activePuzzle.id &&
      gridState.cells.length === activePuzzle.size * activePuzzle.size
    ) {
      return gridState.cells;
    }
    return activePuzzle.initialGrid;
  }, [gridState, activePuzzle]);

  const [history, setHistory] = useState<QuoteMatrixCell[][]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [insightsUsed, setInsightsUsed] = useState(0);
  const [insightMessage, setInsightMessage] = useState<string | null>(null);
  const [insightPairId, setInsightPairId] = useState<string | null>(null);
  const [startMs, setStartMs] = useState(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);
  const [stageSolved, setStageSolved] = useState(false);

  // Share & Publish form state
  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || 'Player'
  );
  const [headline, setHeadline] = useState(profile?.headline || '');
  const [track, setTrack] = useState<PlayerTrack>(profile?.track || 'Global');
  const [copiedPost, setCopiedPost] = useState(false);
  const [downloadedPng, setDownloadedPng] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setHeadline(profile.headline);
      setTrack(profile.track);
    } else if (user?.displayName) {
      setDisplayName(user.displayName.slice(0, 40));
    }
  }, [profile, user]);

  const prevMatchedRef = useRef(0);

  // Reset board cleanly whenever activePuzzle changes
  useEffect(() => {
    setGridState({
      puzzleId: activePuzzle.id,
      cells: activePuzzle.initialGrid.map((c) => ({ ...c })),
    });
    setHistory([]);
    setSelectedIdx(null);
    setMoves(0);
    setInsightsUsed(0);
    setInsightMessage(null);
    setInsightPairId(null);
    setStartMs(Date.now());
    setElapsedMs(0);
    setStageSolved(false);
    prevMatchedRef.current = 0;
  }, [activePuzzle]);

  // Clock runs inside isolated LiveClock to keep 6x6 grid dragging/tapping instant

  const evaluation = useMemo(
    () =>
      evaluateQuoteGrid(
        grid,
        activePuzzle.size,
        activePuzzle.diagonalMode,
        activePuzzle.targetDiagonalTheme,
        activePuzzle.pairs.length
      ),
    [grid, activePuzzle]
  );

  useEffect(() => {
    if (stageSolved || (playMode === 'daily' && dailySummary)) return;

    if (evaluation.matchedPairsCount > prevMatchedRef.current && !evaluation.isSolved) {
      soundEngine.playReceiverLock();
    }
    prevMatchedRef.current = evaluation.matchedPairsCount;

    if (evaluation.isSolved) {
      const finalMs = Math.max(1000, Date.now() - startMs);
      setElapsedMs(finalMs);
      setStageSolved(true);
      setSelectedIdx(null);
      setInsightPairId(null);

      if (playMode === 'daily') {
        const rec: QuoteStageRecord = {
          stageNumber: (dailyStageIdx + 1) as 1 | 2,
          size: activePuzzle.size,
          diagonalMode: activePuzzle.diagonalMode,
          timeMs: finalMs,
          moves: Math.max(activePuzzle.parMoves, moves),
          parMoves: activePuzzle.parMoves,
          insightsUsed,
        };
        if (dailyStageIdx === 0) {
          soundEngine.playStageClear();
          setDailyRecords([rec]);
        } else {
          soundEngine.playGauntletComplete();
          setDailyRecords((prev) => [...prev.slice(0, 1), rec]);
        }
      } else {
        soundEngine.playStageClear();
      }
    }
  }, [
    evaluation.isSolved,
    evaluation.matchedPairsCount,
    stageSolved,
    playMode,
    dailySummary,
    startMs,
    dailyStageIdx,
    activePuzzle,
    moves,
    insightsUsed,
  ]);

  const performSwap = useCallback(
    (aIdx: number, bIdx: number) => {
      if (stageSolved || aIdx === bIdx) return;
      if (!areGridIndicesAdjacent(aIdx, bIdx, activePuzzle.size)) return;

      setHistory((h) => [...h.slice(-24), grid.map((c) => ({ ...c }))]);
      setGridState((prev) => {
        const base =
          prev.puzzleId === activePuzzle.id ? prev.cells : activePuzzle.initialGrid;
        const next = base.map((c) => ({ ...c }));
        [next[aIdx], next[bIdx]] = [next[bIdx], next[aIdx]];
        return { puzzleId: activePuzzle.id, cells: next };
      });
      setMoves((m) => m + 1);
      setSelectedIdx(null);
      soundEngine.playPlace();
    },
    [stageSolved, grid, activePuzzle.id, activePuzzle.initialGrid, activePuzzle.size]
  );

  const handleFlipFace = useCallback(
    (idx: number) => {
      if (stageSolved) return;
      const cell = grid[idx];
      if (!cell || cell.kind !== 'face') return;
      // Rule 4: A correctly matched saying "locks" the face so it can no longer be flipped!
      if (evaluation.lockedFaceCellIds.has(cell.cellId)) {
        return;
      }

      setHistory((h) => [...h.slice(-24), grid.map((c) => ({ ...c }))]);
      setGridState((prev) => {
        const base =
          prev.puzzleId === activePuzzle.id ? prev.cells : activePuzzle.initialGrid;
        const next = base.map((c) => ({ ...c }));
        next[idx] = { ...next[idx], rotated: !next[idx].rotated };
        return { puzzleId: activePuzzle.id, cells: next };
      });
      setMoves((m) => m + 1);
      setSelectedIdx(null);
      soundEngine.playRotate();
    },
    [stageSolved, grid, evaluation.lockedFaceCellIds, activePuzzle.id, activePuzzle.initialGrid]
  );

  const handleSelectOrSwap = useCallback(
    (idx: number) => {
      if (stageSolved) return;
      if (selectedIdx === null) {
        setSelectedIdx(idx);
        return;
      }
      if (selectedIdx === idx) {
        const cell = grid[idx];
        if (cell && cell.kind === 'face' && !evaluation.lockedFaceCellIds.has(cell.cellId)) {
          handleFlipFace(idx);
        } else {
          setSelectedIdx(null);
        }
        return;
      }
      if (areGridIndicesAdjacent(selectedIdx, idx, activePuzzle.size)) {
        performSwap(selectedIdx, idx);
      } else {
        setSelectedIdx(idx);
      }
    },
    [stageSolved, selectedIdx, grid, evaluation.lockedFaceCellIds, handleFlipFace, activePuzzle.size, performSwap]
  );

  const handleUndo = () => {
    if (stageSolved || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setGridState({ puzzleId: activePuzzle.id, cells: prev });
    setSelectedIdx(null);
    soundEngine.playRemove();
  };

  const handleReset = () => {
    if (stageSolved || moves === 0) return;
    setGridState({
      puzzleId: activePuzzle.id,
      cells: activePuzzle.initialGrid.map((c) => ({ ...c })),
    });
    setHistory([]);
    setSelectedIdx(null);
    setInsightMessage(null);
    setInsightPairId(null);
    soundEngine.playRemove();
  };

  const handleUseInsight = () => {
    if (stageSolved || insightsUsed >= activePuzzle.maxInsights) return;

    // Prefer selected unmatched saying/face, otherwise first unmatched pair
    let targetPairId: string | null = null;
    if (selectedIdx !== null) {
      const sel = grid[selectedIdx];
      if (
        sel &&
        sel.pairId &&
        !evaluation.matchedSayingCellIds.has(`${sel.pairId}-saying`)
      ) {
        targetPairId = sel.pairId;
      }
    }
    if (!targetPairId) {
      const firstUnmatched = activePuzzle.pairs.find(
        (p) => !evaluation.matchedSayingCellIds.has(`${p.id}-saying`)
      );
      targetPairId = firstUnmatched?.id ?? activePuzzle.pairs[0]?.id ?? null;
    }

    const pair = activePuzzle.pairs.find((p) => p.id === targetPairId);
    if (!pair) return;

    setInsightsUsed((n) => n + 1);
    setInsightPairId(pair.id);
    setInsightMessage(
      `Insight: “${pair.saying}” belongs to ${pair.author} (${pair.yearLabel} · ${pair.theme}).`
    );
    soundEngine.playReceiverLock();
  };

  const handleAdvanceDailyStage = () => {
    if (dailyStageIdx === 0) {
      setDailyStageIdx(1);
      prevMatchedRef.current = 0;
    } else {
      const scored = computeQuoteDailyScore(dailyRecords);
      const summary: QuoteDailySummary = {
        dateKey,
        challengeNumber,
        stages: dailyRecords,
        ...scored,
      };
      setDailySummary(summary);
      try {
        localStorage.setItem(quoteLocalStorageKey(dateKey), JSON.stringify(summary));
      } catch {
        // Ignore storage error
      }
    }
  };

  const myQuoteRank = useMemo(() => {
    if (!submittedEntry) return null;
    const idx = quoteLeaderboard.findIndex((e) => e.uid === submittedEntry.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [quoteLeaderboard, submittedEntry]);

  const activeName = submittedEntry?.displayName || displayName || 'Player';
  const activeHeadline = submittedEntry?.headline ?? headline;
  const activeStreak = submittedEntry?.streakAtSubmit || profile?.currentStreak || 1;

  const postText = useMemo(() => {
    if (!dailySummary) return '';
    return buildQuoteLinkedInPostText(
      dailySummary,
      myQuoteRank,
      quoteLeaderboard.length,
      activeStreak,
      activeName
    );
  }, [dailySummary, myQuoteRank, quoteLeaderboard.length, activeStreak, activeName]);

  const linkedInShareHref = useMemo(
    () => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(postText)}`,
    [postText]
  );

  // Show Daily Summary if Daily Challenge is selected and completed
  if (playMode === 'daily' && dailySummary) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF] flex items-center gap-2">
              <span>Quote Lattice</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Daily #{dailySummary.challengeNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{formatReadableDate(dailySummary.dateKey)}</span>
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4]">
              Quote Matrix Complete
            </h1>
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setPlayMode('daily')}
              className="px-3.5 py-1.5 text-xs font-medium rounded-md bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs whitespace-nowrap"
            >
              Daily Challenge
            </button>
            <button
              type="button"
              onClick={() => setPlayMode('free')}
              className="px-3.5 py-1.5 text-xs font-medium rounded-md text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] whitespace-nowrap"
            >
              Free Play Boards
            </button>
          </div>
        </div>

        {/* Summary Card */}
        <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#E5E2DC] dark:border-[#2B303B]">
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF]">
                All Quotes Matched · History Ordered · Diagonal Verified
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4]">
                {dailySummary.archetype}
              </h2>
            </div>
            <div className="flex items-baseline gap-2 shrink-0">
              <span className="font-mono text-5xl sm:text-6xl font-bold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {dailySummary.score}
              </span>
              <span className="font-mono text-lg text-[#78716C] dark:text-[#9CA3AF] tabular-nums">/ 1000</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-b border-[#E5E2DC] dark:border-[#2B303B]">
            <div>
              <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Total Time</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {formatDurationMs(dailySummary.totalTimeMs)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Move Efficiency</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {dailySummary.precisionPct}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Insights Used</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {dailySummary.hintsUsed}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Global Rank</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                {myQuoteRank !== null ? `#${myQuoteRank}` : '—'}
              </div>
            </div>
          </div>

          <div className="pt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {dailySummary.stages.map((st) => (
              <div
                key={st.stageNumber}
                className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#1E222B] border border-[#E5E2DC] dark:border-[#2B303B] flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">
                    Stage {st.stageNumber} · {st.size}×{st.size}
                    {st.diagonalMode ? ' · Diagonal Signature' : ''}
                  </div>
                  <div className="font-semibold text-base text-[#1C1917] dark:text-[#F5F5F4] mt-0.5">
                    {st.size === 4 ? '8 Quote Pairs' : '10 Quote Pairs + Bridges'}
                  </div>
                </div>
                <div className="text-right font-mono text-xs text-[#57534E] dark:text-[#D1D5DB] tabular-nums">
                  <div className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                    {formatDurationMs(st.timeMs)}
                  </div>
                  <div>{st.moves} moves</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Publish & Share Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-4 mb-4">
                <h3 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Quote Lattice Standings</h3>
                <span className="text-xs font-mono text-[#78716C] dark:text-[#9CA3AF] tabular-nums">
                  {quoteLeaderboard.length} players today
                </span>
              </div>

              {submittedEntry ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/35 border border-[#059669]/25 dark:border-[#10B981]/35 text-sm text-[#065F46] dark:text-[#6EE7B7]">
                    <div className="font-semibold flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Quote score posted for {dailySummary.dateKey}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#065F46]/85 dark:text-[#6EE7B7]/85">
                      Ranked {myQuoteRank !== null ? `#${myQuoteRank} globally` : 'today'} as{' '}
                      {submittedEntry.displayName} ({submittedEntry.track}).
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={onOpenLeaderboard}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white dark:text-[#1C1917] bg-[#1C1917] dark:bg-[#F5F5F4] rounded-lg hover:bg-[#292524] dark:hover:bg-[#E7E5E4] transition-colors whitespace-nowrap"
                    >
                      <Trophy className="w-4 h-4" />
                      <span>View Global Board</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlayMode('free')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] transition-colors whitespace-nowrap"
                    >
                      <span>Play 6×6 Free Play</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : !user ? (
                <div className="space-y-4">
                  <p className="text-sm text-[#57534E] dark:text-[#D1D5DB] leading-relaxed">
                    Sign up or log in to post your Quote Lattice score on today&apos;s global
                    leaderboard.
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onSignIn('signup')}
                      className="px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                    >
                      Sign Up
                    </button>
                    <button
                      type="button"
                      onClick={() => onSignIn('signin')}
                      className="px-5 py-2.5 text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-[#F3F1EC] dark:bg-[#222731] border border-[#E5E2DC] dark:border-[#373E4C] rounded-lg hover:bg-[#E7E5E4] dark:hover:bg-[#2D3340] transition-colors whitespace-nowrap"
                    >
                      Log In
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onPublishScore(dailySummary, displayName, headline, track);
                  }}
                  className="space-y-4"
                >
                  <EmailVerificationNotice user={user} />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="q-name" className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1">
                        Your Name
                      </label>
                      <input
                        id="q-name"
                        type="text"
                        required
                        minLength={2}
                        maxLength={40}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg text-[#1C1917] dark:text-[#F5F5F4]"
                      />
                    </div>
                    <div>
                      <label htmlFor="q-track" className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1">
                        League
                      </label>
                      <select
                        id="q-track"
                        value={track}
                        onChange={(e) => setTrack(e.target.value as PlayerTrack)}
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg text-[#1C1917] dark:text-[#F5F5F4]"
                      >
                        {PLAYER_TRACKS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="q-headline" className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1">
                      City or Tagline (optional)
                    </label>
                    <input
                      id="q-headline"
                      type="text"
                      maxLength={64}
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg text-[#1C1917] dark:text-[#F5F5F4]"
                    />
                  </div>
                  {publishError && <p className="text-xs text-[#BE123C] dark:text-[#FB7185]">{publishError}</p>}
                  <button
                    type="submit"
                    disabled={isPublishing}
                    className="px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {isPublishing ? 'Posting Score...' : 'Post Quote Score'}
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Share Quote Matrix to LinkedIn
              </h3>
              <p className="text-xs text-[#78716C] dark:text-[#9CA3AF] mb-3">
                Spoiler-free result card showing your matrix score, speed, and challenge link.
              </p>
              <pre className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#11141A] border border-[#E5E2DC] dark:border-[#2B303B] font-mono text-xs text-[#292524] dark:text-[#E5E7EB] whitespace-pre-wrap leading-relaxed overflow-x-auto">
                {postText}
              </pre>
            </div>

            <div className="flex flex-wrap gap-2.5 items-center">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(postText);
                    setCopiedPost(true);
                    setTimeout(() => setCopiedPost(false), 5000);
                  } catch {
                    // Clipboard blocked
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] transition-colors whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5 text-[#78716C] dark:text-[#9CA3AF]" />
                <span>Copy</span>
                {copiedPost && (
                  <span className="text-[11px] font-normal text-[#059669] dark:text-[#34D399] ml-1 animate-copied-fade">
                    Copied!
                  </span>
                )}
              </button>

              <a
                href={linkedInShareHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Share on LinkedIn</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  downloadQuoteShareCardPng(
                    dailySummary,
                    activeName,
                    activeHeadline,
                    myQuoteRank,
                    quoteLeaderboard.length,
                    activeStreak
                  );
                  setDownloadedPng(true);
                  setTimeout(() => setDownloadedPng(false), 2000);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] transition-colors whitespace-nowrap"
              >
                {downloadedPng ? <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" /> : <Download className="w-3.5 h-3.5" />}
                <span>{downloadedPng ? 'Card Saved' : 'Download PNG Card'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const resonantRowCount = evaluation.rowResonance.filter(Boolean).length;
  const chronoColCount = evaluation.faceColIndices.filter((c) => evaluation.colEcho[c]).length;
  const totalFaceCols = evaluation.faceColIndices.length;
  const insightsRemaining = Math.max(0, activePuzzle.maxInsights - insightsUsed);

  return (
    <div className="space-y-6">
      {/* Header & Game Mode Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF] flex flex-wrap items-center gap-2">
            <span>Quote Lattice</span>
            <span aria-hidden="true">·</span>
            <span>{activePuzzle.tierLabel}</span>
            {activePuzzle.diagonalMode && activePuzzle.targetDiagonalTheme && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#B45309] dark:text-[#FBBF24] font-semibold">
                  Diagonal Signature: {activePuzzle.targetDiagonalTheme}
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4] text-balance">
            {stageSolved ? 'Matrix Solved!' : 'Match Quotes & Authors'}
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#D1D5DB]">
            Slide adjacent cards. Tap ↻ to flip portraits upright.
          </p>
        </div>

        {/* Workspace Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg">
            <button
              type="button"
              onClick={() => setPlayMode('daily')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                playMode === 'daily'
                  ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                  : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setPlayMode('free')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                playMode === 'free'
                  ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                  : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
              }`}
            >
              Free Play
            </button>
          </div>

          {playMode === 'free' && (
            <>
              <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg">
                {([4, 5, 6] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      setFreeSize(sz);
                      setFreeSeed(0);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      freeSize === sz
                        ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                        : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setFreeDiagonal((d) => !d)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  freeDiagonal
                    ? 'bg-[#FFFBEB] dark:bg-[#78350F]/35 border-[#D97706] text-[#92400E] dark:text-[#FCD34D]'
                    : 'bg-white dark:bg-[#171A21] border-[#D6D3CD] dark:border-[#373E4C] text-[#57534E] dark:text-[#D1D5DB] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
                }`}
              >
                {freeDiagonal ? 'Diagonal: On' : 'Diagonal: Off'}
              </button>

              <button
                type="button"
                onClick={() => setFreeSeed((s) => s + 1)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white dark:text-[#1C1917] bg-[#1C1917] dark:bg-[#F5F5F4] rounded-lg hover:bg-[#292524] dark:hover:bg-[#E7E5E4] transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>New</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main 2-Column Workspace (wider board column for 6x6 so cards sit cleanly) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`${
            activePuzzle.size === 6 ? 'lg:col-span-9' : 'lg:col-span-8'
          } bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-3 sm:p-5`}
        >
          <QuoteBoard
            puzzle={activePuzzle}
            grid={grid}
            evaluation={evaluation}
            selectedIdx={selectedIdx}
            insightPairId={insightPairId}
            disabled={stageSolved}
            onSelectOrSwap={handleSelectOrSwap}
            onSwapPair={performSwap}
            onFlipFace={handleFlipFace}
          />
        </div>

        {/* Right Rule Tracker & Controls */}
        <div className={`${activePuzzle.size === 6 ? 'lg:col-span-3' : 'lg:col-span-4'} space-y-5`}>
          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-5">
            <div className="grid grid-cols-3 gap-2 pb-4 border-b border-[#E5E2DC] dark:border-[#2B303B]">
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Time</div>
                <div className="mt-0.5 font-mono text-base sm:text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                  <LiveClock startMs={startMs} stopped={stageSolved} finalMs={elapsedMs} />
                </div>
              </div>
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Pairs</div>
                <div className="mt-0.5 font-mono text-base sm:text-lg font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {evaluation.matchedPairsCount}/{evaluation.totalPairs}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Moves</div>
                <div className="mt-0.5 font-mono text-base sm:text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                  {moves}
                </div>
              </div>
            </div>

            {/* Live Matrix Rules Checklist */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 py-1.5 border-b border-[#F3F1EC] dark:border-[#242934]">
                <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Rows</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    resonantRowCount === activePuzzle.size
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#57534E] dark:text-[#D1D5DB]'
                  }`}
                >
                  {resonantRowCount}/{activePuzzle.size}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 py-1.5 border-b border-[#F3F1EC] dark:border-[#242934]">
                <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Chrono Cols</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    totalFaceCols > 0 && chronoColCount === totalFaceCols
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#57534E] dark:text-[#D1D5DB]'
                  }`}
                >
                  {chronoColCount}/{Math.max(1, totalFaceCols)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 py-1.5 border-b border-[#F3F1EC] dark:border-[#242934]">
                <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Locked</span>
                <span className="font-mono text-[#57534E] dark:text-[#D1D5DB] tabular-nums">
                  {evaluation.lockedFaceCellIds.size}
                </span>
              </div>

              {activePuzzle.size === 5 && (
                <div className="flex items-center justify-between gap-2 py-1.5 border-b border-[#F3F1EC] dark:border-[#242934]">
                  <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Bridge</span>
                  <span className="text-[#57534E] dark:text-[#D1D5DB] text-right">
                    Slide slot · park on row edge
                  </span>
                </div>
              )}

              {activePuzzle.diagonalMode && (
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Diagonal</span>
                  <span
                    className={`font-semibold text-right ${
                      evaluation.diagonalValid
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#B45309] dark:text-[#FBBF24]'
                    }`}
                  >
                    {evaluation.diagonalValid
                      ? `${activePuzzle.targetDiagonalTheme} ✓`
                      : activePuzzle.targetDiagonalTheme}
                  </span>
                </div>
              )}
            </div>

            {insightMessage && (
              <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-[#78350F]/30 border border-[#F59E0B]/40 dark:border-[#F59E0B]/45 text-xs text-[#92400E] dark:text-[#FCD34D] leading-relaxed">
                {insightMessage}
              </div>
            )}

            {stageSolved ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/35 border border-[#059669]/30 dark:border-[#10B981]/35 text-[#065F46] dark:text-[#6EE7B7]">
                  <div className="text-sm font-semibold flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>Solved in {formatDurationMs(elapsedMs)}</span>
                  </div>
                </div>

                {playMode === 'daily' ? (
                  <button
                    type="button"
                    onClick={handleAdvanceDailyStage}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#2563EB] rounded-xl hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                  >
                    <span>
                      {dailyStageIdx === 0 ? 'Next: Stage 2 (5×5)' : 'See Final Score'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setFreeSeed((s) => s + 1)}
                    className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                  >
                    Next Matrix
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3 pt-2 border-t border-[#E5E2DC] dark:border-[#2B303B]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={history.length === 0}
                    onClick={handleUndo}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Undo</span>
                  </button>

                  <button
                    type="button"
                    disabled={moves === 0}
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>

                  <button
                    type="button"
                    disabled={insightsRemaining <= 0}
                    onClick={handleUseInsight}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#92400E] dark:text-[#FCD34D] bg-[#FFFBEB] dark:bg-[#78350F]/30 border border-[#F59E0B]/40 dark:border-[#F59E0B]/45 rounded-lg hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/45 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <CrossSpannersIcon className="w-3.5 h-3.5" />
                    <span>Insight ({insightsRemaining})</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleSound}
                    aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
                    className="ml-auto inline-flex items-center gap-1 p-2 rounded-lg border border-[#E5E2DC] dark:border-[#373E4C] text-xs text-[#57534E] dark:text-[#D1D5DB] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] whitespace-nowrap"
                  >
                    {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
