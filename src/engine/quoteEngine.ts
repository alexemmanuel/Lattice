import {
  QuoteMatrixCell,
  QuoteMatrixEvaluation,
  QuotePairDefinition,
  QuotePuzzle,
  QuoteStageRecord,
  QuoteTheme,
  QUOTE_THEMES,
} from '../types/quote';
import { QUOTE_LIBRARY } from './quoteLibrary';

function hashSeed(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string): () => number {
  let a = hashSeed(seedStr) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makePairCells(pair: QuotePairDefinition, prePlaced = false): {
  saying: QuoteMatrixCell;
  face: QuoteMatrixCell;
} {
  return {
    saying: {
      cellId: `${pair.id}-saying`,
      kind: 'saying',
      pairId: pair.id,
      saying: pair.saying,
      author: pair.author,
      year: pair.year,
      yearLabel: pair.yearLabel,
      theme: pair.theme,
      accentColor: pair.accentColor,
      rotated: false,
      prePlaced,
    },
    face: {
      cellId: `${pair.id}-face`,
      kind: 'face',
      pairId: pair.id,
      saying: pair.saying,
      author: pair.author,
      year: pair.year,
      yearLabel: pair.yearLabel,
      theme: pair.theme,
      portrait: pair.portrait,
      accentColor: pair.accentColor,
      rotated: false,
      prePlaced,
    },
  };
}

function makeBlankCell(idx: number): QuoteMatrixCell {
  return {
    cellId: `blank-${idx}`,
    kind: 'blank',
    pairId: null,
    rotated: false,
  };
}

/**
 * Selects pairs and constructs a 100% mathematically valid solved grid satisfying:
 * - Row Resonance (continuous left-to-right [Saying -> Face] chains; blank edges on 5x5)
 * - Column Echo (strict chronological ascending order top-to-bottom in every Face column)
 * - Diagonal Signature (when diagonalMode is true, every diagonal card belongs to targetTheme)
 */
function constructSolvedLayout(
  size: 4 | 5 | 6,
  diagonalMode: boolean,
  targetTheme: QuoteTheme,
  rng: () => number
): {
  pairs: QuotePairDefinition[];
  solvedGrid: QuoteMatrixCell[];
  pairPositions: Array<{ sayingIdx: number; faceIdx: number }>;
} {
  const themePool = shuffleWithRng(
    QUOTE_LIBRARY.filter((p) => p.theme === targetTheme),
    rng
  );
  const otherPool = shuffleWithRng(
    QUOTE_LIBRARY.filter((p) => p.theme !== targetTheme),
    rng
  );

  // Pair slots: row, sayingCol, faceCol, onDiagonal
  interface SlotSpec {
    row: number;
    sayingCol: number;
    faceCol: number;
    onDiagonal: boolean;
  }

  const slotSpecs: SlotSpec[] = [];
  if (size === 4) {
    for (let r = 0; r < 4; r++) {
      slotSpecs.push({ row: r, sayingCol: 0, faceCol: 1, onDiagonal: r === 0 || r === 1 });
      slotSpecs.push({ row: r, sayingCol: 2, faceCol: 3, onDiagonal: r === 2 || r === 3 });
    }
  } else if (size === 5) {
    // Rows 0..1: [S, F, S, F, _]; Rows 2..4: [_, S, F, S, F]
    // Diagonal (0,0)=S0, (1,1)=F2, (2,2)=F4, (3,3)=S7, (4,4)=F9
    slotSpecs.push({ row: 0, sayingCol: 0, faceCol: 1, onDiagonal: true });
    slotSpecs.push({ row: 0, sayingCol: 2, faceCol: 3, onDiagonal: false });
    slotSpecs.push({ row: 1, sayingCol: 0, faceCol: 1, onDiagonal: true });
    slotSpecs.push({ row: 1, sayingCol: 2, faceCol: 3, onDiagonal: false });
    slotSpecs.push({ row: 2, sayingCol: 1, faceCol: 2, onDiagonal: true });
    slotSpecs.push({ row: 2, sayingCol: 3, faceCol: 4, onDiagonal: false });
    slotSpecs.push({ row: 3, sayingCol: 1, faceCol: 2, onDiagonal: false });
    slotSpecs.push({ row: 3, sayingCol: 3, faceCol: 4, onDiagonal: true });
    slotSpecs.push({ row: 4, sayingCol: 1, faceCol: 2, onDiagonal: false });
    slotSpecs.push({ row: 4, sayingCol: 3, faceCol: 4, onDiagonal: true });
  } else {
    for (let r = 0; r < 6; r++) {
      slotSpecs.push({ row: r, sayingCol: 0, faceCol: 1, onDiagonal: r === 0 || r === 1 });
      slotSpecs.push({ row: r, sayingCol: 2, faceCol: 3, onDiagonal: r === 2 || r === 3 });
      slotSpecs.push({ row: r, sayingCol: 4, faceCol: 5, onDiagonal: r === 4 || r === 5 });
    }
  }

  const assignedPairs = new Array<QuotePairDefinition>(slotSpecs.length);
  const usedIds = new Set<string>();

  // Group slots by faceCol
  const cols = Array.from(new Set(slotSpecs.map((s) => s.faceCol))).sort((a, b) => a - b);

  if (!diagonalMode) {
    const allShuffled = shuffleWithRng([...QUOTE_LIBRARY], rng);
    let cursor = 0;
    for (const col of cols) {
      const colSlotIndices = slotSpecs
        .map((s, idx) => ({ s, idx }))
        .filter((x) => x.s.faceCol === col)
        .sort((a, b) => a.s.row - b.s.row);
      const picked = allShuffled
        .slice(cursor, cursor + colSlotIndices.length)
        .sort((a, b) => a.year - b.year);
      cursor += colSlotIndices.length;
      colSlotIndices.forEach((slotObj, i) => {
        assignedPairs[slotObj.idx] = picked[i];
        usedIds.add(picked[i].id);
      });
    }
  } else {
    // Pick exact diagonal pairs from targetTheme sorted chronologically
    const diagSlots = slotSpecs
      .map((s, idx) => ({ s, idx }))
      .filter((x) => x.s.onDiagonal);

    const sortedTheme = [...themePool].sort((a, b) => a.year - b.year);
    // Select well-spaced pairs across time in targetTheme so non-theme pairs fit above/below
    let diagPicked: QuotePairDefinition[];
    if (diagSlots.length === 4) {
      diagPicked = [sortedTheme[0], sortedTheme[1], sortedTheme[6], sortedTheme[7]];
    } else if (diagSlots.length === 5) {
      diagPicked = [
        sortedTheme[0],
        sortedTheme[1],
        sortedTheme[3],
        sortedTheme[6],
        sortedTheme[7],
      ];
    } else {
      // 6 diagonal pairs: earliest 2, optimal middle 2, latest 2
      let bestPair: [number, number] = [2, 3];
      let bestScore = -1;
      for (let i = 2; i <= 4; i++) {
        for (let j = i + 1; j <= 5; j++) {
          const beforeAvail = otherPool.filter((p) => p.year <= sortedTheme[i].year).length;
          const afterAvail = otherPool.filter((p) => p.year >= sortedTheme[j].year).length;
          const minSlack = Math.min(beforeAvail, afterAvail);
          if (beforeAvail >= 2 && afterAvail >= 2 && minSlack > bestScore) {
            bestScore = minSlack;
            bestPair = [i, j];
          }
        }
      }
      diagPicked = [
        sortedTheme[0],
        sortedTheme[1],
        sortedTheme[bestPair[0]],
        sortedTheme[bestPair[1]],
        sortedTheme[6],
        sortedTheme[7],
      ];
    }
    diagPicked.forEach((p) => usedIds.add(p.id));

    // Pre-allocate each column's diagonal pairs in column order (cols are ascending: 1,3 or 1,2,3,4 or 1,3,5)
    const colDiagMap = new Map<number, QuotePairDefinition[]>();
    let diagCursor = 0;
    for (const col of cols) {
      const colSlots = slotSpecs
        .map((s, idx) => ({ s, idx }))
        .filter((x) => x.s.faceCol === col)
        .sort((a, b) => a.s.row - b.s.row);
      const diagCount = colSlots.filter((x) => x.s.onDiagonal).length;
      if (diagCount > 0) {
        colDiagMap.set(
          col,
          diagPicked.slice(diagCursor, diagCursor + diagCount).sort((a, b) => a.year - b.year)
        );
        diagCursor += diagCount;
      }
    }

    // Order columns so middle/two-sided constrained columns (like col 3 on 6x6) pick first
    const colProcessOrder = [...cols].sort((a, b) => {
      const aSlots = slotSpecs.filter((s) => s.faceCol === a);
      const bSlots = slotSpecs.filter((s) => s.faceCol === b);
      const aHasBoth =
        aSlots.some((s) => s.onDiagonal) &&
        !aSlots[0].onDiagonal &&
        !aSlots[aSlots.length - 1].onDiagonal;
      const bHasBoth =
        bSlots.some((s) => s.onDiagonal) &&
        !bSlots[0].onDiagonal &&
        !bSlots[bSlots.length - 1].onDiagonal;
      if (aHasBoth !== bHasBoth) return aHasBoth ? -1 : 1;
      return b - a;
    });

    for (const col of colProcessOrder) {
      const colSlots = slotSpecs
        .map((s, idx) => ({ s, idx }))
        .filter((x) => x.s.faceCol === col)
        .sort((a, b) => a.s.row - b.s.row);

      const diagIndicesInCol = colSlots
        .map((x, pos) => (x.s.onDiagonal ? pos : -1))
        .filter((pos) => pos >= 0);

      if (diagIndicesInCol.length === 0) {
        const avail = [...otherPool, ...themePool].filter((p) => !usedIds.has(p.id));
        const picked = avail.slice(0, colSlots.length).sort((a, b) => a.year - b.year);
        picked.forEach((p, pos) => {
          assignedPairs[colSlots[pos].idx] = p;
          usedIds.add(p.id);
        });
      } else {
        const colDiagPairs = colDiagMap.get(col) ?? [];
        const firstDiagPos = diagIndicesInCol[0];
        const lastDiagPos = diagIndicesInCol[diagIndicesInCol.length - 1];
        const beforeCount = firstDiagPos;
        const afterCount = colSlots.length - 1 - lastDiagPos;

        const avail = [...otherPool, ...themePool].filter((p) => !usedIds.has(p.id));
        const beforeCands = avail
          .filter((p) => p.year <= colDiagPairs[0].year)
          .sort((a, b) => a.year - b.year);
        const beforePicked = beforeCands.slice(0, beforeCount);
        beforePicked.forEach((p) => usedIds.add(p.id));

        const afterCands = avail
          .filter((p) => !usedIds.has(p.id) && p.year >= colDiagPairs[colDiagPairs.length - 1].year)
          .sort((a, b) => a.year - b.year);
        const afterPicked = afterCands.slice(0, afterCount);
        afterPicked.forEach((p) => usedIds.add(p.id));

        const combined = [...beforePicked, ...colDiagPairs, ...afterPicked];
        while (combined.length < colSlots.length) {
          const extra = QUOTE_LIBRARY.find((p) => !usedIds.has(p.id));
          if (!extra) break;
          usedIds.add(extra.id);
          combined.push(extra);
        }
        combined.forEach((p, pos) => {
          assignedPairs[colSlots[pos].idx] = p;
        });
      }
    }
  }

  const totalCells = size * size;
  const grid: Array<QuoteMatrixCell | null> = new Array(totalCells).fill(null);
  const pairPositions: Array<{ sayingIdx: number; faceIdx: number }> = [];

  slotSpecs.forEach((spec, idx) => {
    const pair = assignedPairs[idx];
    const { saying, face } = makePairCells(pair, false);
    const sIdx = spec.row * size + spec.sayingCol;
    const fIdx = spec.row * size + spec.faceCol;
    grid[sIdx] = saying;
    grid[fIdx] = face;
    pairPositions.push({ sayingIdx: sIdx, faceIdx: fIdx });
  });

  // Fill any remaining cells (5x5 edge blanks)
  let blankCount = 0;
  for (let i = 0; i < totalCells; i++) {
    if (!grid[i]) {
      grid[i] = makeBlankCell(blankCount++);
    }
  }

  return {
    pairs: assignedPairs,
    solvedGrid: grid as QuoteMatrixCell[],
    pairPositions,
  };
}

/**
 * Generates a playable, guaranteed-solvable Quote Lattice puzzle.
 */
export function generateQuotePuzzle(options: {
  id: string;
  size: 4 | 5 | 6;
  diagonalMode: boolean;
  seedKey: string;
  tierLabel?: string;
  stageNumber?: 1 | 2;
  prePlacedPairs?: number;
}): QuotePuzzle {
  const rng = createRng(`quote-lattice:${options.seedKey}:${options.size}:${options.diagonalMode}`);
  const targetTheme = QUOTE_THEMES[Math.floor(rng() * QUOTE_THEMES.length)];

  const { pairs, solvedGrid, pairPositions } = constructSolvedLayout(
    options.size,
    options.diagonalMode,
    targetTheme,
    rng
  );

  // Clone grid to create scrambled starting matrix
  const working = solvedGrid.map((c) => ({ ...c }));

  // Lock/keep a controlled number of pre-placed pairs upright in position as starter anchors
  const prePlacedTarget =
    options.prePlacedPairs ??
    (options.size === 4 ? (options.diagonalMode ? 1 : 2) : options.size === 5 ? 1 : 1);

  const lockedCellIndices = new Set<number>();
  const shuffledPairOrder = shuffleWithRng(
    pairPositions.map((_, idx) => idx),
    rng
  );

  for (let i = 0; i < Math.min(prePlacedTarget, shuffledPairOrder.length); i++) {
    const pos = pairPositions[shuffledPairOrder[i]];
    lockedCellIndices.add(pos.sayingIdx);
    lockedCellIndices.add(pos.faceIdx);
    working[pos.sayingIdx] = { ...working[pos.sayingIdx], prePlaced: true };
    working[pos.faceIdx] = { ...working[pos.faceIdx], prePlaced: true, rotated: false };
  }

  // Gather movable indices
  const movableIndices: number[] = [];
  for (let i = 0; i < working.length; i++) {
    if (!lockedCellIndices.has(i)) {
      movableIndices.push(i);
    }
  }

  // Scramble movable cards by applying real random derangement / swaps so it's never trivially solved
  const movableCells = shuffleWithRng(
    movableIndices.map((idx) => ({ ...working[idx] })),
    rng
  );

  // Flip roughly 45%-65% of movable Author/Face cards 180 degrees upside down
  movableCells.forEach((cell) => {
    if (cell.kind === 'face') {
      cell.rotated = rng() < 0.55;
    }
  });

  movableIndices.forEach((gridIdx, k) => {
    working[gridIdx] = movableCells[k];
  });

  // Safety guard: guarantee starting board is NOT already solved
  const initialEval = evaluateQuoteGrid(
    working,
    options.size,
    options.diagonalMode,
    options.diagonalMode ? targetTheme : null,
    pairs.length
  );
  if (initialEval.isSolved && movableIndices.length >= 2) {
    const a = movableIndices[0];
    const b = movableIndices[1];
    [working[a], working[b]] = [working[b], working[a]];
    if (working[a].kind === 'face') working[a].rotated = true;
    if (working[b].kind === 'face') working[b].rotated = true;
  }

  const maxInsights = options.size === 4 ? 2 : 3;
  const parMoves = options.size === 4 ? 14 : options.size === 5 ? 20 : 28;

  return {
    id: options.id,
    stageNumber: options.stageNumber,
    tierLabel:
      options.tierLabel ??
      (options.size === 4 ? 'Casual 4×4' : options.size === 5 ? 'Classic 5×5' : 'Master 6×6'),
    size: options.size,
    diagonalMode: options.diagonalMode,
    targetDiagonalTheme: options.diagonalMode ? targetTheme : null,
    pairs,
    solvedGrid,
    initialGrid: working,
    maxInsights,
    parMoves,
  };
}

export function generateDailyQuoteChallenge(dateKey: string): [QuotePuzzle, QuotePuzzle] {
  const stage1 = generateQuotePuzzle({
    id: `quote-daily-${dateKey}-1`,
    stageNumber: 1,
    tierLabel: 'Stage 1 · 4×4 Classic',
    size: 4,
    diagonalMode: false,
    seedKey: `daily-quote-${dateKey}-s1`,
    prePlacedPairs: 2,
  });

  const stage2 = generateQuotePuzzle({
    id: `quote-daily-${dateKey}-2`,
    stageNumber: 2,
    tierLabel: 'Stage 2 · 5×5 Diagonal Signature',
    size: 5,
    diagonalMode: true,
    seedKey: `daily-quote-${dateKey}-s2`,
    prePlacedPairs: 1,
  });

  return [stage1, stage2];
}

/**
 * Evaluates all 4 Quote Lattice matrix rules in real time:
 * 1. Row Resonance: Continuous left-to-right [Saying -> Upright Face] chains per row (no isolated matches or middle blanks).
 * 2. Column Echo: Every Author/Face column reads chronologically top-to-bottom.
 * 3. Diagonal Signature: Main diagonal shares one consistent theme (when diagonalMode is active).
 * 4. Face Flip: True Saying directly left of upright Face locks that Face so it cannot rotate.
 */
export function evaluateQuoteGrid(
  grid: QuoteMatrixCell[],
  size: 4 | 5 | 6,
  diagonalMode: boolean,
  targetDiagonalTheme: QuoteTheme | null,
  totalPairs: number
): QuoteMatrixEvaluation {
  const lockedFaceCellIds = new Set<string>();
  const matchedSayingCellIds = new Set<string>();
  const rowResonance: boolean[] = [];

  for (let r = 0; r < size; r++) {
    const rowSlice = grid.slice(r * size, r * size + size);

    // Check individual [Saying -> Upright Face] pairs in this row
    for (let c = 0; c < size - 1; c++) {
      const left = rowSlice[c];
      const right = rowSlice[c + 1];
      if (
        left &&
        right &&
        left.kind === 'saying' &&
        right.kind === 'face' &&
        left.pairId &&
        left.pairId === right.pairId &&
        !right.rotated
      ) {
        matchedSayingCellIds.add(left.cellId);
        lockedFaceCellIds.add(right.cellId);
      }
    }

    // Check Row Resonance: non-blank cells must form one contiguous chain of matched pairs
    let firstActive = -1;
    let lastActive = -1;
    let activeCount = 0;
    for (let c = 0; c < size; c++) {
      const cell = rowSlice[c];
      if (cell && cell.kind !== 'blank') {
        if (firstActive === -1) firstActive = c;
        lastActive = c;
        activeCount++;
      }
    }

    const expectedActiveInRow = size === 5 ? 4 : size;
    const isContiguous =
      rowSlice.length === size &&
      activeCount === expectedActiveInRow &&
      firstActive !== -1 &&
      lastActive - firstActive + 1 === activeCount;

    let allPairsValid = isContiguous && activeCount % 2 === 0;
    if (allPairsValid) {
      for (let c = firstActive; c <= lastActive; c += 2) {
        const s = rowSlice[c];
        const f = rowSlice[c + 1];
        if (
          !s ||
          !f ||
          s.kind !== 'saying' ||
          f.kind !== 'face' ||
          !s.pairId ||
          s.pairId !== f.pairId ||
          f.rotated
        ) {
          allPairsValid = false;
          break;
        }
      }
    }

    rowResonance.push(allPairsValid);
  }

  // Column Echo: gather Author/Face cards top-to-bottom per column
  const colEcho: boolean[] = [];
  const faceColIndices: number[] = [];

  for (let c = 0; c < size; c++) {
    const facesInCol: QuoteMatrixCell[] = [];
    for (let r = 0; r < size; r++) {
      const cell = grid[r * size + c];
      if (cell && cell.kind === 'face') {
        facesInCol.push(cell);
      }
    }

    if (facesInCol.length > 0) {
      faceColIndices.push(c);
    }

    let chronoOk = facesInCol.length > 0;
    for (let k = 0; k < facesInCol.length; k++) {
      if (facesInCol[k].rotated) {
        chronoOk = false;
        break;
      }
      if (k > 0 && (facesInCol[k - 1].year ?? 0) > (facesInCol[k].year ?? 0)) {
        chronoOk = false;
        break;
      }
    }
    colEcho.push(chronoOk);
  }

  // Diagonal Signature check
  let diagonalValid = true;
  let diagonalThemeFound: QuoteTheme | 'Mixed' | null = null;

  const diagThemes = new Set<QuoteTheme>();
  let diagHasBlank = false;
  for (let i = 0; i < size; i++) {
    const cell = grid[i * size + i];
    if (!cell || cell.kind === 'blank' || !cell.theme) {
      diagHasBlank = true;
    } else {
      diagThemes.add(cell.theme);
    }
  }

  if (diagHasBlank || diagThemes.size === 0) {
    diagonalThemeFound = null;
  } else if (diagThemes.size === 1) {
    diagonalThemeFound = Array.from(diagThemes)[0];
  } else {
    diagonalThemeFound = 'Mixed';
  }

  if (diagonalMode) {
    diagonalValid =
      !diagHasBlank &&
      diagonalThemeFound !== null &&
      diagonalThemeFound !== 'Mixed' &&
      (targetDiagonalTheme ? diagonalThemeFound === targetDiagonalTheme : true);
  }

  const matchedPairsCount = lockedFaceCellIds.size;
  const allRowsResonant = rowResonance.every(Boolean);
  const allFaceColsEcho = faceColIndices.length > 0 && faceColIndices.every((c) => colEcho[c]);

  const isSolved =
    matchedPairsCount === totalPairs &&
    allRowsResonant &&
    allFaceColsEcho &&
    diagonalValid;

  return {
    isSolved,
    matchedPairsCount,
    totalPairs,
    lockedFaceCellIds,
    matchedSayingCellIds,
    rowResonance,
    colEcho,
    faceColIndices,
    diagonalValid,
    diagonalThemeFound,
  };
}

export function areGridIndicesAdjacent(aIdx: number, bIdx: number, size: number): boolean {
  const ar = Math.floor(aIdx / size);
  const ac = aIdx % size;
  const br = Math.floor(bIdx / size);
  const bc = bIdx % size;
  return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
}

export function computeQuoteDailyScore(stages: QuoteStageRecord[]): {
  score: number;
  precisionPct: number;
  archetype: string;
  totalTimeMs: number;
  totalMoves: number;
  parMoves: number;
  hintsUsed: number;
} {
  const totalTimeMs = Math.max(
    3000,
    stages.reduce((sum, s) => sum + Math.max(1000, s.timeMs), 0)
  );
  const parMoves = Math.max(
    3,
    stages.reduce((sum, s) => sum + s.parMoves, 0)
  );
  const totalMoves = Math.max(
    parMoves,
    stages.reduce((sum, s) => sum + s.moves, 0)
  );
  const hintsUsed = stages.reduce((sum, s) => sum + s.insightsUsed, 0);

  const precisionRatio = Math.min(1, parMoves / Math.max(parMoves, totalMoves));
  const precisionPct = Math.round(precisionRatio * 100);

  const totalSec = totalTimeMs / 1000;
  const speedPts =
    totalSec <= 90
      ? 300
      : Math.max(0, Math.round(300 * Math.exp(-(totalSec - 90) / 220)));

  const precisionPts = Math.round(200 * precisionRatio);
  const rawScore = 500 + speedPts + precisionPts - hintsUsed * 45;
  const score = Math.max(100, Math.min(1000, rawScore));

  let archetype = 'Chronicle Weaver';
  if (score >= 910 && hintsUsed === 0) {
    archetype = 'Grand Historian';
  } else if (precisionPct >= 90 && hintsUsed === 0) {
    archetype = 'Matrix Scholar';
  } else if (totalSec <= 120) {
    archetype = 'Swift Curator';
  } else if (score >= 780) {
    archetype = 'Quote Strategist';
  }

  return {
    score,
    precisionPct,
    archetype,
    totalTimeMs,
    totalMoves,
    parMoves,
    hintsUsed,
  };
}
