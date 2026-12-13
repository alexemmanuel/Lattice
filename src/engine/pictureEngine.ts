import {
  Checkpoint,
  GridCoord,
  PathEvaluation,
  PicturePuzzleStage,
  PictureTemplate,
  SequenceMode,
  StageCompletionRecord,
} from '../types/game';
import { MOSAIC_COLORS, PICTURE_LIBRARY } from './pictureLibrary';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function coordKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function isAdjacent(a: GridCoord, b: GridCoord): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function formatStepLabel(step: number, mode: SequenceMode): string {
  if (mode === 'alphabets' && step >= 1 && step <= 26) {
    return ALPHABET[step - 1];
  }
  return String(step);
}

// --- Deterministic Date & Seeded PRNG ---

export function getTodayUtcDateKey(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayUtcDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return getTodayUtcDateKey(dt);
}

export function getChallengeNumber(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const epoch = Date.UTC(2026, 0, 1);
  const current = Date.UTC(y, m - 1, d);
  const diffDays = Math.floor((current - epoch) / 86_400_000);
  return Math.max(1, diffDays + 1);
}

export function formatReadableDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function getMsUntilNextUtcDay(now: Date = new Date()): number {
  const next = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0
  );
  return Math.max(0, next - now.getTime());
}

export function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  if (mins > 0) {
    return `${mins}:${String(secs).padStart(2, '0')}`;
  }
  return `${secs}.${tenths}s`;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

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

// --- Full-Grid Winding Hamiltonian Path Generator (Covers 100% of size x size boxes) ---

const DIRS: Array<[number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

function buildSnakeFallback(size: number): GridCoord[] {
  const path: GridCoord[] = [];
  for (let r = 0; r < size; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < size; c++) path.push({ row: r, col: c });
    } else {
      for (let c = size - 1; c >= 0; c--) path.push({ row: r, col: c });
    }
  }
  return path;
}

/**
 * Generates an organic, winding Hamiltonian path through ALL size*size boxes
 * using randomized Warnsdorff + connectivity pruning, with extra turns so
 * puzzles feel genuinely clever instead of simple straight rows.
 */
export function generateFullGridPath(size: number, seedStr: string): GridCoord[] {
  const n = size * size;
  const cells: GridCoord[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      cells.push({ row: r, col: c });
    }
  }

  const adj: number[][] = cells.map((c) => {
    const list: number[] = [];
    for (const [dr, dc] of DIRS) {
      const nr = c.row + dr;
      const nc = c.col + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        list.push(nr * size + nc);
      }
    }
    return list;
  });

  const rng = createRng(seedStr);
  const randOrder = cells.map((_, i) => ({ i, r: rng() }));

  // For odd-sized grids (e.g. 5x5), a Hamiltonian path MUST start on an even cell (row+col)%2 === 0
  const validStarts = randOrder
    .filter((x) => size % 2 === 0 || (cells[x.i].row + cells[x.i].col) % 2 === 0)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.i);

  const visited = new Uint8Array(n);
  const deg = new Int8Array(n);
  const pathIdx = new Int32Array(n);

  function isRemainingConnected(remainingCount: number, currentNode: number): boolean {
    if (remainingCount <= 1) return true;
    const adjToCurr = new Set<number>(adj[currentNode]);
    let seedNode = -1;
    let nonAdjLeaves = 0;

    for (let i = 0; i < n; i++) {
      if (!visited[i]) {
        if (seedNode === -1) seedNode = i;
        if (deg[i] === 0) return false;
        if (deg[i] === 1 && !adjToCurr.has(i)) {
          nonAdjLeaves++;
          if (nonAdjLeaves > 1) return false;
        }
      }
    }

    const seen = new Uint8Array(n);
    const stack: number[] = [seedNode];
    seen[seedNode] = 1;
    let reached = 0;
    while (stack.length > 0) {
      const u = stack.pop()!;
      reached++;
      for (const v of adj[u]) {
        if (!visited[v] && !seen[v]) {
          seen[v] = 1;
          stack.push(v);
        }
      }
    }
    return reached === remainingCount;
  }

  for (const start of validStarts.slice(0, 8)) {
    visited.fill(0);
    for (let i = 0; i < n; i++) deg[i] = adj[i].length;

    let stepsBudget = 25000;
    visited[start] = 1;
    pathIdx[0] = start;
    for (const nb of adj[start]) deg[nb]--;

    const dfs = (depth: number, curr: number): boolean => {
      if (depth === n) return true;
      if (--stepsBudget <= 0) return false;

      const remaining = n - depth;
      if (remaining > 1 && !isRemainingConnected(remaining, curr)) {
        return false;
      }

      const prevNode = depth >= 2 ? pathIdx[depth - 2] : -1;
      const prevRow = prevNode >= 0 ? cells[prevNode].row : -1;
      const prevCol = prevNode >= 0 ? cells[prevNode].col : -1;
      const currRow = cells[curr].row;
      const currCol = cells[curr].col;

      const candidates: number[] = [];
      for (const nb of adj[curr]) {
        if (!visited[nb]) {
          if (deg[nb] === 0 && remaining > 1) return false;
          candidates.push(nb);
        }
      }

      // Sort by low degree (Warnsdorff) with slight preference for turning to create interesting paths
      if (candidates.length > 1) {
        candidates.sort((a, b) => {
          const degDiff = deg[a] - deg[b];
          if (degDiff !== 0) return degDiff;
          if (prevNode >= 0) {
            const aTurn =
              cells[a].row !== prevRow && cells[a].col !== prevCol ? -0.25 : 0;
            const bTurn =
              cells[b].row !== prevRow && cells[b].col !== prevCol ? -0.25 : 0;
            const aScore = aTurn + rng() * 0.6;
            const bScore = bTurn + rng() * 0.6;
            return aScore - bScore;
          }
          return randOrder[a].r - randOrder[b].r;
        });
      }

      for (const nxt of candidates) {
        visited[nxt] = 1;
        pathIdx[depth] = nxt;
        for (const nb of adj[nxt]) deg[nb]--;

        if (dfs(depth + 1, nxt)) return true;

        for (const nb of adj[nxt]) deg[nb]++;
        visited[nxt] = 0;
      }

      return false;
    };

    if (dfs(1, start)) {
      const result: GridCoord[] = [];
      for (let i = 0; i < n; i++) {
        result.push(cells[pathIdx[i]]);
      }
      return result;
    }
  }

  return buildSnakeFallback(size);
}

// --- Select Smart Anchor Checkpoints ---

function selectCheckpoints(
  path: GridCoord[],
  tier: 1 | 2 | 3,
  mode: SequenceMode
): Checkpoint[] {
  const n = path.length;
  const targetGap = tier === 1 ? 3 : tier === 2 ? 4 : 5;
  const maxGap = tier === 1 ? 4 : tier === 2 ? 5 : 6;

  const chosenIndices = new Set<number>([0, n - 1]);
  let lastPicked = 0;

  for (let i = 1; i < n - 1; i++) {
    const dist = i - lastPicked;
    const distToEnd = n - 1 - i;
    if (distToEnd < 2) continue;

    const prev = path[i - 1];
    const next = path[i + 1];
    const isTurn = prev.row !== next.row && prev.col !== next.col;

    if ((isTurn && dist >= targetGap) || dist >= maxGap) {
      chosenIndices.add(i);
      lastPicked = i;
    }
  }

  return Array.from(chosenIndices)
    .sort((a, b) => a - b)
    .map((idx) => {
      const step = idx + 1;
      return {
        step,
        label: formatStepLabel(step, mode),
        row: path[idx].row,
        col: path[idx].col,
      };
    });
}

export function buildStageFromTemplate(
  template: PictureTemplate,
  stageNumber: 1 | 2 | 3,
  seedKey: string,
  requestedMode?: SequenceMode
): PicturePuzzleStage {
  const size = template.size;
  const totalSteps = size * size;
  // Alphabets mode supports up to 26 boxes (A..Z); >26 boxes automatically uses Numbers (1..36)
  const mode: SequenceMode =
    totalSteps > 26
      ? 'numbers'
      : requestedMode ?? (stageNumber === 1 ? 'alphabets' : 'numbers');

  const artColors: Record<string, string> = {};
  for (let r = 0; r < size; r++) {
    const rowStr = template.art[r] ?? '';
    for (let c = 0; c < size; c++) {
      const ch = rowStr[c] ?? 's';
      artColors[coordKey(r, c)] = MOSAIC_COLORS[ch] ?? '#E0F2FE';
    }
  }

  const solutionPath = generateFullGridPath(size, `${seedKey}:${template.id}:${stageNumber}`);
  const checkpoints = selectCheckpoints(solutionPath, template.tier, mode);

  return {
    stageNumber,
    tierLabel: stageNumber === 1 ? 'Warm-Up' : stageNumber === 2 ? 'Classic' : 'Master',
    id: template.id,
    name: template.name,
    category: template.category,
    clue: template.clue,
    size,
    mode,
    totalSteps,
    startLabel: formatStepLabel(1, mode),
    endLabel: formatStepLabel(totalSteps, mode),
    checkpoints,
    solutionPath,
    artColors,
    parMoves: totalSteps,
  };
}

export function generateDailyGauntlet(
  dateKey: string
): [PicturePuzzleStage, PicturePuzzleStage, PicturePuzzleStage] {
  const tier1 = PICTURE_LIBRARY.filter((p) => p.tier === 1); // 4x4 = 16 boxes
  const tier2 = PICTURE_LIBRARY.filter((p) => p.tier === 2); // 5x5 = 25 boxes
  const tier3 = PICTURE_LIBRARY.filter((p) => p.tier === 3); // 6x6 = 36 boxes

  const dayNum = getChallengeNumber(dateKey);
  const rng = createRng(`lattice-fullboard-daily:${dateKey}`);

  const pick1 = tier1[(dayNum + Math.floor(rng() * 2)) % tier1.length];
  const pick2 = tier2[(dayNum * 3 + Math.floor(rng() * 2)) % tier2.length];
  const pick3 = tier3[(dayNum * 5 + Math.floor(rng() * 2)) % tier3.length];

  // Every daily challenge includes BOTH Alphabets (A->P or A->Y) AND Numbers (1->25, 1->36)!
  const stage1Mode: SequenceMode = 'alphabets'; // 4x4: A -> P
  const stage2Mode: SequenceMode = dayNum % 2 === 1 ? 'alphabets' : 'numbers'; // 5x5: A -> Y or 1 -> 25
  const stage3Mode: SequenceMode = 'numbers'; // 6x6: 1 -> 36

  return [
    buildStageFromTemplate(pick1, 1, dateKey, stage1Mode),
    buildStageFromTemplate(pick2, 2, dateKey, stage2Mode),
    buildStageFromTemplate(pick3, 3, dateKey, stage3Mode),
  ];
}

export function generatePracticeStage(
  tier: 1 | 2 | 3,
  seedIndex: number,
  preferredMode: SequenceMode
): PicturePuzzleStage {
  const pool = PICTURE_LIBRARY.filter((p) => p.tier === tier);
  const template = pool[Math.abs(seedIndex) % pool.length];
  return buildStageFromTemplate(
    template,
    tier,
    `practice:${tier}:${seedIndex}:${preferredMode}`,
    preferredMode
  );
}

// --- Dynamic Full-Board Path Evaluation ---

export function evaluatePath(
  stage: PicturePuzzleStage,
  path: GridCoord[]
): PathEvaluation {
  const visitedKeys = new Set<string>();
  const checkpointByKey = new Map<string, Checkpoint>();
  for (const cp of stage.checkpoints) {
    checkpointByKey.set(coordKey(cp.row, cp.col), cp);
  }

  const matchedCheckpoints = new Set<number>();
  let mismatchedCellKey: string | null = null;

  path.forEach((coord, idx) => {
    const stepNum = idx + 1;
    const key = coordKey(coord.row, coord.col);
    visitedKeys.add(key);

    const cp = checkpointByKey.get(key);
    if (cp) {
      if (cp.step === stepNum) {
        matchedCheckpoints.add(cp.step);
      } else {
        mismatchedCellKey = key;
      }
    }
  });

  const currentStep = path.length;
  const currentLabel = formatStepLabel(Math.max(1, currentStep), stage.mode);
  const remainingBoxes = Math.max(0, stage.totalSteps - currentStep);
  const nextCheckpoint =
    stage.checkpoints.find((cp) => !matchedCheckpoints.has(cp.step)) ?? null;

  const allCheckpointsMatched = matchedCheckpoints.size === stage.checkpoints.length;

  // MUST complete ALL boxes on the board (currentStep === stage.totalSteps === size * size)
  // AND hit every checkpoint in exact order!
  const isSolved =
    currentStep === stage.totalSteps &&
    visitedKeys.size === stage.totalSteps &&
    allCheckpointsMatched &&
    mismatchedCellKey === null;

  const validNextKeys = new Set<string>();
  if (!isSolved && path.length > 0 && path.length < stage.totalSteps) {
    const head = path[path.length - 1];
    const nextStepNum = path.length + 1;
    for (const [dr, dc] of DIRS) {
      const nr = head.row + dr;
      const nc = head.col + dc;
      if (nr < 0 || nr >= stage.size || nc < 0 || nc >= stage.size) continue;
      const k = coordKey(nr, nc);
      if (visitedKeys.has(k)) continue;
      const cp = checkpointByKey.get(k);
      if (cp && cp.step !== nextStepNum) continue;
      validNextKeys.add(k);
    }
  }

  return {
    isSolved,
    currentStep,
    currentLabel,
    remainingBoxes,
    nextCheckpoint,
    matchedCheckpoints,
    mismatchedCellKey,
    validNextKeys,
  };
}

// --- Calibrated Scoring Engine ---

export function computeDailyScore(stages: StageCompletionRecord[]): {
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
  const hintsUsed = stages.reduce((sum, s) => sum + s.hintsUsed, 0);

  const precisionRatio = Math.min(1, parMoves / Math.max(parMoves, totalMoves));
  const precisionPct = Math.round(precisionRatio * 100);

  const totalSec = totalTimeMs / 1000;
  const speedPts =
    totalSec <= 55
      ? 300
      : Math.max(0, Math.round(300 * Math.exp(-(totalSec - 55) / 160)));

  const precisionPts = Math.round(200 * precisionRatio);
  const rawScore = 500 + speedPts + precisionPts - hintsUsed * 45;
  const score = Math.max(100, Math.min(1000, rawScore));

  let archetype = 'Thoughtful Weaver';
  if (score >= 920 && hintsUsed === 0) {
    archetype = 'Master Visionary';
  } else if (precisionPct >= 92 && hintsUsed === 0) {
    archetype = 'Sharp Pattern Finder';
  } else if (totalSec <= 90) {
    archetype = 'Quick-Eye Solver';
  } else if (score >= 800) {
    archetype = 'Creative Thinker';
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
