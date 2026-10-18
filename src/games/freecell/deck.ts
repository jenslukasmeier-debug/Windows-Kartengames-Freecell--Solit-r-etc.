import { Card, Rank, RANKS_ORDER, Suit, SUIT_METADATA, SUITS_ORDER } from './types';

/**
 * Known unsolvable Microsoft FreeCell deals in the 1..1,000,000 range.
 * Classic #11982 is the only unsolvable deal in the original 32,000 Microsoft deals.
 */
export const UNSOLVABLE_MS_DEALS = new Set<number>([
  11982,
  146692,
  186216,
  455889,
  495505,
  512118,
  517776,
  781948,
]);

/**
 * Creates a standard ordered 52-card deck following Microsoft FreeCell canonical order:
 * Rank 1 (Ace) to 13 (King), and within each rank: Clubs, Diamonds, Hearts, Spades.
 */
export function createStandardDeck(): Card[] {
  const deck: Card[] = [];

  for (const rank of RANKS_ORDER) {
    for (const suit of SUITS_ORDER) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        color: SUIT_METADATA[suit].color,
      });
    }
  }

  return deck;
}

/**
 * Microsoft C Runtime Linear Congruential Generator (LCG)
 * Identical to the classic Windows FreeCell deal algorithm:
 * state = (state * 214013 + 2531011) & 0x7FFFFFFF
 * random = (state >> 16) & 0x7FFF
 */
export class MicrosoftRandom {
  private seed: number;

  constructor(seed: number) {
    this.seed = Math.max(1, Math.floor(seed)) & 0x7fffffff;
  }

  public next(): number {
    this.seed = (Math.imul(this.seed, 214013) + 2531011) & 0x7fffffff;
    return (this.seed >> 16) & 0x7fff;
  }
}

/**
 * Generates the 8 tableau columns for a specific Microsoft FreeCell Game Number (Seed).
 * Columns 0..3 receive 7 cards each; Columns 4..7 receive 6 cards each.
 */
export function dealFreeCellGame(gameNumber: number): Card[][] {
  const sanitizedSeed = Math.max(1, Math.min(9999999, Math.floor(gameNumber)));
  const rng = new MicrosoftRandom(sanitizedSeed);
  const deck = createStandardDeck();

  const tableaus: Card[][] = Array.from({ length: 8 }, () => []);
  let cardsLeft = 52;

  for (let i = 0; i < 52; i++) {
    const j = rng.next() % cardsLeft;
    const chosenCard = deck[j];

    // Replace chosen card with the last remaining card in the deck
    deck[j] = deck[cardsLeft - 1];
    cardsLeft--;

    tableaus[i % 8].push(chosenCard);
  }

  return tableaus;
}

/**
 * Returns a guaranteed solvable random game number between 1 and 32000 (classic Microsoft range),
 * excluding any already solved game numbers so deals never repeat.
 */
export function getRandomSolvableGameNumber(
  excludeNumber?: number,
  solvedGames: Set<number> = new Set()
): number {
  let candidate = 1;
  let attempts = 0;
  do {
    candidate = Math.floor(Math.random() * 32000) + 1;
    attempts++;
  } while (
    (UNSOLVABLE_MS_DEALS.has(candidate) ||
      candidate === excludeNumber ||
      solvedGames.has(candidate)) &&
    attempts < 100000
  );
  return candidate;
}

/**
 * Finds the next sequential solvable game number starting from `currentSeed + 1`
 * that has not been solved yet.
 */
export function getNextSequentialUnsolvedGameNumber(
  currentSeed: number,
  solvedGames: Set<number> = new Set()
): number {
  let candidate = Math.max(1, currentSeed + 1);
  while (UNSOLVABLE_MS_DEALS.has(candidate) || solvedGames.has(candidate)) {
    candidate++;
    if (candidate > 1000000) {
      candidate = 1;
    }
  }
  return candidate;
}

/**
 * Checks if a specific game seed is known to be solvable.
 */
export function isKnownSolvableDeal(gameNumber: number): boolean {
  return !UNSOLVABLE_MS_DEALS.has(gameNumber);
}

/**
 * Helper to get the canonical foundation index for a suit
 */
export function getFoundationIndexForSuit(suit: Suit): number {
  return SUITS_ORDER.indexOf(suit);
}

/**
 * Helper to check if two cards have alternating colors
 */
export function isAlternatingColor(cardA: Card, cardB: Card): boolean {
  return cardA.color !== cardB.color;
}

/**
 * Helper to check if childCard can be placed onto parentCard in a tableau column
 * (Alternating color and descending rank: parent.rank === child.rank + 1)
 */
export function canStackOnTableau(parentCard: Card, childCard: Card): boolean {
  return (
    isAlternatingColor(parentCard, childCard) &&
    parentCard.rank === ((childCard.rank + 1) as Rank)
  );
}

