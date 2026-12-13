import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  RefreshCw,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GridCoord, SequenceMode } from '../types/game';
import {
  coordKey,
  evaluatePath,
  formatDurationMs,
  generatePracticeStage,
  isAdjacent,
} from '../engine/pictureEngine';
import { soundEngine } from '../engine/sound';
import { PictureBoard } from './PictureBoard';
import { CrossSpannersIcon } from './CrossSpannersIcon';

interface PracticeViewProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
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

export const PracticeView: React.FC<PracticeViewProps> = ({
  soundEnabled,
  onToggleSound,
}) => {
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(1);
  const [preferredMode, setPreferredMode] = useState<SequenceMode>('alphabets');
  const [seedCounter, setSeedCounter] = useState<number>(0);

  const stage = useMemo(
    () => generatePracticeStage(difficulty, seedCounter, preferredMode),
    [difficulty, seedCounter, preferredMode]
  );

  const stageInstanceKey = `${stage.id}-${difficulty}-${seedCounter}-${preferredMode}`;
  const [pathState, setPathState] = useState<{ key: string; coords: GridCoord[] }>(() => ({
    key: stageInstanceKey,
    coords: [stage.solutionPath[0]],
  }));
  const path = useMemo(
    () => (pathState.key === stageInstanceKey ? pathState.coords : [stage.solutionPath[0]]),
    [pathState, stageInstanceKey, stage.solutionPath]
  );

  const [startTime, setStartTime] = useState(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);
  const [solvedStageKey, setSolvedStageKey] = useState<string | null>(null);
  const prevCheckpointsRef = useRef(1);
  const solved = solvedStageKey === stageInstanceKey;

  useEffect(() => {
    setPathState({ key: stageInstanceKey, coords: [stage.solutionPath[0]] });
    setStartTime(Date.now());
    setElapsedMs(0);
    setSolvedStageKey(null);
    prevCheckpointsRef.current = 1;
  }, [stageInstanceKey, stage.solutionPath]);

  const evaluation = useMemo(() => evaluatePath(stage, path), [stage, path]);

  useEffect(() => {
    if (solved) return;
    if (evaluation.matchedCheckpoints.size > prevCheckpointsRef.current && !evaluation.isSolved) {
      soundEngine.playReceiverLock();
    }
    prevCheckpointsRef.current = evaluation.matchedCheckpoints.size;

    if (evaluation.isSolved) {
      setSolvedStageKey(stageInstanceKey);
      setElapsedMs(Date.now() - startTime);
      soundEngine.playStageClear();
    }
  }, [evaluation.isSolved, evaluation.matchedCheckpoints.size, solved, stageInstanceKey, startTime]);

  const handleStepTo = (row: number, col: number) => {
    if (solved) return;
    const targetKey = coordKey(row, col);
    const existingIdx = path.findIndex((c) => coordKey(c.row, c.col) === targetKey);

    if (existingIdx !== -1 && existingIdx < path.length - 1) {
      setPathState({ key: stageInstanceKey, coords: path.slice(0, existingIdx + 1) });
      soundEngine.playRemove();
      return;
    }

    if (existingIdx === path.length - 1) return;

    const head = path[path.length - 1];
    if (!head || !isAdjacent(head, { row, col })) return;
    if (path.length >= stage.totalSteps) return;

    const cp = stage.checkpoints.find((c) => c.row === row && c.col === col);
    if (cp && cp.step !== path.length + 1) return;

    setPathState((prev) => {
      const base = prev.key === stageInstanceKey ? prev.coords : [stage.solutionPath[0]];
      return { key: stageInstanceKey, coords: [...base, { row, col }] };
    });
    soundEngine.playPlace();
  };

  const handleUndo = () => {
    if (solved || path.length <= 1) return;
    setPathState((prev) => {
      const base = prev.key === stageInstanceKey ? prev.coords : [stage.solutionPath[0]];
      return { key: stageInstanceKey, coords: base.slice(0, -1) };
    });
    soundEngine.playRemove();
  };

  const handleReset = () => {
    if (solved || path.length <= 1) return;
    setPathState({ key: stageInstanceKey, coords: [stage.solutionPath[0]] });
    soundEngine.playRemove();
  };

  const handleHint = () => {
    if (solved) return;
    let prefixLen = 0;
    while (
      prefixLen < path.length &&
      prefixLen < stage.solutionPath.length &&
      path[prefixLen].row === stage.solutionPath[prefixLen].row &&
      path[prefixLen].col === stage.solutionPath[prefixLen].col
    ) {
      prefixLen++;
    }
    const nextCp = stage.checkpoints.find((cp) => cp.step > prefixLen);
    const targetLen = nextCp
      ? Math.min(nextCp.step, prefixLen + 4)
      : Math.min(stage.totalSteps, prefixLen + 3);
    const nextPath = stage.solutionPath.slice(0, Math.max(prefixLen + 1, targetLen));
    setPathState({ key: stageInstanceKey, coords: nextPath });
    soundEngine.playReceiverLock();
  };

  const supportsAlphabets = stage.totalSteps <= 26;

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-[#78716C] dark:text-[#9CA3AF] flex items-center gap-2">
            <span>{stage.size}×{stage.size}</span>
            <span aria-hidden="true">·</span>
            <span>{stage.totalSteps} boxes</span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4]">
            {solved ? stage.name : `Connect ${stage.startLabel} → ${stage.endLabel}`}
          </h1>
          <p className="mt-1 text-sm text-[#57534E] dark:text-[#D1D5DB]">
            {solved ? `${stage.category} · ${stage.clue}` : `Clue: ${stage.clue}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Grid Size Selector */}
          <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg">
            {([1, 2, 3] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setDifficulty(lvl);
                  setSeedCounter(0);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  difficulty === lvl
                    ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                    : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
                }`}
              >
                {lvl === 1 ? '4×4' : lvl === 2 ? '5×5' : '6×6'}
              </button>
            ))}
          </div>

          {/* Alphabets vs Numbers Selector (for grids <= 26 boxes) */}
          {supportsAlphabets && (
            <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg">
              <button
                type="button"
                onClick={() => setPreferredMode('alphabets')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  preferredMode === 'alphabets'
                    ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                    : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
                }`}
              >
                A–{stage.size === 4 ? 'P' : 'Y'}
              </button>
              <button
                type="button"
                onClick={() => setPreferredMode('numbers')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  preferredMode === 'numbers'
                    ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                    : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
                }`}
              >
                1–{stage.totalSteps}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSeedCounter((c) => c + 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white dark:text-[#1C1917] bg-[#1C1917] dark:bg-[#F5F5F4] rounded-lg hover:bg-[#292524] dark:hover:bg-[#E7E5E4] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* Two-Column Practice Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-4 sm:p-6">
          <PictureBoard
            stage={stage}
            path={path}
            evaluation={evaluation}
            onStepTo={handleStepTo}
            disabled={solved}
          />
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 sm:p-6 space-y-5">
            {/* Live Progress Strip */}
            <div className="grid grid-cols-3 gap-4 pb-4 border-b border-[#E5E2DC] dark:border-[#2B303B]">
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Time</div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                  <LiveClock startMs={startTime} stopped={solved} finalMs={elapsedMs} />
                </div>
              </div>
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Boxes</div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {path.length} / {stage.totalSteps}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Next</div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                  {evaluation.nextCheckpoint ? evaluation.nextCheckpoint.label : 'Done'}
                </div>
              </div>
            </div>

            {solved ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/35 border border-[#059669]/30 dark:border-[#10B981]/35 text-[#065F46] dark:text-[#6EE7B7]">
                  <div className="font-semibold text-sm flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{stage.name} ({formatDurationMs(elapsedMs)})</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSeedCounter((c) => c + 1)}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                >
                  Next Picture
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
                  Drag or tap from{' '}
                  <strong className="font-mono text-[#1C1917] dark:text-[#F5F5F4]">{evaluation.currentLabel}</strong>{' '}
                  to{' '}
                  <strong className="font-mono text-[#2563EB] dark:text-[#60A5FA]">
                    {evaluation.nextCheckpoint?.label ?? stage.endLabel}
                  </strong>
                  . Fill all boxes.
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E5E2DC] dark:border-[#2B303B]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={path.length <= 1}
                      onClick={handleUndo}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      <span>Undo</span>
                    </button>

                    <button
                      type="button"
                      disabled={path.length <= 1}
                      onClick={handleReset}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleHint}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#92400E] dark:text-[#FCD34D] bg-[#FFFBEB] dark:bg-[#78350F]/30 border border-[#F59E0B]/40 dark:border-[#F59E0B]/45 rounded-lg hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/45 transition-colors whitespace-nowrap"
                    >
                      <CrossSpannersIcon className="w-3.5 h-3.5" />
                      <span>Hint</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleSound}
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
        </div>
      </div>
    </div>
  );
};
