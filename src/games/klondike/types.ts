import { Card } from '../freecell/types';

export interface KlondikeTableauColumn {
  /** Cards facing down at the top of the column */
  faceDown: Card[];
  /** Cards facing up below the face-down cards */
  faceUp: Card[];
}

export type KlondikeDrawMode = 1 | 3;

export type KlondikePileType = 'stock' | 'waste' | 'foundation' | 'tableau';

export interface KlondikeLocation {
  pile: KlondikePileType;
  /** Index of foundation (0..3) or tableau column (0..6). 0 for stock/waste */
  index: number;
  /** Index within the faceUp array when pile === 'tableau' */
  faceUpIndex?: number;
}

export interface KlondikeMoveAction {
  from: KlondikeLocation;
  to: KlondikeLocation;
  cards: Card[];
}

export interface KlondikeHint {
  move?: KlondikeMoveAction;
  drawFromStock?: boolean;
  score: number;
  reasonDe: string;
}

export interface KlondikeSnapshot {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableaus: KlondikeTableauColumn[];
  moveCount: number;
}

export interface KlondikeGameState {
  gameNumber: number;
  drawMode: KlondikeDrawMode;
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableaus: KlondikeTableauColumn[]; // 7 columns
  moveCount: number;
  history: KlondikeSnapshot[];
  isWon: boolean;
}

