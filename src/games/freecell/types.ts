/**
 * Phase 1: Core Data Structures for FreeCell
 * 4 Suits: Clubs (Kreuz), Spades (Pik), Hearts (Herz), Diamonds (Karo)
 * 13 Ranks: Ace (1) through King (13)
 */

export type Suit = 'clubs' | 'spades' | 'hearts' | 'diamonds';

export type CardColor = 'black' | 'red';

export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface Card {
  /** Unique identifier e.g. 'spades-1' or 'hearts-13' */
  id: string;
  suit: Suit;
  rank: Rank;
  color: CardColor;
}

export interface SuitMetadata {
  suit: Suit;
  nameDe: string;
  nameEn: string;
  symbol: string;
  color: CardColor;
}

export const SUIT_METADATA: Record<Suit, SuitMetadata> = {
  clubs: {
    suit: 'clubs',
    nameDe: 'Kreuz',
    nameEn: 'Clubs',
    symbol: '♣',
    color: 'black',
  },
  diamonds: {
    suit: 'diamonds',
    nameDe: 'Karo',
    nameEn: 'Diamonds',
    symbol: '♦',
    color: 'red',
  },
  hearts: {
    suit: 'hearts',
    nameDe: 'Herz',
    nameEn: 'Hearts',
    symbol: '♥',
    color: 'red',
  },
  spades: {
    suit: 'spades',
    nameDe: 'Pik',
    nameEn: 'Spades',
    symbol: '♠',
    color: 'black',
  },
};

export const SUITS_ORDER: Suit[] = ['clubs', 'diamonds', 'hearts', 'spades'];

export const RANKS_ORDER: Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

export function getRankLabel(rank: Rank): string {
  switch (rank) {
    case 1:
      return 'A';
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    default:
      return String(rank);
  }
}

export function getRankNameDe(rank: Rank): string {
  switch (rank) {
    case 1:
      return 'Ass';
    case 11:
      return 'Bube';
    case 12:
      return 'Dame';
    case 13:
      return 'König';
    default:
      return String(rank);
  }
}

export function getCardDisplayName(card: Card): string {
  return `${SUIT_METADATA[card.suit].nameDe} ${getRankNameDe(card.rank)}`;
}

/**
 * Locations on the FreeCell board:
 * - tableau: 8 columns (index 0..7)
 * - freecell: 4 temporary storage slots (index 0..3)
 * - foundation: 4 home cells (index 0..3)
 */
export type PileType = 'tableau' | 'freecell' | 'foundation';

export interface CardLocation {
  pile: PileType;
  index: number;
  /** Optional card index inside a tableau column (0 = top/base, length-1 = bottom/exposed) */
  cardIndex?: number;
}

export interface MoveAction {
  from: CardLocation;
  to: CardLocation;
  cards: Card[];
  isAutoMove?: boolean;
}

export interface HintSuggestion {
  move: MoveAction;
  score: number;
  reasonDe: string;
}

export interface FreeCellGameState {
  gameNumber: number;
  tableaus: Card[][]; // 8 columns
  freeCells: (Card | null)[]; // 4 slots
  foundations: Card[][]; // 4 slots (each stack ordered Ace -> King of one suit)
  moveCount: number;
  history: FreeCellSnapshot[];
  isWon: boolean;
  isDeadlock: boolean;
}

export interface FreeCellSnapshot {
  tableaus: Card[][];
  freeCells: (Card | null)[];
  foundations: Card[][];
  moveCount: number;
}

