import {
  AssociationDailySummary,
  AssociationEdgeDef,
  AssociationEvaluation,
  AssociationPuzzle,
  AssociationStageRecord,
  AssociationTemplate,
  BlockStrengthStatus,
  EdgeStatus,
} from '../types/association';
import { ASSOCIATION_EDGES, ASSOCIATION_TEMPLATES } from './associationLibrary';
import { getChallengeNumber } from './pictureEngine';

const EDGE_MAP = new Map<string, AssociationEdgeDef>();

function pairLookupKey(w1: string, w2: string): string {
  const a = w1.trim().toLowerCase();
  const b = w2.trim().toLowerCase();
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

for (const edge of ASSOCIATION_EDGES) {
  EDGE_MAP.set(pairLookupKey(edge.a, edge.b), edge);
}

export function findAssociationEdge(
  w1: string | null,
  w2: string | null
): AssociationEdgeDef | null {
  if (!w1 || !w2) return null;
  return EDGE_MAP.get(pairLookupKey(w1, w2)) ?? null;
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

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildAssociationPuzzle(
  template: AssociationTemplate,
  options: {
    id: string;
    seedKey: string;
    strengthGradientMode: boolean;
    casualMode?: boolean;
    stageNumber?: 1 | 2;
    tierLabel?: string;
  }
): AssociationPuzzle {
  const rng = createRng(`assoc:${options.seedKey}:${template.id}`);
  const total = template.size * template.size;

  const seedSet = new Set<number>(template.seedIndices);
  // In Casual mode on 4x4, reveal one extra helpful seed word and use exact word bank (no distractors)
  if (options.casualMode && template.size === 4) {
    const extraCandidates = Array.from({ length: total }, (_, i) => i).filter(
      (i) => !seedSet.has(i)
    );
    if (extraCandidates.length > 0) {
      seedSet.add(extraCandidates[Math.floor(rng() * extraCandidates.length)]);
    }
  }

  const lockedMask = new Array<boolean>(total).fill(false);
  const initialWords: Array<string | null> = new Array(total).fill(null);
  const missingWords: string[] = [];

  for (let i = 0; i < total; i++) {
    if (seedSet.has(i)) {
      lockedMask[i] = true;
      initialWords[i] = template.words[i];
    } else {
      missingWords.push(template.words[i]);
    }
  }

  const distractors = options.casualMode ? [] : template.distractors;
  const bankWords = shuffleWithRng([...missingWords, ...distractors], rng);

  const emptyCount = missingWords.length;
  return {
    id: options.id,
    stageNumber: options.stageNumber,
    tierLabel:
      options.tierLabel ??
      (options.casualMode
        ? 'Casual 4×4'
        : template.size === 4
          ? 'Standard 4×4'
          : 'Expert 5×5'),
    title: template.title,
    theme: template.theme,
    size: template.size,
    strengthGradientMode: options.strengthGradientMode,
    initialWords,
    lockedMask,
    solutionWords: [...template.words],
    bankWords,
    maxHintSparks: template.size === 4 ? 2 : 3,
    parMoves: emptyCount,
  };
}

export function generateDailyAssociationChallenge(
  dateKey: string
): [AssociationPuzzle, AssociationPuzzle] {
  const dayNum = getChallengeNumber(dateKey);
  const pool4 = ASSOCIATION_TEMPLATES.filter((t) => t.size === 4);
  const pool5 = ASSOCIATION_TEMPLATES.filter((t) => t.size === 5);

  const pick4 = pool4[dayNum % pool4.length];
  const pick5 = pool5[dayNum % pool5.length];

  const stage1 = buildAssociationPuzzle(pick4, {
    id: `assoc-daily-${dateKey}-1`,
    stageNumber: 1,
    tierLabel: 'Stage 1 · 4×4 Association Web',
    seedKey: `daily-${dateKey}-s1`,
    strengthGradientMode: false,
    casualMode: false,
  });

  const stage2 = buildAssociationPuzzle(pick5, {
    id: `assoc-daily-${dateKey}-2`,
    stageNumber: 2,
    tierLabel: 'Stage 2 · 5×5 Strength Gradient',
    seedKey: `daily-${dateKey}-s2`,
    strengthGradientMode: true,
    casualMode: false,
  });

  return [stage1, stage2];
}

export function generatePracticeAssociationPuzzle(options: {
  size: 4 | 5;
  strengthGradientMode: boolean;
  casualMode: boolean;
  seedCounter: number;
}): AssociationPuzzle {
  const pool = ASSOCIATION_TEMPLATES.filter((t) => t.size === options.size);
  const template = pool[Math.abs(options.seedCounter) % pool.length];
  return buildAssociationPuzzle(template, {
    id: `assoc-free-${options.size}-${options.seedCounter}-${options.strengthGradientMode}`,
    seedKey: `free-${options.seedCounter}-${options.casualMode}`,
    strengthGradientMode: options.strengthGradientMode,
    casualMode: options.casualMode,
  });
}

/**
 * Evaluates all 4 Association Lattice rules across the current grid:
 * 1. Local Link: Every orthogonal neighbor pair must be a valid association.
 * 2. Chain Continuity: Every row (L->R) & column (T->B) is complete and unbroken.
 * 3. Strength Gradient: Every 2x2 block contains >= 2 Strong links (when enabled).
 * 4. No Echo: No directed association pair (A -> B) appears more than once.
 */
export function evaluateAssociationGrid(
  words: Array<string | null>,
  size: 4 | 5,
  strengthGradientMode: boolean
): AssociationEvaluation {
  const totalCells = size * size;
  let filledCount = 0;
  for (let i = 0; i < totalCells; i++) {
    if (words[i] !== null && words[i] !== undefined) filledCount++;
  }

  // First pass: count directed edges for No Echo rule
  const directionCounts = new Map<string, number>();
  const registerDir = (a: string | null, b: string | null) => {
    if (!a || !b) return;
    if (!findAssociationEdge(a, b)) return;
    const key = `${a.toLowerCase()}->${b.toLowerCase()}`;
    directionCounts.set(key, (directionCounts.get(key) ?? 0) + 1);
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size - 1; c++) {
      registerDir(words[r * size + c], words[r * size + (c + 1)]);
    }
  }
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size; c++) {
      registerDir(words[r * size + c], words[(r + 1) * size + c]);
    }
  }

  const duplicateDirections = new Set<string>();
  directionCounts.forEach((count, key) => {
    if (count > 1) duplicateDirections.add(key);
  });

  const horizontalEdges: EdgeStatus[][] = [];
  const verticalEdges: EdgeStatus[][] = [];
  let validLinksCount = 0;
  let strongLinksCount = 0;
  const totalLinksCount = 2 * size * (size - 1);

  const inspectEdge = (a: string | null, b: string | null): EdgeStatus => {
    const def = findAssociationEdge(a, b);
    if (!a || !b || !def) {
      return { valid: false, strength: null, cue: null, isEchoDuplicate: false };
    }
    const dirKey = `${a.toLowerCase()}->${b.toLowerCase()}`;
    const isEchoDuplicate = duplicateDirections.has(dirKey);
    const valid = !isEchoDuplicate;
    if (valid) {
      validLinksCount++;
      if (def.strength === 'strong') strongLinksCount++;
    }
    return {
      valid,
      strength: def.strength,
      cue: def.cue,
      isEchoDuplicate,
    };
  };

  for (let r = 0; r < size; r++) {
    const rowEdges: EdgeStatus[] = [];
    for (let c = 0; c < size - 1; c++) {
      rowEdges.push(inspectEdge(words[r * size + c], words[r * size + (c + 1)]));
    }
    horizontalEdges.push(rowEdges);
  }

  for (let r = 0; r < size - 1; r++) {
    const colRowEdges: EdgeStatus[] = [];
    for (let c = 0; c < size; c++) {
      colRowEdges.push(inspectEdge(words[r * size + c], words[(r + 1) * size + c]));
    }
    verticalEdges.push(colRowEdges);
  }

  const rowContinuous: boolean[] = [];
  for (let r = 0; r < size; r++) {
    let ok = true;
    for (let c = 0; c < size; c++) {
      if (words[r * size + c] === null) ok = false;
    }
    for (let c = 0; c < size - 1; c++) {
      if (!horizontalEdges[r][c].valid) ok = false;
    }
    rowContinuous.push(ok);
  }

  const colContinuous: boolean[] = [];
  for (let c = 0; c < size; c++) {
    let ok = true;
    for (let r = 0; r < size; r++) {
      if (words[r * size + c] === null) ok = false;
    }
    for (let r = 0; r < size - 1; r++) {
      if (!verticalEdges[r][c].valid) ok = false;
    }
    colContinuous.push(ok);
  }

  // Evaluate every 2x2 block for Strength Gradient
  const blocks: BlockStrengthStatus[] = [];
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const top = horizontalEdges[r][c];
      const bot = horizontalEdges[r + 1][c];
      const left = verticalEdges[r][c];
      const right = verticalEdges[r][c + 1];
      const four = [top, bot, left, right];
      const allLinked = four.every((e) => e.valid);
      const strongCount = four.filter((e) => e.valid && e.strength === 'strong').length;
      const passesGradient = allLinked && strongCount >= 2;
      blocks.push({
        topLeftRow: r,
        topLeftCol: c,
        strongCount,
        allLinked,
        passesGradient,
      });
    }
  }

  const allBlocksPass = !strengthGradientMode || blocks.every((b) => b.passesGradient);
  const isSolved =
    filledCount === totalCells &&
    duplicateDirections.size === 0 &&
    rowContinuous.every(Boolean) &&
    colContinuous.every(Boolean) &&
    allBlocksPass;

  return {
    isSolved,
    filledCount,
    totalCells,
    horizontalEdges,
    verticalEdges,
    rowContinuous,
    colContinuous,
    blocks,
    duplicateDirections,
    validLinksCount,
    totalLinksCount,
    strongLinksCount,
  };
}

export function computeAssociationDailyScore(stages: AssociationStageRecord[]): {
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
    totalSec <= 80
      ? 300
      : Math.max(0, Math.round(300 * Math.exp(-(totalSec - 80) / 210)));

  const precisionPts = Math.round(200 * precisionRatio);
  const rawScore = 500 + speedPts + precisionPts - hintsUsed * 45;
  const score = Math.max(100, Math.min(1000, rawScore));

  let archetype = 'Word Weaver';
  if (score >= 910 && hintsUsed === 0) {
    archetype = 'Lexicon Architect';
  } else if (precisionPct >= 90 && hintsUsed === 0) {
    archetype = 'Chain Master';
  } else if (totalSec <= 110) {
    archetype = 'Quick Connector';
  } else if (score >= 780) {
    archetype = 'Semantic Strategist';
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
