export type SequenceMode = 'numbers' | 'alphabets';

export interface GridCoord {
  row: number;
  col: number;
}

export interface Checkpoint {
  step: number; // 1-based step index (1..totalSteps)
  label: string; // "1", "5", ... or "A", "E", ...
  row: number;
  col: number;
}

export interface PictureTemplate {
  id: string;
  name: string;
  category: string;
  tier: 1 | 2 | 3;
  size: number; // 4 (16 boxes), 5 (25 boxes), or 6 (36 boxes)
  /** Full size x size color-coded mosaic canvas — every box is part of the artwork */
  art: string[];
  clue: string;
}

export interface PicturePuzzleStage {
  stageNumber: 1 | 2 | 3;
  tierLabel: string;
  id: string;
  name: string;
  category: string;
  clue: string;
  size: number;
  mode: SequenceMode;
  totalSteps: number; // ALWAYS size * size (every single box must be completed)
  startLabel: string; // "1" or "A"
  endLabel: string; // e.g. "16", "25", "36", "P", or "Y"
  /** Ordered anchor clues visible on the board (always includes first and last) */
  checkpoints: Checkpoint[];
  /** Complete verified full-grid Hamiltonian path visiting every box once */
  solutionPath: GridCoord[];
  /** Color hex for every cell on the board ("row,col" -> hex) */
  artColors: Record<string, string>;
  /** Exact number of boxes = par moves */
  parMoves: number;
}

export interface PathEvaluation {
  isSolved: boolean;
  currentStep: number;
  currentLabel: string;
  remainingBoxes: number;
  nextCheckpoint: Checkpoint | null;
  matchedCheckpoints: Set<number>;
  mismatchedCellKey: string | null;
  /** Valid unvisited orthogonal neighbor cells the player can step to next */
  validNextKeys: Set<string>;
}

export interface StageCompletionRecord {
  stageNumber: 1 | 2 | 3;
  pictureId: string;
  pictureName: string;
  mode: SequenceMode;
  startLabel: string;
  endLabel: string;
  timeMs: number;
  moves: number;
  parMoves: number;
  hintsUsed: number;
  gridSize: number;
  artColors: Record<string, string>;
}

export interface DailyRunSummary {
  dateKey: string;
  challengeNumber: number;
  stages: StageCompletionRecord[];
  totalTimeMs: number;
  totalMoves: number;
  parMoves: number;
  hintsUsed: number;
  score: number;
  precisionPct: number;
  archetype: string;
}

export type PlayerTrack =
  | 'Global'
  | 'Workplace'
  | 'Friends & Family'
  | 'Students'
  | 'Creators'
  | 'Community';

export const PLAYER_TRACKS: PlayerTrack[] = [
  'Global',
  'Workplace',
  'Friends & Family',
  'Students',
  'Creators',
  'Community',
];

export interface PlayerProfile {
  uid: string;
  displayName: string;
  headline: string;
  track: PlayerTrack;
  avatarInitials: string;
  currentStreak: number;
  bestStreak: number;
  totalSolved: number;
  bestScore: number;
  avgScore: number;
  lastPlayedDate: string;
  isPublic: boolean;
}

export interface DailyScoreEntry {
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
  stageTimesMs: [number, number, number];
  streakAtSubmit: number;
  isPublic: boolean;
  status: 'submitted';
}

export interface UserPrivateState {
  uid: string;
  soundEnabled: boolean;
  completedDates: string[];
}

export interface ChallengeBannerInfo {
  challengerName: string;
  targetScore: number;
  targetTimeMs: number;
  dateKey: string;
}
