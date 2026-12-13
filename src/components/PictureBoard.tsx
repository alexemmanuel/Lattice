import React, { useRef, useState } from 'react';
import { GridCoord, PathEvaluation, PicturePuzzleStage } from '../types/game';
import { coordKey, formatStepLabel } from '../engine/pictureEngine';

interface PictureBoardProps {
  stage: PicturePuzzleStage;
  path: GridCoord[];
  evaluation: PathEvaluation;
  onStepTo: (row: number, col: number) => void;
  disabled?: boolean;
}

const EMPTY_TILE_PALETTE = [
  'bg-[#E0F2FE] border-[#7DD3FC] hover:bg-[#BAE6FD] hover:border-[#38BDF8] text-[#0369A1]', // Sky
  'bg-[#E0E7FF] border-[#A5B4FC] hover:bg-[#C7D2FE] hover:border-[#818CF8] text-[#4338CA]', // Periwinkle
  'bg-[#FFEDD5] border-[#FDBA74] hover:bg-[#FED7AA] hover:border-[#FB923C] text-[#C2410C]', // Apricot
  'bg-white border-[#CBD5E1] hover:bg-[#F8FAFC] hover:border-[#94A3B8] text-[#334155]', // White
  'bg-[#F3E8FF] border-[#D8B4FE] hover:bg-[#E9D5FF] hover:border-[#C084FC] text-[#6D28D9]', // Lavender
  'bg-[#FEF9C3] border-[#FDE047] hover:bg-[#FEF08A] hover:border-[#FACC15] text-[#A16207]', // Butter
  'bg-[#FFE4E6] border-[#FDA4AF] hover:bg-[#FECDD3] hover:border-[#FB7185] text-[#BE123C]', // Rose
];

export const PictureBoard: React.FC<PictureBoardProps> = ({
  stage,
  path,
  evaluation,
  onStepTo,
  disabled = false,
}) => {
  const { size, mode, checkpoints, artColors, totalSteps } = stage;
  const [isDragging, setIsDragging] = useState(false);
  const lastDragKeyRef = useRef<string | null>(null);

  React.useEffect(() => {
    if (!isDragging) return;
    const stopDrag = () => {
      setIsDragging(false);
      lastDragKeyRef.current = null;
    };
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    return () => {
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
    };
  }, [isDragging]);

  const stepIndexByKey = React.useMemo(() => {
    const map = new Map<string, number>();
    path.forEach((coord, idx) => {
      map.set(coordKey(coord.row, coord.col), idx + 1);
    });
    return map;
  }, [path]);

  const checkpointByKey = React.useMemo(() => {
    const map = new Map<string, { step: number; label: string }>();
    checkpoints.forEach((cp) => {
      map.set(coordKey(cp.row, cp.col), { step: cp.step, label: cp.label });
    });
    return map;
  }, [checkpoints]);

  const headKey =
    path.length > 0 ? coordKey(path[path.length - 1].row, path[path.length - 1].col) : null;

  const polylinePoints = React.useMemo(() => {
    return path
      .map((coord) => `${coord.col * 100 + 50},${coord.row * 100 + 50}`)
      .join(' ');
  }, [path]);

  const handlePointerDownCell = (row: number, col: number) => {
    if (disabled) return;
    setIsDragging(true);
    const key = coordKey(row, col);
    lastDragKeyRef.current = key;
    onStepTo(row, col);
  };

  const handlePointerMoveGrid = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || disabled) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el) return;
    const cellEl = el.closest<HTMLElement>('[data-cell-row]');
    if (!cellEl) return;
    const row = Number(cellEl.dataset.cellRow);
    const col = Number(cellEl.dataset.cellCol);
    if (Number.isNaN(row) || Number.isNaN(col)) return;
    const key = coordKey(row, col);
    if (key !== lastDragKeyRef.current) {
      lastDragKeyRef.current = key;
      onStepTo(row, col);
    }
  };

  const endDrag = () => {
    setIsDragging(false);
    lastDragKeyRef.current = null;
  };

  return (
    <div
      className="w-full max-w-[490px] mx-auto select-none"
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={endDrag}
    >
      {/* Clean Full-Board Square Grid — Every Single Box Must Be Filled */}
      <div
        onPointerMove={handlePointerMoveGrid}
        style={{ touchAction: 'none' }}
        className="relative aspect-square bg-[#F4F1FA] dark:bg-[#1B1F27] border border-[#DDD6FE] dark:border-[#2E3545] rounded-2xl p-2 sm:p-2.5 shadow-xs overflow-hidden"
      >
        {/* SVG Path Ribbon connecting filled boxes while solving */}
        {!evaluation.isSolved && path.length > 1 && (
          <svg
            viewBox={`0 0 ${size * 100} ${size * 100}`}
            className="absolute inset-2 sm:inset-2.5 w-[calc(100%-1rem)] sm:w-[calc(100%-1.25rem)] h-[calc(100%-1rem)] sm:h-[calc(100%-1.25rem)] pointer-events-none z-10"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#2563EB"
              strokeOpacity={0.22}
              strokeWidth={30}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#2563EB"
              strokeOpacity={0.88}
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Interactive N x N Boxes */}
        <div
          className="relative z-20 grid w-full h-full gap-1.5 sm:gap-2"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: size * size }, (_, idx) => {
            const row = Math.floor(idx / size);
            const col = idx % size;
            const key = coordKey(row, col);
            const stepNum = stepIndexByKey.get(key);
            const cp = checkpointByKey.get(key);
            const isHead = key === headKey;
            const isValidNext = evaluation.validNextKeys.has(key);
            const isMismatch = evaluation.mismatchedCellKey === key;
            const isLockedCheckpoint =
              cp !== undefined && evaluation.matchedCheckpoints.has(cp.step);
            const tileColor = artColors[key] ?? '#E0F2FE';
            const pastelEmptyStyle =
              EMPTY_TILE_PALETTE[(row * 2 + col) % EMPTY_TILE_PALETTE.length];

            // 100% Full-Canvas Picture Bloom once every single box is completed!
            if (evaluation.isSolved) {
              return (
                <div
                  key={key}
                  style={{
                    backgroundColor: tileColor,
                    animationDelay: `${(stepNum ?? 1) * 14}ms`,
                  }}
                  className="rounded-xl shadow-xs animate-tile-bloom ring-1 ring-black/6 transition-all duration-300"
                />
              );
            }

            // Active Play Box Styling
            let cellClasses = pastelEmptyStyle;

            if (isMismatch) {
              cellClasses = 'bg-[#FFF1F2] border-[#E11D48] text-[#BE123C]';
            } else if (isHead) {
              cellClasses = 'bg-[#2563EB] border-[#1D4ED8] text-white shadow-sm';
            } else if (stepNum !== undefined) {
              cellClasses = isLockedCheckpoint
                ? 'bg-[#059669] border-[#047857] text-white'
                : 'bg-[#DBEAFE] border-[#60A5FA] text-[#1E3A8A]';
            } else if (cp !== undefined) {
              cellClasses =
                cp.step === totalSteps
                  ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                  : `${pastelEmptyStyle} ring-1 ring-[#2563EB]/35`;
            } else if (isValidNext) {
              cellClasses = `${pastelEmptyStyle} ring-2 ring-[#2563EB]/55`;
            }

            const fontSizeClass =
              size <= 4
                ? 'text-xl sm:text-2xl'
                : size === 5
                  ? 'text-lg sm:text-xl'
                  : 'text-base sm:text-lg';

            return (
              <button
                key={key}
                type="button"
                data-cell-row={row}
                data-cell-col={col}
                disabled={disabled}
                onPointerDown={() => handlePointerDownCell(row, col)}
                aria-label={`Row ${row + 1} Column ${col + 1}${
                  cp !== undefined
                    ? `, Target ${cp.label}`
                    : stepNum !== undefined
                      ? `, Filled ${formatStepLabel(stepNum, mode)}`
                      : ', Empty box'
                }`}
                className={`relative overflow-hidden rounded-xl border-[1.5px] flex items-center justify-center transition-all duration-120 focus-visible:outline-2 focus-visible:outline-[#2563EB] ${
                  disabled ? 'cursor-default' : 'cursor-pointer'
                } ${cellClasses}`}
              >
                {stepNum !== undefined ? (
                  <span className={`font-mono font-bold tabular-nums leading-none ${fontSizeClass}`}>
                    {formatStepLabel(stepNum, mode)}
                  </span>
                ) : cp !== undefined ? (
                  <span
                    className={`rounded-full flex items-center justify-center font-mono font-bold tabular-nums leading-none shadow-2xs ${
                      size >= 6
                        ? 'w-7 h-7 sm:w-8 sm:h-8 text-xs sm:text-sm'
                        : size === 5
                          ? 'w-8 h-8 sm:w-9 sm:h-9 text-sm sm:text-base'
                          : 'w-9 h-9 sm:w-10 sm:h-10 text-base sm:text-lg'
                    } ${
                      cp.step === totalSteps
                        ? 'bg-[#FDE68A] text-[#92400E] ring-1 ring-[#D97706]/60'
                        : 'bg-white/95 text-[#1D4ED8] ring-1 ring-[#2563EB]/45'
                    }`}
                  >
                    {cp.label}
                  </span>
                ) : isValidNext ? (
                  <span
                    className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#2563EB]/45 pointer-events-none"
                    aria-hidden="true"
                  />
                ) : null}

                {isMismatch && cp !== undefined && (
                  <span className="absolute bottom-0.5 inset-x-0.5 text-center rounded bg-[#E11D48] text-white font-mono text-[8px] sm:text-[9px] font-bold leading-tight truncate px-0.5">
                    Need {cp.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
