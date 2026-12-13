import { PlayerTrack } from './game';

export type LinkStrength = 'strong' | 'medium' | 'weak';

export interface AssociationEdgeDef {
  a: string;
  b: string;
  strength: LinkStrength;
  cue: string;
}

export interface AssociationTemplate {
  id: string;
  title: string;
  theme: string;
  size: 4 | 5;
  /** Row-major size*size solved grid of words */
  words: string[];
  /** Indices (0..size*size-1) locked as starting seed words */
  seedIndices: number[];
  /** Extra distractor candidate words included in bank on Standard / Expert */
  distractors: string[];
}

export interface AssociationPuzzle {
  id: string;
  stageNumber?: 1 | 2;
  tierLabel: string;
  title: string;
  theme: string;
  size: 4 | 5;
  strengthGradientMode: boolean;
  /** Row-major initial grid (seed words filled, empty cells null) */
  initialWords: Array<string | null>;
  /** Boolean array marking immutable seed cells */
  lockedMask: boolean[];
  /** Verified reference solution grid */
  solutionWords: string[];
  /** Candidate bank words (includes needed words + optional distractors) */
  bankWords: string[];
  maxHintSparks: number;
  parMoves: number;
}

export interface EdgeStatus {
  valid: boolean;
  strength: LinkStrength | null;
  cue: string | null;
  isEchoDuplicate: boolean;
}

export interface BlockStrengthStatus {
  topLeftRow: number;
  topLeftCol: number;
  strongCount: number;
  allLinked: boolean;
  passesGradient: boolean;
}

export interface AssociationEvaluation {
  isSolved: boolean;
  filledCount: number;
  totalCells: number;
  /** Horizontal edges [r][c] connecting (r,c) -> (r,c+1) */
  horizontalEdges: EdgeStatus[][];
  /** Vertical edges [r][c] connecting (r,c) -> (r+1,c) */
  verticalEdges: EdgeStatus[][];
  /** True per row when every word in that row is filled and forms a continuous chain */
  rowContinuous: boolean[];
  /** True per column when every word in that column is filled and forms a continuous chain */
  colContinuous: boolean[];
  /** 2x2 block evaluations (for Strength Gradient mode) */
  blocks: BlockStrengthStatus[];
  /** Directed pairs appearing more than once ("wordA->wordB") */
  duplicateDirections: Set<string>;
  validLinksCount: number;
  totalLinksCount: number;
  strongLinksCount: number;
}

export interface AssociationStageRecord {
  stageNumber: 1 | 2;
  size: 4 | 5;
  title: string;
  strengthGradientMode: boolean;
  timeMs: number;
  moves: number;
  parMoves: number;
  hintsUsed: number;
}

export interface AssociationDailySummary {
  dateKey: string;
  challengeNumber: number;
  stages: AssociationStageRecord[];
  totalTimeMs: number;
  totalMoves: number;
  parMoves: number;
  hintsUsed: number;
  score: number;
  precisionPct: number;
  archetype: string;
}

export interface AssociationDailyScoreEntry {
  scoreId: string;
  uid: string;
  dateKey: string;
  displayName: string;
  headline: string;
  track: PlayerTrack;
  score: number;
  totalTimeMs: number;
  totalMoves: number;
  parMoves: number;
  hintsUsed: number;
  stageTimesMs: [number, number];
  streakAtSubmit: number;
  isPublic: boolean;
  status: 'submitted';
}
