import { PlayerTrack } from './game';

export type QuoteTheme = 'Leadership' | 'Science' | 'Literature' | 'Wisdom';

export const QUOTE_THEMES: QuoteTheme[] = [
  'Leadership',
  'Science',
  'Literature',
  'Wisdom',
];

export type PortraitStyle =
  | 'shakespeare'
  | 'einstein'
  | 'mlk'
  | 'curie'
  | 'cleopatra'
  | 'gandhi'
  | 'kahlo'
  | 'socrates'
  | 'lovelace'
  | 'mandela'
  | 'angelou'
  | 'newton'
  | 'lincoln'
  | 'austen'
  | 'davinci'
  | 'earhart'
  | 'confucius'
  | 'tesla'
  | 'tubman'
  | 'darwin'
  | 'aristotle'
  | 'dickinson'
  | 'galileo'
  | 'keller'
  | 'whitman'
  | 'parks'
  | 'turing'
  | 'suntzu'
  | 'twain'
  | 'archimedes'
  | 'roosevelt'
  | 'tagore';

export interface QuotePairDefinition {
  id: string;
  saying: string;
  author: string;
  year: number; // Negative for BCE (e.g. -400 = 400 BCE)
  yearLabel: string;
  theme: QuoteTheme;
  portrait: PortraitStyle;
  accentColor: string;
}

export type QuoteCellKind = 'saying' | 'face' | 'blank';

export interface QuoteMatrixCell {
  cellId: string;
  kind: QuoteCellKind;
  pairId: string | null; // null only for 'blank'
  saying?: string;
  author?: string;
  year?: number;
  yearLabel?: string;
  theme?: QuoteTheme;
  portrait?: PortraitStyle;
  accentColor?: string;
  /** True when Author/Face card is rotated 180 degrees upside down */
  rotated: boolean;
  /** Optional fixed starting clue badge */
  prePlaced?: boolean;
}

export interface QuotePuzzle {
  id: string;
  stageNumber?: 1 | 2;
  tierLabel: string;
  size: 4 | 5 | 6;
  diagonalMode: boolean;
  targetDiagonalTheme: QuoteTheme | null;
  pairs: QuotePairDefinition[];
  /** Target solved cells (row-major, length size*size) */
  solvedGrid: QuoteMatrixCell[];
  /** Starting scrambled board (row-major, length size*size) */
  initialGrid: QuoteMatrixCell[];
  maxInsights: number;
  parMoves: number;
}

export interface QuoteMatrixEvaluation {
  isSolved: boolean;
  matchedPairsCount: number;
  totalPairs: number;
  /** Cell IDs of faces locked upright next to their true saying */
  lockedFaceCellIds: Set<string>;
  /** Cell IDs of saying cards currently paired with an upright true face */
  matchedSayingCellIds: Set<string>;
  /** True per row when all pairs in that row form a continuous left-to-right upright chain */
  rowResonance: boolean[];
  /** True per column when all faces top-to-bottom in that column are chronological */
  colEcho: boolean[];
  /** Coordinates (index in grid) of columns that actually contain faces */
  faceColIndices: number[];
  /** Diagonal theme check (always true when diagonalMode is false) */
  diagonalValid: boolean;
  diagonalThemeFound: QuoteTheme | 'Mixed' | null;
}

export interface QuoteStageRecord {
  stageNumber: 1 | 2;
  size: 4 | 5 | 6;
  diagonalMode: boolean;
  timeMs: number;
  moves: number;
  parMoves: number;
  insightsUsed: number;
}

export interface QuoteDailySummary {
  dateKey: string;
  challengeNumber: number;
  stages: QuoteStageRecord[];
  totalTimeMs: number;
  totalMoves: number;
  parMoves: number;
  hintsUsed: number;
  score: number;
  precisionPct: number;
  archetype: string;
}

export interface QuoteDailyScoreEntry {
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
