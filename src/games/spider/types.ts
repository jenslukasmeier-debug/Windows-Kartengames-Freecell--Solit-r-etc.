import { Card, Suit } from '../freecell/types';

/**
 * Spider Solitaire Difficulty Modes:
 * - 1: 1 Suit (Spades only - Beginner / Leicht)
 * - 2: 2 Suits (Spades & Hearts - Intermediate / Mittel)
 * - 4: 4 Suits (Spades, Hearts, Clubs, Diamonds - Expert / Schwer)
 */
export type SpiderSuitCount = 1 | 2 | 4;

export interface SpiderTableauColumn {
  faceDown: Card[];
  faceUp: Card[];
}

export interface SpiderLocation {
  /** Tableau column index (0..9) */
  colIndex: number;
  /** Index within the column's faceUp array */
  faceUpIndex?: number;
}

export interface SpiderMoveAction {
  from: SpiderLocation;
  to: SpiderLocation;
  cards: Card[];
}

export interface SpiderHint {
  move?: SpiderMoveAction;
  dealFromStock?: boolean;
  score: number;
  reasonDe: string;
}

export interface SpiderSnapshot {
  tableaus: SpiderTableauColumn[];
  stock: Card[];
  completedSuits: Suit[];
  moveCount: number;
}

export interface SpiderGameState {
  gameNumber: number;
  suitCount: SpiderSuitCount;
  tableaus: SpiderTableauColumn[]; // 10 columns
  stock: Card[]; // 50 cards (5 deals of 10 cards)
  completedSuits: Suit[]; // Up to 8 completed K->A runs
  moveCount: number;
  history: SpiderSnapshot[];
  isWon: boolean;
}

