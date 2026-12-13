import React, { useState } from 'react';
import { ArrowRight, Check, Lock, RotateCw } from 'lucide-react';
import { QuoteMatrixCell, QuoteMatrixEvaluation, QuotePuzzle } from '../types/quote';
import { areGridIndicesAdjacent } from '../engine/quoteEngine';
import { AuthorPortrait } from './AuthorPortrait';
import { CrossSpannersIcon } from './CrossSpannersIcon';

interface QuoteBoardProps {
  puzzle: QuotePuzzle;
  grid: QuoteMatrixCell[];
  evaluation: QuoteMatrixEvaluation;
  selectedIdx: number | null;
  insightPairId: string | null;
  disabled?: boolean;
  onSelectOrSwap: (index: number) => void;
  onSwapPair: (aIdx: number, bIdx: number) => void;
  onFlipFace: (index: number) => void;
}

export const QuoteBoard: React.FC<QuoteBoardProps> = React.memo(({
  puzzle,
  grid,
  evaluation,
  selectedIdx,
  insightPairId,
  disabled = false,
  onSelectOrSwap,
  onSwapPair,
  onFlipFace,
}) => {
  const dragOriginRef = React.useRef<number | null>(null);
  const [hoveredCell, setHoveredCell] = useState<QuoteMatrixCell | null>(null);
  const size = puzzle.size;

  React.useEffect(() => {
    setHoveredCell(null);
    dragOriginRef.current = null;
  }, [puzzle.id]);

  React.useEffect(() => {
    const clearDrag = () => {
      dragOriginRef.current = null;
    };
    window.addEventListener('pointerup', clearDrag);
    window.addEventListener('pointercancel', clearDrag);
    return () => {
      window.removeEventListener('pointerup', clearDrag);
      window.removeEventListener('pointercancel', clearDrag);
    };
  }, []);

  const handlePointerDown = (idx: number, e: React.PointerEvent) => {
    if (disabled) return;
    // Ignore pointer drag when clicking the dedicated flip button
    if ((e.target as HTMLElement).closest('[data-flip-btn="true"]')) return;
    dragOriginRef.current = idx;
  };

  const handlePointerEnter = (idx: number) => {
    const origin = dragOriginRef.current;
    if (disabled || origin === null || origin === idx) return;
    if (areGridIndicesAdjacent(origin, idx, size)) {
      onSwapPair(origin, idx);
      dragOriginRef.current = null;
    }
  };

  const handlePointerMoveGrid = (e: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (disabled || origin === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el) return;
    const cardEl = el.closest<HTMLElement>('[data-quote-idx]');
    if (!cardEl) return;
    const targetIdx = Number(cardEl.dataset.quoteIdx);
    if (!Number.isNaN(targetIdx) && targetIdx !== origin && areGridIndicesAdjacent(origin, targetIdx, size)) {
      onSwapPair(origin, targetIdx);
      dragOriginRef.current = null;
    }
  };

  const handlePointerUp = () => {
    dragOriginRef.current = null;
  };

  const cardHeightClass =
    size === 4
      ? 'min-h-[126px] sm:min-h-[136px] h-full p-2 sm:p-2.5'
      : size === 5
        ? 'min-h-[124px] sm:min-h-[134px] h-full p-1.5 sm:p-2'
        : 'min-h-[134px] sm:min-h-[146px] lg:min-h-[152px] h-full px-1 py-1.5 sm:p-2';

  const inspectedCell =
    (selectedIdx !== null ? grid[selectedIdx] : null) ?? hoveredCell;

  return (
    <div
      className="w-full select-none space-y-2.5"
      onPointerMove={handlePointerMoveGrid}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        handlePointerUp();
        setHoveredCell(null);
      }}
    >
      {/* Matrix Grid + Right-Edge Row Resonance Indicators (fits cleanly inside all viewport widths) */}
      <div className={size === 6 ? 'w-full space-y-1.5 sm:space-y-2' : 'w-full space-y-2.5'}>
        {Array.from({ length: size }, (_, r) => {
          const rowResonant = evaluation.rowResonance[r];
          return (
            <div key={r} className={`flex items-stretch ${size === 6 ? 'gap-1 sm:gap-1.5' : 'gap-1.5 sm:gap-2'}`}>
              <div
                className={`flex-1 grid min-w-0 ${size === 6 ? 'gap-1 sm:gap-1.5' : 'gap-1.5 sm:gap-2'}`}
                style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: size }, (_, c) => {
                  const idx = r * size + c;
                  const cell = grid[idx];
                  if (!cell) return null;
                  const isSelected = selectedIdx === idx;
                  const isNeighborOfSelected =
                    selectedIdx !== null && areGridIndicesAdjacent(selectedIdx, idx, size);
                  const isOnDiagonal = puzzle.diagonalMode && r === c;
                  const isInsightMatch = insightPairId !== null && cell.pairId === insightPairId;

                  if (cell.kind === 'blank') {
                    const bridgePalettes = [
                      {
                        tile: 'border-[#7DD3FC] bg-[#E0F2FE] hover:bg-[#BAE6FD]',
                        label: 'text-[#0C4A6E]',
                      },
                      {
                        tile: 'border-[#C4B5FD] bg-[#F3E8FF] hover:bg-[#E9D5FF]',
                        label: 'text-[#4C1D95]',
                      },
                      {
                        tile: 'border-[#A5B4FC] bg-[#E0E7FF] hover:bg-[#C7D2FE]',
                        label: 'text-[#312E81]',
                      },
                      {
                        tile: 'border-[#CBD5E1] bg-white hover:bg-[#F8FAFC]',
                        label: 'text-[#1E293B]',
                      },
                      {
                        tile: 'border-[#FDBA74] bg-[#FFEDD5] hover:bg-[#FED7AA]',
                        label: 'text-[#7C2D12]',
                      },
                      {
                        tile: 'border-[#FDE047] bg-[#FEF9C3] hover:bg-[#FEF08A]',
                        label: 'text-[#713F12]',
                      },
                      {
                        tile: 'border-[#FDA4AF] bg-[#FFE4E6] hover:bg-[#FECDD3]',
                        label: 'text-[#881337]',
                      },
                    ];
                    const palette = bridgePalettes[(r * 2 + c) % bridgePalettes.length];
                    return (
                      <button
                        key={cell.cellId}
                        type="button"
                        data-quote-idx={idx}
                        disabled={disabled}
                        onClick={() => onSelectOrSwap(idx)}
                        onMouseEnter={() => setHoveredCell(cell)}
                        onPointerDown={(e) => handlePointerDown(idx, e)}
                        onPointerEnter={() => handlePointerEnter(idx)}
                        title="Empty sliding space — slide cards through Bridges, then leave 1 on the outer left or right edge of each row."
                        aria-label={`Empty bridge slot at row ${r + 1} column ${c + 1}`}
                        className={`${cardHeightClass} min-w-0 overflow-hidden rounded-xl border-[1.5px] border-dashed flex flex-col items-center justify-center transition-colors touch-none ${
                          isSelected
                            ? 'border-[#2563EB] bg-[#DBEAFE] ring-2 ring-[#2563EB]/30'
                            : isNeighborOfSelected
                              ? 'border-[#2563EB] bg-[#EFF6FF]'
                              : isOnDiagonal
                                ? 'border-[#D97706] bg-[#FEF3C7] hover:bg-[#FDE68A]'
                                : palette.tile
                        }`}
                      >
                        <span
                          className={`text-[10px] font-bold ${
                            isOnDiagonal && !isSelected ? 'text-[#78350F]' : palette.label
                          }`}
                        >
                          Bridge
                        </span>
                      </button>
                    );
                  }

                    const isFace = cell.kind === 'face';
                    const isLockedFace = isFace && evaluation.lockedFaceCellIds.has(cell.cellId);
                    const isMatchedSaying = !isFace && evaluation.matchedSayingCellIds.has(cell.cellId);

                    // Light/pastel colorful swatches for Saying cards (including white, excluding green/black constants)
                    const sayingPalettes = [
                      'border-[#7DD3FC] bg-[#E0F2FE] hover:border-[#0284C7]', // Sky
                      'border-[#A5B4FC] bg-[#E0E7FF] hover:border-[#4F46E5]', // Periwinkle
                      'border-[#FDBA74] bg-[#FFEDD5] hover:border-[#EA580C]', // Apricot
                      'border-[#CBD5E1] bg-white hover:border-[#64748B]', // White
                      'border-[#D8B4FE] bg-[#F3E8FF] hover:border-[#9333EA]', // Lavender
                      'border-[#FDE047] bg-[#FEF9C3] hover:border-[#CA8A04]', // Butter
                      'border-[#FDA4AF] bg-[#FFE4E6] hover:border-[#E11D48]', // Rose
                    ];

                    // Deep, thick rich swatches for unlocked Author cards (distinct from black locked & green matched)
                    const authorPalettes = [
                      'border-[#172554] bg-[#1E40AF] hover:border-[#60A5FA] text-white', // Deep Cobalt
                      'border-[#4C0519] bg-[#9F1239] hover:border-[#FB7185] text-white', // Deep Crimson
                      'border-[#2E1065] bg-[#6D28D9] hover:border-[#C084FC] text-white', // Deep Royal Purple
                      'border-[#431407] bg-[#9A3412] hover:border-[#FB923C] text-white', // Deep Terracotta
                      'border-[#1E1B4B] bg-[#3730A3] hover:border-[#818CF8] text-white', // Deep Indigo
                      'border-[#422006] bg-[#854D0E] hover:border-[#FACC15] text-white', // Deep Ochre
                      'border-[#500724] bg-[#9D174D] hover:border-[#F472B6] text-white', // Deep Berry
                    ];

                    let hash = 0;
                    for (let i = 0; i < cell.cellId.length; i++) {
                      hash = (hash * 31 + cell.cellId.charCodeAt(i)) >>> 0;
                    }
                    const sayingPalette = sayingPalettes[hash % sayingPalettes.length];
                    const authorPalette = authorPalettes[hash % authorPalettes.length];

                    const showsRightLink = isMatchedSaying;

                    return (
                      <div
                        key={cell.cellId}
                        data-quote-idx={idx}
                        role="button"
                        tabIndex={disabled ? -1 : 0}
                        onClick={() => onSelectOrSwap(idx)}
                        onMouseEnter={() => setHoveredCell(cell)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectOrSwap(idx);
                          } else if (e.key.toLowerCase() === 'f' && isFace && !isLockedFace) {
                            e.preventDefault();
                            onFlipFace(idx);
                          }
                        }}
                        onPointerDown={(e) => handlePointerDown(idx, e)}
                        onPointerEnter={() => handlePointerEnter(idx)}
                        aria-label={
                          isFace
                            ? `${cell.author}, ${cell.yearLabel}${cell.rotated ? ', upside down' : ''}${
                                isLockedFace ? ', locked match' : ''
                              }`
                            : `Quote: ${cell.saying}`
                        }
                        className={`relative ${cardHeightClass} min-w-0 overflow-hidden rounded-xl ${
                          isFace ? 'border-2' : 'border-[1.5px]'
                        } flex flex-col justify-between gap-1 transition-all cursor-pointer touch-none focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                          isLockedFace
                            ? isSelected
                              ? 'border-[#3B82F6] bg-[#0A0A0A] text-white ring-2 ring-[#3B82F6]/70 shadow-sm'
                              : 'border-black dark:border-[#52525B] bg-[#0A0A0A] text-white shadow-sm'
                            : isFace
                              ? isSelected
                                ? 'border-[#93C5FD] bg-[#2563EB] text-white ring-2 ring-[#60A5FA]/70 shadow-sm'
                                : isInsightMatch
                                  ? 'border-[#FBBF24] bg-[#92400E] text-white ring-2 ring-[#F59E0B]/70'
                                  : isNeighborOfSelected
                                    ? `${authorPalette} ring-2 ring-[#60A5FA]/80 shadow-xs`
                                    : isOnDiagonal
                                      ? `${authorPalette} ring-2 ring-[#FBBF24]/80 shadow-xs`
                                      : `${authorPalette} shadow-xs`
                              : isSelected
                                ? 'border-[#2563EB] bg-[#DBEAFE] ring-2 ring-[#2563EB]/35 shadow-xs'
                                : isInsightMatch
                                  ? 'border-[#D97706] bg-[#FEF3C7] ring-2 ring-[#F59E0B]/45'
                                  : isMatchedSaying
                                    ? 'border-[#059669] bg-[#D1FAE5]'
                                    : isNeighborOfSelected
                                      ? `${sayingPalette} ring-2 ring-[#2563EB]/45`
                                      : isOnDiagonal
                                        ? `${sayingPalette} ring-2 ring-[#D97706]/55`
                                        : sayingPalette
                        }`}
                      >
                        {isFace ? (
                          <>
                            {/* Top Row: Year + Lock/Flip Action */}
                            <div className="flex items-center justify-between gap-0.5 w-full min-w-0 shrink-0">
                              <span
                                className={`font-mono ${
                                  size === 6 ? 'text-[7px] sm:text-[9px]' : 'text-[8.5px] sm:text-[10px]'
                                } font-semibold tabular-nums leading-none flex items-center gap-0.5 min-w-0 wrap-tile-text text-white/95`}
                              >
                                {isOnDiagonal && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-xs bg-[#FBBF24] shrink-0"
                                    title={`Diagonal slot (${cell.theme})`}
                                  />
                                )}
                                <span>{cell.yearLabel}</span>
                              </span>

                              {isLockedFace ? (
                                <span
                                  title="Locked by matched saying"
                                  className="inline-flex items-center shrink-0 text-[#6EE7B7]"
                                >
                                  <Lock className="w-3 h-3" />
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  data-flip-btn="true"
                                  disabled={disabled}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onFlipFace(idx);
                                  }}
                                  title="Rotate face 180°"
                                  aria-label={`Flip ${cell.author} face card 180 degrees`}
                                  className={`p-[3px] sm:p-1 rounded-md border shrink-0 transition-colors ${
                                    cell.rotated
                                      ? 'bg-[#FFE4E6] border-[#FDA4AF] text-[#9F1239] hover:bg-white'
                                      : 'bg-white/95 border-black/30 text-[#111827] hover:bg-white'
                                  }`}
                                >
                                  <RotateCw className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                </button>
                              )}
                            </div>

                            {/* Rotating Face + Complete Author Nameplate (Flips 180° visually without clipping or overlapping!) */}
                            <div
                              className={`flex-1 w-full min-w-0 flex flex-col items-center justify-center gap-0.5 py-0.5 transition-transform duration-200 ${
                                cell.rotated ? 'rotate-180' : 'rotate-0'
                              }`}
                            >
                              {cell.portrait && (
                                <AuthorPortrait
                                  style={cell.portrait}
                                  accentColor={cell.accentColor}
                                  size={size === 6 ? 'xs' : size === 5 ? 'sm' : 'md'}
                                />
                              )}
                              <div
                                className={`w-full text-center font-bold leading-[1.16] px-0.5 wrap-tile-text text-white ${
                                  size === 6
                                    ? 'text-[8px] sm:text-[9.5px]'
                                    : size === 5
                                      ? 'text-[10px] sm:text-[11px]'
                                      : 'text-[11px] sm:text-xs'
                                }`}
                              >
                                {cell.author}
                              </div>
                            </div>

                            {/* Bottom Status Text (complete, high-contrast writing) */}
                            <div className="w-full text-[8px] sm:text-[9px] leading-tight text-center font-semibold shrink-0 wrap-tile-text">
                              {cell.rotated ? (
                                <span className="text-[#FECDD3] font-bold">Upside down</span>
                              ) : isLockedFace ? (
                                <span className="text-[#6EE7B7]">Locked</span>
                              ) : puzzle.diagonalMode ? (
                                <span className="text-white/95">{cell.theme}</span>
                              ) : (
                                <span className="text-white/90">Flip ↻</span>
                              )}
                            </div>
                          </>
                        ) : (
                          /* Saying Card — complete text, dark ink, zero ellipses */
                          <>
                            <div className="flex items-center justify-between gap-1 min-w-0 shrink-0">
                              <span className="text-[8px] sm:text-[9.5px] font-bold text-[#111827]/85 leading-none flex items-center gap-1 min-w-0 wrap-tile-text">
                                {isOnDiagonal && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-xs bg-[#D97706] shrink-0"
                                    title={`Diagonal slot (${cell.theme})`}
                                  />
                                )}
                                <span>{puzzle.diagonalMode ? cell.theme : 'Quote'}</span>
                              </span>
                              {isInsightMatch && (
                                <CrossSpannersIcon className="w-3 h-3 text-[#D97706] shrink-0" />
                              )}
                            </div>

                            <p
                              className={`my-auto w-full min-w-0 font-serif italic font-medium text-[#111827] wrap-tile-text ${
                                size === 6
                                  ? 'text-[7.5px] sm:text-[9.5px] leading-[1.16]'
                                  : size === 5
                                    ? 'text-[10px] sm:text-[11.5px] leading-[1.22]'
                                    : 'text-[11.5px] sm:text-[13px] leading-[1.28]'
                              }`}
                            >
                              “{cell.saying}”
                            </p>

                            <div className="flex items-center justify-end shrink-0 leading-none">
                              {showsRightLink ? (
                                <span className="inline-flex items-center gap-0.5 text-[8.5px] sm:text-[10px] font-bold text-[#065F46]">
                                  <span>Paired</span>
                                  <ArrowRight className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                                </span>
                              ) : (
                                <ArrowRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#111827]/75" aria-hidden="true" />
                              )}
                            </div>
                          </>
                        )}
                      </div>
                  );
                })}
              </div>

              {/* Row Resonance Indicator */}
              <div
                className={`${size === 6 ? 'w-5 sm:w-8 text-[9px] sm:text-[10px]' : 'w-7 sm:w-9 text-[10px]'} rounded-lg border flex flex-col items-center justify-center font-medium shrink-0 transition-colors ${
                  rowResonant
                    ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#059669]/40 dark:border-[#10B981]/45 text-[#059669] dark:text-[#34D399]'
                    : 'bg-[#FAF9F7] dark:bg-[#22262E] border-[#E5E2DC] dark:border-[#323844] text-[#A8A29E] dark:text-[#9CA3AF]'
                }`}
                title={
                  rowResonant
                    ? `Row ${r + 1}: Paired`
                    : `Row ${r + 1}: Needs Saying → Author pairs`
                }
              >
                {rowResonant ? <Check className="w-3.5 h-3.5" /> : <span>R{r + 1}</span>}
              </div>
            </div>
          );
        })}

        {/* Bottom Column Echo (Chronological Order) Bar */}
        <div className={`flex items-center pt-1 ${size === 6 ? 'gap-1 sm:gap-1.5' : 'gap-1.5 sm:gap-2'}`}>
          <div
            className={`flex-1 grid min-w-0 ${size === 6 ? 'gap-1 sm:gap-1.5' : 'gap-1.5 sm:gap-2'}`}
            style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: size }, (_, c) => {
              const hasFaces = evaluation.faceColIndices.includes(c);
              const chronoOk = evaluation.colEcho[c];
              return (
                <div
                  key={c}
                  className={`py-1.5 px-1 rounded-lg border text-center text-[8.5px] sm:text-[10px] font-medium leading-tight transition-colors ${
                    !hasFaces
                      ? 'bg-[#FAF9F7] dark:bg-[#22262E] border-[#E5E2DC] dark:border-[#323844] text-[#A8A29E] dark:text-[#9CA3AF]'
                      : chronoOk
                        ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/45 border-[#059669]/40 dark:border-[#10B981]/45 text-[#065F46] dark:text-[#34D399]'
                        : 'bg-[#FFFBEB] dark:bg-[#78350F]/35 border-[#F59E0B]/40 dark:border-[#F59E0B]/45 text-[#92400E] dark:text-[#FCD34D]'
                  }`}
                >
                  {!hasFaces ? `C${c + 1}` : chronoOk ? 'Chrono ✓' : 'Order ↓'}
                </div>
              );
            })}
          </div>
          <div className={`${size === 6 ? 'w-5 sm:w-8' : 'w-7 sm:w-9'} text-center text-[9px] text-[#78716C] dark:text-[#9CA3AF] shrink-0`}>Row</div>
        </div>
      </div>

      {/* Full-Text Reader Bar (shows complete quote/author/bridge info cleanly without truncation) */}
      <div className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#FAF9F7] dark:bg-[#1E222B] border border-[#E5E2DC] dark:border-[#2B303B] text-xs text-[#57534E] dark:text-[#D1D5DB] flex items-center justify-between gap-3">
        {inspectedCell ? (
          inspectedCell.kind === 'blank' ? (
            <span className="leading-snug">
              <strong className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Bridge:</strong>{' '}
              Empty slide slot. Move cards through it, then leave 1 Bridge on each row&apos;s left or right edge.
            </span>
          ) : inspectedCell.kind === 'saying' ? (
            <span className="leading-snug">
              <strong className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">Quote:</strong>{' '}
              “{inspectedCell.saying}”
              {puzzle.diagonalMode && inspectedCell.theme ? ` (${inspectedCell.theme})` : ''}
            </span>
          ) : (
            <span className="leading-snug">
              <strong className="font-medium text-[#1C1917] dark:text-[#F5F5F4]">
                {inspectedCell.author}
              </strong>{' '}
              · {inspectedCell.yearLabel}
              {inspectedCell.theme ? ` · ${inspectedCell.theme}` : ''}
              {inspectedCell.rotated ? ' · Upside down' : ''}
            </span>
          )
        ) : (
          <span className="text-[#78716C] dark:text-[#9CA3AF] leading-snug">
            Tap or hover any card to preview full text.
          </span>
        )}
      </div>
    </div>
  );
});
