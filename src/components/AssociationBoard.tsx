import React, { useState } from 'react';
import { AlertTriangle, Check, Lock, Star, X } from 'lucide-react';
import {
  AssociationEvaluation,
  AssociationPuzzle,
  EdgeStatus,
} from '../types/association';

interface AssociationBoardProps {
  puzzle: AssociationPuzzle;
  grid: Array<string | null>;
  evaluation: AssociationEvaluation;
  selectedCellIdx: number | null;
  selectedBankWord: string | null;
  hintedCellIdx: number | null;
  disabled?: boolean;
  onCellClick: (idx: number) => void;
  onRemoveCellWord: (idx: number) => void;
  onDropBankWordOnCell: (word: string, targetIdx: number) => void;
  onMoveOrSwapCells: (fromIdx: number, toIdx: number) => void;
}

export const AssociationBoard: React.FC<AssociationBoardProps> = ({
  puzzle,
  grid,
  evaluation,
  selectedCellIdx,
  selectedBankWord,
  hintedCellIdx,
  disabled = false,
  onCellClick,
  onRemoveCellWord,
  onDropBankWordOnCell,
  onMoveOrSwapCells,
}) => {
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [inspectedHint, setInspectedHint] = useState<string | null>(null);

  React.useEffect(() => {
    setInspectedHint(null);
    setDragOverIdx(null);
  }, [puzzle.id]);

  const size = puzzle.size;
  const cellHeightClass =
    size === 4
      ? 'min-h-[64px] sm:min-h-[76px]'
      : 'min-h-[54px] sm:min-h-[66px]';

  const wordTextClass =
    size === 4
      ? 'text-[11px] sm:text-sm font-semibold'
      : 'text-[8.5px] sm:text-xs font-semibold';

  const handleDragStartCell = (idx: number, word: string, e: React.DragEvent) => {
    if (disabled || puzzle.lockedMask[idx]) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({ source: 'cell', index: idx, word })
    );
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropCell = (targetIdx: number, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverIdx(null);
    if (disabled || puzzle.lockedMask[targetIdx]) return;

    const raw = e.dataTransfer.getData('application/json');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as
        | { source: 'bank'; word: string }
        | { source: 'cell'; index: number; word: string };
      if (payload.source === 'bank' && payload.word) {
        onDropBankWordOnCell(payload.word, targetIdx);
      } else if (payload.source === 'cell' && typeof payload.index === 'number') {
        if (payload.index !== targetIdx) {
          onMoveOrSwapCells(payload.index, targetIdx);
        }
      }
    } catch {
      // Ignore invalid drag payload
    }
  };

  const renderEdgeButton = (
    edge: EdgeStatus,
    wordA: string | null,
    wordB: string | null,
    orientation: 'horizontal' | 'vertical',
    key: string
  ) => {
    const bothFilled = wordA !== null && wordB !== null;

    let label = 'Awaiting adjacent words';
    if (bothFilled) {
      if (edge.isEchoDuplicate) {
        label = `No Echo rule violated: "${wordA} → ${wordB}" appears more than once`;
      } else if (edge.valid && edge.cue) {
        const tier =
          edge.strength === 'strong'
            ? 'Strong link'
            : edge.strength === 'medium'
              ? 'Medium link'
              : 'Weak bridge';
        label = `${tier}: ${wordA} ↔ ${wordB} (${edge.cue})`;
      } else {
        label = `No direct association between "${wordA}" and "${wordB}"`;
      }
    }

    let visual: React.ReactNode;
    if (!bothFilled) {
      visual = (
        <span
          className={
            orientation === 'horizontal'
              ? 'w-3 h-[2px] rounded-full bg-[#CBD5E1] dark:bg-[#475569]'
              : 'h-3 w-[2px] rounded-full bg-[#CBD5E1] dark:bg-[#475569]'
          }
        />
      );
    } else if (edge.isEchoDuplicate) {
      visual = (
        <span className="w-4 h-4 rounded-md bg-[#FFE4E6] border border-[#BE123C] text-[#BE123C] flex items-center justify-center">
          <AlertTriangle className="w-2.5 h-2.5" />
        </span>
      );
    } else if (!edge.valid) {
      visual = (
        <span className="w-4 h-4 rounded-md bg-[#FFF1F2] border border-[#FB7185] text-[#BE123C] flex items-center justify-center">
          <X className="w-2.5 h-2.5" />
        </span>
      );
    } else if (edge.strength === 'strong') {
      visual = (
        <span
          className="w-4 h-4 rounded-md bg-[#ECFDF5] dark:bg-[#064E3B]/50 border border-[#059669]/50 dark:border-[#10B981]/50 text-[#059669] dark:text-[#34D399] flex items-center justify-center"
          title={label}
        >
          <Star className="w-2.5 h-2.5 fill-current" />
        </span>
      );
    } else if (edge.strength === 'medium') {
      visual = (
        <span
          className={
            orientation === 'horizontal'
              ? 'w-4 h-1 rounded-full bg-[#2563EB]/70 dark:bg-[#60A5FA]/80'
              : 'h-4 w-1 rounded-full bg-[#2563EB]/70 dark:bg-[#60A5FA]/80'
          }
          title={label}
        />
      );
    } else {
      visual = (
        <span
          className={
            orientation === 'horizontal'
              ? 'w-4 border-t-2 border-dashed border-[#D97706]'
              : 'h-4 border-l-2 border-dashed border-[#D97706]'
          }
          title={label}
        />
      );
    }

    return (
      <button
        key={key}
        type="button"
        onClick={() => setInspectedHint(label)}
        onMouseEnter={() => {
          if (bothFilled) setInspectedHint(label);
        }}
        title={label}
        aria-label={label}
        className="w-full h-full flex items-center justify-center cursor-help rounded-sm hover:bg-[#F3F1EC]/80 dark:hover:bg-[#262B35] transition-colors"
      >
        {visual}
      </button>
    );
  };

  // Build 2*size - 1 grid tracks for cells + edge connectors + 2x2 block nodes
  const connectorTrack = 'clamp(13px, 2.5vw, 18px)';
  const trackCols = Array.from({ length: size * 2 - 1 }, (_, i) =>
    i % 2 === 0 ? 'minmax(0, 1fr)' : connectorTrack
  ).join(' ');

  return (
    <div className="w-full select-none space-y-3">
      {/* Main Grid + Row Continuity Ticks */}
      <div className="flex items-stretch gap-1.5 sm:gap-2">
        <div
          className="flex-1 grid items-stretch"
          style={{
            gridTemplateColumns: trackCols,
            rowGap: '2px',
            columnGap: '2px',
          }}
        >
          {Array.from({ length: size * 2 - 1 }, (_, gridR) =>
            Array.from({ length: size * 2 - 1 }, (_, gridC) => {
              const isCellRow = gridR % 2 === 0;
              const isCellCol = gridC % 2 === 0;

              // 1. Word Cell (r, c)
              if (isCellRow && isCellCol) {
                const r = gridR / 2;
                const c = gridC / 2;
                const idx = r * size + c;
                const word = grid[idx];
                const isLocked = puzzle.lockedMask[idx];
                const isSelected = selectedCellIdx === idx;
                const isDragOver = dragOverIdx === idx;
                const isHinted = hintedCellIdx === idx;
                const canAcceptDrop = !disabled && !isLocked;

                const isHighlightedTarget =
                  !disabled &&
                  !isLocked &&
                  ((selectedBankWord !== null && word === null) ||
                    (selectedCellIdx !== null && selectedCellIdx !== idx));

                const emptyPalettes = [
                  {
                    box: 'bg-[#E0F2FE] border-[#7DD3FC] hover:bg-[#BAE6FD] hover:border-[#38BDF8]',
                    placed: 'bg-[#E0F2FE] border-[#0284C7] hover:bg-[#BAE6FD]',
                    text: 'text-[#0C4A6E]',
                  },
                  {
                    box: 'bg-[#E0E7FF] border-[#A5B4FC] hover:bg-[#C7D2FE] hover:border-[#818CF8]',
                    placed: 'bg-[#E0E7FF] border-[#4F46E5] hover:bg-[#C7D2FE]',
                    text: 'text-[#312E81]',
                  },
                  {
                    box: 'bg-[#FFEDD5] border-[#FDBA74] hover:bg-[#FED7AA] hover:border-[#FB923C]',
                    placed: 'bg-[#FFEDD5] border-[#EA580C] hover:bg-[#FED7AA]',
                    text: 'text-[#7C2D12]',
                  },
                  {
                    box: 'bg-white border-[#CBD5E1] hover:bg-[#F8FAFC] hover:border-[#94A3B8]',
                    placed: 'bg-white border-[#64748B] hover:bg-[#F8FAFC]',
                    text: 'text-[#1E293B]',
                  },
                  {
                    box: 'bg-[#F3E8FF] border-[#D8B4FE] hover:bg-[#E9D5FF] hover:border-[#C084FC]',
                    placed: 'bg-[#F3E8FF] border-[#9333EA] hover:bg-[#E9D5FF]',
                    text: 'text-[#4C1D95]',
                  },
                  {
                    box: 'bg-[#FEF9C3] border-[#FDE047] hover:bg-[#FEF08A] hover:border-[#FACC15]',
                    placed: 'bg-[#FEF9C3] border-[#CA8A04] hover:bg-[#FEF08A]',
                    text: 'text-[#713F12]',
                  },
                  {
                    box: 'bg-[#FFE4E6] border-[#FDA4AF] hover:bg-[#FECDD3] hover:border-[#FB7185]',
                    placed: 'bg-[#FFE4E6] border-[#E11D48] hover:bg-[#FECDD3]',
                    text: 'text-[#881337]',
                  },
                ];
                const emptyPalette = emptyPalettes[(r * 2 + c) % emptyPalettes.length];

                return (
                  <div
                    key={`cell-${idx}`}
                    draggable={!disabled && !isLocked && word !== null}
                    onDragStart={(e) => {
                      if (word) handleDragStartCell(idx, word, e);
                    }}
                    onDragOver={(e) => {
                      if (canAcceptDrop) {
                        e.preventDefault();
                        if (dragOverIdx !== idx) setDragOverIdx(idx);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragOverIdx === idx) setDragOverIdx(null);
                    }}
                    onDrop={(e) => handleDropCell(idx, e)}
                    onClick={() => {
                      if (!disabled) onCellClick(idx);
                    }}
                    role="button"
                    tabIndex={disabled ? -1 : 0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!disabled) onCellClick(idx);
                      } else if (
                        (e.key === 'Backspace' || e.key === 'Delete') &&
                        !disabled &&
                        !isLocked &&
                        word !== null
                      ) {
                        e.preventDefault();
                        onRemoveCellWord(idx);
                      }
                    }}
                    aria-label={
                      word
                        ? `${word}${isLocked ? ', locked seed word' : ', placed word'}`
                        : `Empty word cell at row ${r + 1} column ${c + 1}`
                    }
                    className={`relative ${cellHeightClass} min-w-0 overflow-hidden rounded-xl border-[1.5px] px-0.5 sm:px-1.5 pt-3.5 pb-1.5 sm:pt-4 sm:pb-2 flex flex-col items-center justify-center text-center transition-all ${
                      disabled ? 'cursor-default' : isLocked ? 'cursor-default' : 'cursor-pointer'
                    } focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                      isLocked
                        ? 'bg-[#1C1917] border-[#0C0A09] dark:border-[#44403C] text-white shadow-xs'
                        : isSelected
                          ? 'bg-[#EFF6FF] border-[#2563EB] ring-2 ring-[#2563EB]/30 text-[#111827]'
                          : isDragOver
                            ? 'bg-[#DBEAFE] border-[#2563EB] border-dashed text-[#111827]'
                            : isHinted
                              ? 'bg-[#FEF3C7] border-[#D97706] ring-2 ring-[#F59E0B]/35 text-[#111827]'
                              : word !== null
                                ? `${emptyPalette.placed} text-[#111827] shadow-2xs`
                                : isHighlightedTarget
                                  ? `${emptyPalette.box} border-dashed ring-2 ring-[#2563EB]/40`
                                  : `${emptyPalette.box} border-dashed`
                    }`}
                  >
                    {isLocked && (
                      <Lock
                        className="absolute top-1 left-1 sm:top-1.5 sm:left-1.5 w-2.5 h-2.5 text-white/90 pointer-events-none"
                        aria-hidden="true"
                      />
                    )}

                    {!isLocked && !disabled && word !== null && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveCellWord(idx);
                        }}
                        title={`Return "${word}" to word bank`}
                        aria-label={`Remove ${word}`}
                        className="absolute top-0.5 right-0.5 sm:top-1 sm:right-1 w-4 h-4 rounded-sm flex items-center justify-center text-[#1C1917]/80 hover:text-[#BE123C] hover:bg-white/80 transition-colors"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}

                    {word !== null ? (
                      <span className={`${wordTextClass} leading-tight tracking-tight capitalize wrap-tile-text`}>
                        {word}
                      </span>
                    ) : (
                      <span
                        className={`text-[9.5px] sm:text-[10px] font-semibold leading-none ${
                          isSelected ? 'text-[#1D4ED8]' : emptyPalette.text
                        }`}
                      >
                        {isSelected ? 'Target' : 'Empty'}
                      </span>
                    )}
                  </div>
                );
              }

              // 2. Horizontal Edge Connector
              if (isCellRow && !isCellCol) {
                const r = gridR / 2;
                const c = (gridC - 1) / 2;
                const edge = evaluation.horizontalEdges[r][c];
                return renderEdgeButton(
                  edge,
                  grid[r * size + c],
                  grid[r * size + c + 1],
                  'horizontal',
                  `h-${r}-${c}`
                );
              }

              // 3. Vertical Edge Connector
              if (!isCellRow && isCellCol) {
                const r = (gridR - 1) / 2;
                const c = gridC / 2;
                const edge = evaluation.verticalEdges[r][c];
                return renderEdgeButton(
                  edge,
                  grid[r * size + c],
                  grid[(r + 1) * size + c],
                  'vertical',
                  `v-${r}-${c}`
                );
              }

              // 4. 2x2 Block Intersection Node (Strength Gradient Indicator)
              const br = (gridR - 1) / 2;
              const bc = (gridC - 1) / 2;
              const block = evaluation.blocks.find(
                (b) => b.topLeftRow === br && b.topLeftCol === bc
              );

              if (!puzzle.strengthGradientMode || !block) {
                return (
                  <div
                    key={`node-${br}-${bc}`}
                    className="h-5 flex items-center justify-center"
                    aria-hidden="true"
                  >
                    <span className="w-1 h-1 rounded-full bg-[#E5E2DC] dark:bg-[#373E4C]" />
                  </div>
                );
              }

              const tip = `2×2 Block (${br + 1},${bc + 1}): ${block.strongCount}/2 Strong links${
                block.passesGradient ? ' (Valid)' : ''
              }`;

              return (
                <button
                  key={`node-${br}-${bc}`}
                  type="button"
                  onClick={() => setInspectedHint(tip)}
                  title={tip}
                  aria-label={tip}
                  className={`h-5 w-5 mx-auto rounded-sm text-[9px] font-mono font-bold tabular-nums flex items-center justify-center border transition-colors ${
                    block.passesGradient
                      ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#059669]/50 dark:border-[#10B981]/50 text-[#059669] dark:text-[#34D399]'
                      : block.allLinked
                        ? 'bg-[#FFFBEB] dark:bg-[#78350F]/35 border-[#D97706] text-[#B45309] dark:text-[#FCD34D]'
                        : 'bg-[#FAF9F7] dark:bg-[#22262E] border-[#E5E2DC] dark:border-[#323844] text-[#A8A29E] dark:text-[#9CA3AF]'
                  }`}
                >
                  {block.strongCount}
                </button>
              );
            })
          )}
        </div>

        {/* Right Edge: Row Continuity Column */}
        <div
          className={`${size === 5 ? 'w-6 sm:w-8' : 'w-7 sm:w-8'} shrink-0 grid`}
          style={{
            gridTemplateRows: Array.from({ length: size * 2 - 1 }, (_, i) =>
              i % 2 === 0 ? '1fr' : '20px'
            ).join(' '),
            rowGap: '2px',
          }}
        >
          {Array.from({ length: size * 2 - 1 }, (_, gridR) => {
            if (gridR % 2 === 1) return <div key={`rsp-${gridR}`} aria-hidden="true" />;
            const r = gridR / 2;
            const ok = evaluation.rowContinuous[r];
            return (
              <div
                key={`row-status-${r}`}
                title={
                  ok
                    ? `Row ${r + 1}: Continuous association chain`
                    : `Row ${r + 1}: Needs unbroken left-to-right associations`
                }
                className={`rounded-lg border flex items-center justify-center text-[10px] font-mono font-semibold transition-colors ${
                  ok
                    ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#059669]/40 dark:border-[#10B981]/45 text-[#059669] dark:text-[#34D399]'
                    : 'bg-[#FAF9F7] dark:bg-[#22262E] border-[#E5E2DC] dark:border-[#323844] text-[#A8A29E] dark:text-[#9CA3AF]'
                }`}
              >
                {ok ? <Check className="w-3.5 h-3.5" /> : `R${r + 1}`}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Column Continuity Bar */}
      <div className="flex items-center gap-2">
        <div
          className="flex-1 grid"
          style={{ gridTemplateColumns: trackCols, columnGap: '2px' }}
        >
          {Array.from({ length: size * 2 - 1 }, (_, gridC) => {
            if (gridC % 2 === 1) return <div key={`csp-${gridC}`} aria-hidden="true" />;
            const c = gridC / 2;
            const ok = evaluation.colContinuous[c];
            return (
              <div
                key={`col-status-${c}`}
                title={
                  ok
                    ? `Column ${c + 1}: Continuous top-to-bottom chain`
                    : `Column ${c + 1}: Needs unbroken top-to-bottom associations`
                }
                className={`py-1 rounded-lg border flex items-center justify-center gap-1 text-[10px] font-mono font-medium transition-colors ${
                  ok
                    ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#059669]/40 dark:border-[#10B981]/45 text-[#059669] dark:text-[#34D399]'
                    : 'bg-[#FAF9F7] dark:bg-[#22262E] border-[#E5E2DC] dark:border-[#323844] text-[#A8A29E] dark:text-[#9CA3AF]'
                }`}
              >
                {ok ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>C{c + 1}</span>
                  </>
                ) : (
                  <span>C{c + 1}</span>
                )}
              </div>
            );
          })}
        </div>
        <div className={`${size === 5 ? 'w-6 sm:w-8' : 'w-7 sm:w-8'} text-center text-[9px] text-[#78716C] dark:text-[#9CA3AF] shrink-0`}>Chain</div>
      </div>

      {/* Link Legend & Live Link Inspector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-[#F3F1EC] dark:border-[#242934] text-[11px] text-[#57534E] dark:text-[#9CA3AF]">
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-1">
            <Star className="w-3 h-3 text-[#059669] dark:text-[#34D399] fill-current" />
            <span>Strong</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-1 rounded-full bg-[#2563EB]/75 dark:bg-[#60A5FA]/80 inline-block" />
            <span>Medium</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 border-t-2 border-dashed border-[#D97706] inline-block" />
            <span>Weak</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <X className="w-3 h-3 text-[#BE123C] dark:text-[#FB7185]" />
            <span>Broken</span>
          </span>
        </div>
        <div className="text-[#1C1917] dark:text-[#F5F5F4] font-medium leading-snug">
          {inspectedHint ?? 'Tap any connector between two words to inspect their association'}
        </div>
      </div>
    </div>
  );
};
