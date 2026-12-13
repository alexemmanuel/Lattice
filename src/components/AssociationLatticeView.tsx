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
  AssociationDailyScoreEntry,
  AssociationDailySummary,
  AssociationStageRecord,
} from '../types/association';
import {
  computeAssociationDailyScore,
  evaluateAssociationGrid,
  findAssociationEdge,
  generateDailyAssociationChallenge,
  generatePracticeAssociationPuzzle,
} from '../engine/associationEngine';
import { formatDurationMs, formatReadableDate, getChallengeNumber } from '../engine/pictureEngine';
import {
  buildAssociationLinkedInPostText,
  downloadAssociationShareCardPng,
} from '../engine/associationShareCard';
import { soundEngine } from '../engine/sound';
import { AssociationBoard } from './AssociationBoard';
import { CrossSpannersIcon } from './CrossSpannersIcon';
import { EmailVerificationNotice } from './EmailVerificationNotice';

interface AssociationLatticeViewProps {
  dateKey: string;
  user: User | null;
  profile: PlayerProfile | null;
  submittedEntry: AssociationDailyScoreEntry | null;
  associationLeaderboard: AssociationDailyScoreEntry[];
  isPublishing: boolean;
  publishError: string | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSignIn: (mode?: 'signin' | 'signup') => void;
  onPublishScore: (
    summary: AssociationDailySummary,
    displayName: string,
    headline: string,
    track: PlayerTrack
  ) => Promise<void>;
  onOpenLeaderboard: () => void;
}

function associationStorageKey(dateKey: string): string {
  return `lattice_association_daily_v1_${dateKey}`;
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

export const AssociationLatticeView: React.FC<AssociationLatticeViewProps> = ({
  dateKey,
  user,
  profile,
  submittedEntry,
  associationLeaderboard,
  isPublishing,
  publishError,
  soundEnabled,
  onToggleSound,
  onSignIn,
  onPublishScore,
  onOpenLeaderboard,
}) => {
  const challengeNumber = useMemo(() => getChallengeNumber(dateKey), [dateKey]);
  const dailyStages = useMemo(() => generateDailyAssociationChallenge(dateKey), [dateKey]);

  const [playMode, setPlayMode] = useState<'daily' | 'free'>('daily');
  const [freeTier, setFreeTier] = useState<'casual4' | 'standard4' | 'expert5'>('casual4');
  const [freeGradient, setFreeGradient] = useState(false);
  const [freeSeed, setFreeSeed] = useState(0);

  // Daily Progress State
  const [dailySummary, setDailySummary] = useState<AssociationDailySummary | null>(() => {
    try {
      const saved = localStorage.getItem(associationStorageKey(dateKey));
      return saved ? (JSON.parse(saved) as AssociationDailySummary) : null;
    } catch {
      return null;
    }
  });
  const [dailyStageIdx, setDailyStageIdx] = useState<0 | 1>(0);
  const [dailyRecords, setDailyRecords] = useState<AssociationStageRecord[]>([]);

  // Reconstruct dailySummary if user already submitted on Firestore today
  useEffect(() => {
    if (!submittedEntry || dailySummary) return;
    const reconstructed: AssociationDailySummary = {
      dateKey: submittedEntry.dateKey,
      challengeNumber: getChallengeNumber(submittedEntry.dateKey),
      stages: [0, 1].map((i) => ({
        stageNumber: (i + 1) as 1 | 2,
        size: dailyStages[i].size,
        title: dailyStages[i].title,
        strengthGradientMode: dailyStages[i].strengthGradientMode,
        timeMs: submittedEntry.stageTimesMs[i] ?? 1000,
        moves: Math.max(dailyStages[i].parMoves, Math.round(submittedEntry.totalMoves / 2)),
        parMoves: dailyStages[i].parMoves,
        hintsUsed: i === 0 ? submittedEntry.hintsUsed : 0,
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
          ? 'Lexicon Architect'
          : submittedEntry.score >= 780
            ? 'Semantic Strategist'
            : 'Word Weaver',
    };
    setDailySummary(reconstructed);
  }, [submittedEntry, dailySummary, dailyStages]);

  const activePuzzle = useMemo(() => {
    if (playMode === 'daily') {
      return dailyStages[dailyStageIdx];
    }
    return generatePracticeAssociationPuzzle({
      size: freeTier === 'expert5' ? 5 : 4,
      casualMode: freeTier === 'casual4',
      strengthGradientMode: freeTier === 'expert5' || freeGradient,
      seedCounter: freeSeed,
    });
  }, [playMode, dailyStages, dailyStageIdx, freeTier, freeGradient, freeSeed]);

  const [gridState, setGridState] = useState<{
    puzzleId: string;
    words: Array<string | null>;
  }>(() => ({
    puzzleId: activePuzzle.id,
    words: [...activePuzzle.initialWords],
  }));

  const grid = useMemo(() => {
    if (
      gridState.puzzleId === activePuzzle.id &&
      gridState.words.length === activePuzzle.size * activePuzzle.size
    ) {
      return gridState.words;
    }
    return activePuzzle.initialWords;
  }, [gridState, activePuzzle]);

  const [history, setHistory] = useState<Array<Array<string | null>>>([]);
  const [selectedCellIdx, setSelectedCellIdx] = useState<number | null>(null);
  const [selectedBankWord, setSelectedBankWord] = useState<string | null>(null);
  const [moves, setMoves] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintMessage, setHintMessage] = useState<string | null>(null);
  const [hintedCellIdx, setHintedCellIdx] = useState<number | null>(null);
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

  const prevRowsRef = useRef(0);

  // Reset board cleanly whenever activePuzzle changes
  useEffect(() => {
    setGridState({
      puzzleId: activePuzzle.id,
      words: [...activePuzzle.initialWords],
    });
    setHistory([]);
    setSelectedCellIdx(null);
    setSelectedBankWord(null);
    setMoves(0);
    setHintsUsed(0);
    setHintMessage(null);
    setHintedCellIdx(null);
    setStartMs(Date.now());
    setElapsedMs(0);
    setStageSolved(false);
    prevRowsRef.current = 0;
  }, [activePuzzle]);

  const evaluation = useMemo(
    () => evaluateAssociationGrid(grid, activePuzzle.size, activePuzzle.strengthGradientMode),
    [grid, activePuzzle.size, activePuzzle.strengthGradientMode]
  );

  // Remaining unused words in bank (preserves bank order)
  const placedNonSeedCounts = useMemo(() => {
    const counts = new Map<string, number>();
    grid.forEach((w, idx) => {
      if (w !== null && !activePuzzle.lockedMask[idx]) {
        const key = w.toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    });
    return counts;
  }, [grid, activePuzzle.lockedMask]);

  const availableBankWords = useMemo(() => {
    const usedSoFar = new Map<string, number>();
    const available: string[] = [];
    for (const word of activePuzzle.bankWords) {
      const key = word.toLowerCase();
      const totalPlaced = placedNonSeedCounts.get(key) ?? 0;
      const seenPlaced = usedSoFar.get(key) ?? 0;
      if (seenPlaced < totalPlaced) {
        usedSoFar.set(key, seenPlaced + 1);
      } else {
        available.push(word);
      }
    }
    return available;
  }, [activePuzzle.bankWords, placedNonSeedCounts]);

  useEffect(() => {
    if (stageSolved || (playMode === 'daily' && dailySummary)) return;

    const completeRows = evaluation.rowContinuous.filter(Boolean).length;
    if (completeRows > prevRowsRef.current && !evaluation.isSolved) {
      soundEngine.playReceiverLock();
    }
    prevRowsRef.current = completeRows;

    if (evaluation.isSolved) {
      const finalMs = Math.max(1000, Date.now() - startMs);
      setElapsedMs(finalMs);
      setStageSolved(true);
      setSelectedCellIdx(null);
      setSelectedBankWord(null);
      setHintedCellIdx(null);

      if (playMode === 'daily') {
        const rec: AssociationStageRecord = {
          stageNumber: (dailyStageIdx + 1) as 1 | 2,
          size: activePuzzle.size,
          title: activePuzzle.title,
          strengthGradientMode: activePuzzle.strengthGradientMode,
          timeMs: finalMs,
          moves: Math.max(activePuzzle.parMoves, moves),
          parMoves: activePuzzle.parMoves,
          hintsUsed,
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
    evaluation.rowContinuous,
    stageSolved,
    playMode,
    dailySummary,
    startMs,
    dailyStageIdx,
    activePuzzle,
    moves,
    hintsUsed,
  ]);

  const placeBankWordAt = useCallback(
    (word: string, targetIdx: number) => {
      if (stageSolved || activePuzzle.lockedMask[targetIdx]) return;
      setHistory((h) => [...h.slice(-24), [...grid]]);
      setGridState((prev) => {
        const base =
          prev.puzzleId === activePuzzle.id ? prev.words : activePuzzle.initialWords;
        const next = [...base];
        next[targetIdx] = word;
        return { puzzleId: activePuzzle.id, words: next };
      });
      setMoves((m) => m + 1);
      setSelectedBankWord(null);
      setSelectedCellIdx(null);
      soundEngine.playPlace();
    },
    [stageSolved, grid, activePuzzle.id, activePuzzle.initialWords, activePuzzle.lockedMask]
  );

  const removeWordAt = useCallback(
    (idx: number) => {
      if (stageSolved || activePuzzle.lockedMask[idx] || grid[idx] === null) return;
      setHistory((h) => [...h.slice(-24), [...grid]]);
      setGridState((prev) => {
        const base =
          prev.puzzleId === activePuzzle.id ? prev.words : activePuzzle.initialWords;
        const next = [...base];
        next[idx] = null;
        return { puzzleId: activePuzzle.id, words: next };
      });
      setSelectedCellIdx(null);
      soundEngine.playRemove();
    },
    [stageSolved, activePuzzle.id, activePuzzle.initialWords, activePuzzle.lockedMask, grid]
  );

  const moveOrSwapCells = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (
        stageSolved ||
        fromIdx === toIdx ||
        activePuzzle.lockedMask[fromIdx] ||
        activePuzzle.lockedMask[toIdx]
      ) {
        return;
      }
      setHistory((h) => [...h.slice(-24), [...grid]]);
      setGridState((prev) => {
        const base =
          prev.puzzleId === activePuzzle.id ? prev.words : activePuzzle.initialWords;
        const next = [...base];
        [next[fromIdx], next[toIdx]] = [next[toIdx], next[fromIdx]];
        return { puzzleId: activePuzzle.id, words: next };
      });
      setMoves((m) => m + 1);
      setSelectedCellIdx(null);
      setSelectedBankWord(null);
      soundEngine.playPlace();
    },
    [stageSolved, grid, activePuzzle.id, activePuzzle.initialWords, activePuzzle.lockedMask]
  );

  const handleCellClick = useCallback(
    (idx: number) => {
      if (stageSolved || activePuzzle.lockedMask[idx]) return;
      const cellWord = grid[idx];

      // Case 1: Bank word is selected -> place it here (swapping existing non-seed word back to bank if any)
      if (selectedBankWord !== null) {
        placeBankWordAt(selectedBankWord, idx);
        return;
      }

      // Case 2: No board cell selected yet
      if (selectedCellIdx === null) {
        setSelectedCellIdx(idx);
        return;
      }

      // Case 3: Clicked same selected cell again -> if it has a word, return to bank; else deselect
      if (selectedCellIdx === idx) {
        if (cellWord !== null) {
          removeWordAt(idx);
        } else {
          setSelectedCellIdx(null);
        }
        return;
      }

      // Case 4: Another cell was already selected
      const prevWord = grid[selectedCellIdx];
      if (prevWord !== null) {
        // Move/swap placed word into target cell
        moveOrSwapCells(selectedCellIdx, idx);
      } else {
        // Previous selection was an empty cell; switch selection to newly clicked cell
        setSelectedCellIdx(idx);
      }
    },
    [
      stageSolved,
      activePuzzle.lockedMask,
      grid,
      selectedBankWord,
      selectedCellIdx,
      placeBankWordAt,
      removeWordAt,
      moveOrSwapCells,
    ]
  );

  const handleBankWordClick = (word: string) => {
    if (stageSolved) return;
    // If user selected an empty (or replaceable) board cell first, place directly into it!
    if (selectedCellIdx !== null && !activePuzzle.lockedMask[selectedCellIdx]) {
      placeBankWordAt(word, selectedCellIdx);
      return;
    }
    setSelectedBankWord((curr) => (curr === word ? null : word));
  };

  const handleUndo = () => {
    if (stageSolved || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setGridState({ puzzleId: activePuzzle.id, words: prev });
    setSelectedCellIdx(null);
    setSelectedBankWord(null);
    soundEngine.playRemove();
  };

  const handleReset = () => {
    if (stageSolved || moves === 0) return;
    setGridState({
      puzzleId: activePuzzle.id,
      words: [...activePuzzle.initialWords],
    });
    setHistory([]);
    setSelectedCellIdx(null);
    setSelectedBankWord(null);
    setHintMessage(null);
    setHintedCellIdx(null);
    soundEngine.playRemove();
  };

  const handleUseHintSpark = () => {
    if (stageSolved || hintsUsed >= activePuzzle.maxHintSparks) return;

    // Prefer selected empty (or incorrect non-seed) cell; otherwise first empty cell
    let targetIdx: number | null = null;
    if (
      selectedCellIdx !== null &&
      !activePuzzle.lockedMask[selectedCellIdx] &&
      grid[selectedCellIdx] !== activePuzzle.solutionWords[selectedCellIdx]
    ) {
      targetIdx = selectedCellIdx;
    } else {
      const firstEmpty = grid.findIndex(
        (w, i) => !activePuzzle.lockedMask[i] && w === null
      );
      if (firstEmpty !== -1) {
        targetIdx = firstEmpty;
      } else {
        const firstWrong = grid.findIndex(
          (w, i) => !activePuzzle.lockedMask[i] && w !== activePuzzle.solutionWords[i]
        );
        targetIdx = firstWrong !== -1 ? firstWrong : null;
      }
    }

    if (targetIdx === null) return;
    const solutionWord = activePuzzle.solutionWords[targetIdx];

    // If solutionWord is currently misplaced elsewhere on the board, clear that wrong slot first
    setHistory((h) => [...h.slice(-24), [...grid]]);
    setGridState((prev) => {
      const base =
        prev.puzzleId === activePuzzle.id ? prev.words : activePuzzle.initialWords;
      const next = [...base];
      const existingIdx = next.findIndex(
        (w, i) =>
          i !== targetIdx &&
          !activePuzzle.lockedMask[i] &&
          w?.toLowerCase() === solutionWord.toLowerCase()
      );
      if (existingIdx !== -1) {
        next[existingIdx] = null;
      }
      next[targetIdx] = solutionWord;
      return { puzzleId: activePuzzle.id, words: next };
    });

    setHintsUsed((n) => n + 1);
    setMoves((m) => m + 1);
    setSelectedCellIdx(null);
    setSelectedBankWord(null);
    setHintedCellIdx(targetIdx);

    // Find one valid neighbor association cue to explain WHY it fits!
    const sz = activePuzzle.size;
    const r = Math.floor(targetIdx / sz);
    const c = targetIdx % sz;
    const neighborOffsets = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    let cueText = '';
    for (const [dr, dc] of neighborOffsets) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < sz && nc >= 0 && nc < sz) {
        const neighborWord =
          grid[nr * sz + nc] ?? activePuzzle.solutionWords[nr * sz + nc];
        const edge = findAssociationEdge(solutionWord, neighborWord);
        if (edge) {
          cueText = ` — links cleanly with “${neighborWord}” (${edge.cue})`;
          break;
        }
      }
    }

    setHintMessage(
      `Hint Spark placed “${solutionWord}” at row ${r + 1}, col ${c + 1}${cueText}.`
    );
    soundEngine.playReceiverLock();
  };

  const handleAdvanceDailyStage = () => {
    if (dailyStageIdx === 0) {
      setDailyStageIdx(1);
      prevRowsRef.current = 0;
    } else {
      const scored = computeAssociationDailyScore(dailyRecords);
      const summary: AssociationDailySummary = {
        dateKey,
        challengeNumber,
        stages: dailyRecords,
        ...scored,
      };
      setDailySummary(summary);
      try {
        localStorage.setItem(associationStorageKey(dateKey), JSON.stringify(summary));
      } catch {
        // Ignore storage error
      }
    }
  };

  const myRank = useMemo(() => {
    if (!submittedEntry) return null;
    const idx = associationLeaderboard.findIndex((e) => e.uid === submittedEntry.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [associationLeaderboard, submittedEntry]);

  const activeName = submittedEntry?.displayName || displayName || 'Player';
  const activeHeadline = submittedEntry?.headline ?? headline;
  const activeStreak = submittedEntry?.streakAtSubmit || profile?.currentStreak || 1;

  const postText = useMemo(() => {
    if (!dailySummary) return '';
    return buildAssociationLinkedInPostText(
      dailySummary,
      myRank,
      associationLeaderboard.length,
      activeStreak,
      activeName
    );
  }, [dailySummary, myRank, associationLeaderboard.length, activeStreak, activeName]);

  const linkedInShareHref = useMemo(
    () => `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(postText)}`,
    [postText]
  );

  // Daily Complete Summary Screen
  if (playMode === 'daily' && dailySummary) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF] flex items-center gap-2">
              <span>Association Lattice</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Daily #{dailySummary.challengeNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{formatReadableDate(dailySummary.dateKey)}</span>
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4]">
              Association Web Complete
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

        <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#E5E2DC] dark:border-[#2B303B]">
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF]">
                All Links Connected · Unbroken Rows &amp; Columns · Zero Echoes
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
              <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Hint Sparks</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {dailySummary.hintsUsed}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Global Rank</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-[#059669] dark:text-[#34D399] tabular-nums">
                {myRank !== null ? `#${myRank}` : '—'}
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
                    {st.strengthGradientMode ? ' · Strength Gradient' : ''}
                  </div>
                  <div className="font-semibold text-base text-[#1C1917] dark:text-[#F5F5F4] mt-0.5">
                    {st.title}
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
                <h3 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                  Association Lattice Standings
                </h3>
                <span className="text-xs font-mono text-[#78716C] dark:text-[#9CA3AF] tabular-nums">
                  {associationLeaderboard.length} players today
                </span>
              </div>

              {submittedEntry ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/35 border border-[#059669]/25 dark:border-[#10B981]/35 text-sm text-[#065F46] dark:text-[#6EE7B7]">
                    <div className="font-semibold flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Association score posted for {dailySummary.dateKey}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#065F46]/85 dark:text-[#6EE7B7]/85">
                      Ranked {myRank !== null ? `#${myRank} globally` : 'today'} as{' '}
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
                      <span>Play More Boards</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : !user ? (
                <div className="space-y-4">
                  <p className="text-sm text-[#57534E] dark:text-[#D1D5DB] leading-relaxed">
                    Sign up or log in to post your Association Lattice score on today&apos;s
                    global leaderboard.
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
                      <label htmlFor="a-name" className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1">
                        Your Name
                      </label>
                      <input
                        id="a-name"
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
                      <label htmlFor="a-track" className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1">
                        League
                      </label>
                      <select
                        id="a-track"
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
                    <label htmlFor="a-headline" className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1">
                      City or Tagline (optional)
                    </label>
                    <input
                      id="a-headline"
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
                    {isPublishing ? 'Posting Score...' : 'Post Association Score'}
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 flex flex-col justify-between space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] mb-1">
                Share Association Matrix to LinkedIn
              </h3>
              <p className="text-xs text-[#78716C] dark:text-[#9CA3AF] mb-3">
                Spoiler-free result card showing your score, time, and challenge link.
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
                  downloadAssociationShareCardPng(
                    dailySummary,
                    activeName,
                    activeHeadline,
                    myRank,
                    associationLeaderboard.length,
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

  const continuousRows = evaluation.rowContinuous.filter(Boolean).length;
  const continuousCols = evaluation.colContinuous.filter(Boolean).length;
  const passingBlocks = evaluation.blocks.filter((b) => b.passesGradient).length;
  const sparksRemaining = Math.max(0, activePuzzle.maxHintSparks - hintsUsed);

  return (
    <div className="space-y-6">
      {/* Header & Workspace Switch */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF] flex flex-wrap items-center gap-2">
            <span>Association Lattice</span>
            <span aria-hidden="true">·</span>
            <span>{activePuzzle.tierLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#1C1917] dark:text-[#F5F5F4] font-semibold">
              {activePuzzle.title} ({activePuzzle.theme})
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4] text-balance">
            {stageSolved ? 'Word Web Complete!' : 'Connect Word Chains'}
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#D1D5DB]">
            Place words so every row and column links smoothly.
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
                {(
                  [
                    { id: 'casual4', label: '4×4 Casual' },
                    { id: 'standard4', label: '4×4' },
                    { id: 'expert5', label: '5×5 Expert' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setFreeTier(t.id);
                      if (t.id === 'expert5') setFreeGradient(true);
                      setFreeSeed(0);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      freeTier === t.id
                        ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                        : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {freeTier !== 'expert5' && (
                <button
                  type="button"
                  onClick={() => setFreeGradient((g) => !g)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    freeGradient
                      ? 'bg-[#FFFBEB] dark:bg-[#78350F]/35 border-[#D97706] text-[#92400E] dark:text-[#FCD34D]'
                      : 'bg-white dark:bg-[#171A21] border-[#D6D3CD] dark:border-[#373E4C] text-[#57534E] dark:text-[#D1D5DB] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
                  }`}
                >
                  {freeGradient ? '2×2 Strong: On' : '2×2 Strong: Off'}
                </button>
              )}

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

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`${
            activePuzzle.size === 5 ? 'lg:col-span-8' : 'lg:col-span-7'
          } bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-3 sm:p-5`}
        >
          <AssociationBoard
            puzzle={activePuzzle}
            grid={grid}
            evaluation={evaluation}
            selectedCellIdx={selectedCellIdx}
            selectedBankWord={selectedBankWord}
            hintedCellIdx={hintedCellIdx}
            disabled={stageSolved}
            onCellClick={handleCellClick}
            onRemoveCellWord={removeWordAt}
            onDropBankWordOnCell={placeBankWordAt}
            onMoveOrSwapCells={moveOrSwapCells}
          />
        </div>

        {/* Right Column: Word Bank, Rules Tracker & Hint Sparks */}
        <div className={`${activePuzzle.size === 5 ? 'lg:col-span-4' : 'lg:col-span-5'} space-y-5`}>
          {/* Word Bank */}
          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                Word Bank ({availableBankWords.length})
              </h2>
              <span className="text-xs text-[#78716C] dark:text-[#9CA3AF]">
                {selectedBankWord
                  ? `Tap cell for “${selectedBankWord}”`
                  : selectedCellIdx !== null && grid[selectedCellIdx] === null
                    ? 'Tap word below'
                    : 'Drag or tap'}
              </span>
            </div>

            {availableBankWords.length === 0 ? (
              <div className="p-3 rounded-xl bg-[#FAF9F7] dark:bg-[#1E222B] border border-[#E5E2DC] dark:border-[#2B303B] text-xs text-[#57534E] dark:text-[#D1D5DB]">
                All words placed. Swap cells if needed.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {availableBankWords.map((word) => {
                  const isSel = selectedBankWord === word;
                  return (
                    <button
                      key={word}
                      type="button"
                      draggable={!stageSolved}
                      disabled={stageSolved}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/json',
                          JSON.stringify({ source: 'bank', word })
                        );
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onClick={() => handleBankWordClick(word)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold capitalize transition-all cursor-grab active:cursor-grabbing ${
                        isSel
                          ? 'bg-[#2563EB] border-[#2563EB] text-white shadow-xs'
                          : 'bg-[#FAF9F7] dark:bg-[#1E222B] border-[#D6D3CD] dark:border-[#373E4C] text-[#1C1917] dark:text-[#F5F5F4] hover:border-[#2563EB] hover:bg-[#EFF6FF] dark:hover:bg-[#262D3D]'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            )}

            {activePuzzle.bankWords.length > activePuzzle.parMoves && (
              <p className="text-[11px] text-[#78716C] dark:text-[#9CA3AF]">
                Includes {activePuzzle.bankWords.length - activePuzzle.parMoves} decoy words.
              </p>
            )}
          </div>

          {/* Metrics, Rules Checklist & Controls */}
          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-5">
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[#E5E2DC] dark:border-[#2B303B]">
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Time</div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                  <LiveClock startMs={startMs} stopped={stageSolved} finalMs={elapsedMs} />
                </div>
              </div>
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Cells</div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {evaluation.filledCount}/{evaluation.totalCells}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Moves</div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                  {moves}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-[#F3F1EC] dark:border-[#242934]">
                <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Links</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    evaluation.validLinksCount === evaluation.totalLinksCount
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#57534E] dark:text-[#D1D5DB]'
                  }`}
                >
                  {evaluation.validLinksCount}/{evaluation.totalLinksCount}
                </span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-[#F3F1EC] dark:border-[#242934]">
                <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Rows &amp; Cols</span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    continuousRows === activePuzzle.size && continuousCols === activePuzzle.size
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#57534E] dark:text-[#D1D5DB]'
                  }`}
                >
                  {continuousRows}/{activePuzzle.size}R · {continuousCols}/{activePuzzle.size}C
                </span>
              </div>

              {activePuzzle.strengthGradientMode && (
                <div className="flex items-center justify-between py-1.5 border-b border-[#F3F1EC] dark:border-[#242934]">
                  <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">2×2 Strong (2+ ★)</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      passingBlocks === evaluation.blocks.length
                        ? 'text-[#059669] dark:text-[#34D399]'
                        : 'text-[#B45309] dark:text-[#FBBF24]'
                    }`}
                  >
                    {passingBlocks}/{evaluation.blocks.length}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between py-1.5">
                <span className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">No Repeats</span>
                <span
                  className={`font-semibold ${
                    evaluation.duplicateDirections.size === 0
                      ? 'text-[#059669] dark:text-[#34D399]'
                      : 'text-[#BE123C] dark:text-[#FB7185]'
                  }`}
                >
                  {evaluation.duplicateDirections.size === 0
                    ? 'Unique ✓'
                    : `${evaluation.duplicateDirections.size} duplicate`}
                </span>
              </div>
            </div>

            {hintMessage && (
              <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-[#78350F]/30 border border-[#F59E0B]/40 dark:border-[#F59E0B]/45 text-xs text-[#92400E] dark:text-[#FCD34D] leading-relaxed">
                {hintMessage}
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
                    Next Web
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
                    disabled={sparksRemaining <= 0}
                    onClick={handleUseHintSpark}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#92400E] dark:text-[#FCD34D] bg-[#FFFBEB] dark:bg-[#78350F]/30 border border-[#F59E0B]/40 dark:border-[#F59E0B]/45 rounded-lg hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/45 disabled:opacity-40 transition-colors whitespace-nowrap"
                  >
                    <CrossSpannersIcon className="w-3.5 h-3.5" />
                    <span>Spark ({sparksRemaining})</span>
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
