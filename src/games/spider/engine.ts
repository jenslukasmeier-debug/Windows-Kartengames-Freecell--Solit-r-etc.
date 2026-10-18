import { MicrosoftRandom } from '../freecell/deck';
import {
  Card,
  getCardDisplayName,
  Rank,
  RANKS_ORDER,
  Suit,
  SUIT_METADATA,
} from '../freecell/types';
import {
  SpiderGameState,
  SpiderHint,
  SpiderLocation,
  SpiderMoveAction,
  SpiderSnapshot,
  SpiderSuitCount,
  SpiderTableauColumn,
} from './types';

/**
 * Creates the 104-card Spider Solitaire deck based on the chosen difficulty (1, 2, or 4 suits):
 * - 1 Suit: 8 sets of Spades (104 cards)
 * - 2 Suits: 4 sets of Spades + 4 sets of Hearts (104 cards)
 * - 4 Suits: 2 sets each of Spades, Hearts, Clubs, Diamonds (104 cards)
 */
export function createSpiderDeck(suitCount: SpiderSuitCount): Card[] {
  let suitDistribution: Suit[];
  if (suitCount === 1) {
    suitDistribution = Array(8).fill('spades');
  } else if (suitCount === 2) {
    suitDistribution = [
      'spades',
      'spades',
      'spades',
      'spades',
      'hearts',
      'hearts',
      'hearts',
      'hearts',
    ];
  } else {
    suitDistribution = [
      'spades',
      'spades',
      'hearts',
      'hearts',
      'clubs',
      'clubs',
      'diamonds',
      'diamonds',
    ];
  }

  const deck: Card[] = [];
  suitDistribution.forEach((suit, packIdx) => {
    for (const rank of RANKS_ORDER) {
      deck.push({
        id: `spider-${packIdx}-${suit}-${rank}`,
        suit,
        rank,
        color: SUIT_METADATA[suit].color,
      });
    }
  });

  return deck;
}

/**
 * Clones the Spider board state for immutable history / Undo support
 */
export function cloneSpiderSnapshot(state: {
  tableaus: SpiderTableauColumn[];
  stock: Card[];
  completedSuits: Suit[];
  moveCount: number;
}): SpiderSnapshot {
  return {
    tableaus: state.tableaus.map((col) => ({
      faceDown: [...col.faceDown],
      faceUp: [...col.faceUp],
    })),
    stock: [...state.stock],
    completedSuits: [...state.completedSuits],
    moveCount: state.moveCount,
  };
}

/**
 * Creates a deterministic Spider Solitaire game from a gameNumber (Seed) and suitCount (1, 2, or 4):
 * - Columns 0..3 receive 6 cards (5 face-down, 1 face-up) = 24 cards
 * - Columns 4..9 receive 5 cards (4 face-down, 1 face-up) = 30 cards
 * - Remaining 50 cards go into the Stock pile (5 deals of 10 cards)
 */
export function createInitialSpiderState(
  gameNumber: number,
  suitCount: SpiderSuitCount = 1
): SpiderGameState {
  const sanitizedSeed = Math.max(1, Math.min(9999999, Math.floor(gameNumber)));
  const rng = new MicrosoftRandom(sanitizedSeed);
  const deck = createSpiderDeck(suitCount);

  const shuffled: Card[] = [];
  let cardsLeft = deck.length; // 104
  for (let i = 0; i < 104; i++) {
    const j = rng.next() % cardsLeft;
    shuffled.push(deck[j]);
    deck[j] = deck[cardsLeft - 1];
    cardsLeft--;
  }

  const tableaus: SpiderTableauColumn[] = Array.from({ length: 10 }, () => ({
    faceDown: [],
    faceUp: [],
  }));

  let cursor = 0;
  for (let col = 0; col < 10; col++) {
    const totalCardsInCol = col < 4 ? 6 : 5;
    for (let r = 0; r < totalCardsInCol; r++) {
      const card = shuffled[cursor++];
      if (r === totalCardsInCol - 1) {
        tableaus[col].faceUp.push(card);
      } else {
        tableaus[col].faceDown.push(card);
      }
    }
  }

  const stock = shuffled.slice(cursor); // 50 remaining cards

  return {
    gameNumber: sanitizedSeed,
    suitCount,
    tableaus,
    stock,
    completedSuits: [],
    moveCount: 0,
    history: [],
    isWon: false,
  };
}

/**
 * In Spider Solitaire, a group of cards can only be picked up and moved together
 * if they form a strictly descending sequence OF THE EXACT SAME SUIT!
 */
export function isValidSpiderMovableSequence(cards: Card[]): boolean {
  if (cards.length === 0) return false;
  const baseSuit = cards[0].suit;
  for (let i = 0; i < cards.length - 1; i++) {
    if (
      cards[i].suit !== baseSuit ||
      cards[i + 1].suit !== baseSuit ||
      cards[i].rank !== ((cards[i + 1].rank + 1) as Rank)
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Checks if a card (or sequence) can be placed onto a target card in Spider Solitaire:
 * Any card can be placed on any card that is 1 rank higher (regardless of suit),
 * though same-suit builds are preferred because they remain movable as a unit.
 */
export function canStackOnSpiderTableau(
  parentCard: Card,
  childCard: Card
): boolean {
  return parentCard.rank === ((childCard.rank + 1) as Rank);
}

/**
 * Extracts movable cards from a Spider tableau location.
 * Returns null if the slice is not a valid same-suit descending sequence.
 */
export function getSpiderMovableCards(
  state: SpiderGameState,
  from: SpiderLocation
): Card[] | null {
  const col = state.tableaus[from.colIndex];
  if (!col || col.faceUp.length === 0) return null;

  const idx =
    from.faceUpIndex !== undefined ? from.faceUpIndex : col.faceUp.length - 1;
  if (idx < 0 || idx >= col.faceUp.length) return null;

  const slice = col.faceUp.slice(idx);
  if (!isValidSpiderMovableSequence(slice)) return null;

  return slice;
}

/**
 * Validates a Spider Solitaire move from one column to another
 */
export function validateSpiderMove(
  state: SpiderGameState,
  from: SpiderLocation,
  to: SpiderLocation
): SpiderMoveAction | null {
  if (from.colIndex === to.colIndex) return null;

  const movingCards = getSpiderMovableCards(state, from);
  if (!movingCards || movingCards.length === 0) return null;

  const dstCol = state.tableaus[to.colIndex];
  // Empty tableau column accepts ANY movable card or same-suit sequence
  if (dstCol.faceUp.length === 0) {
    return { from, to, cards: movingCards };
  }

  const targetBottom = dstCol.faceUp[dstCol.faceUp.length - 1];
  const movingTop = movingCards[0];

  if (canStackOnSpiderTableau(targetBottom, movingTop)) {
    return { from, to, cards: movingCards };
  }

  return null;
}

/**
 * Scans all 10 tableau columns for completed 13-card same-suit sequences (King 13 down to Ace 1)
 * at the bottom of `faceUp`, removes them to `completedSuits`, and flips any newly exposed face-down cards.
 */
export function sweepCompletedSpiderSuits(
  tableaus: SpiderTableauColumn[],
  completedSuits: Suit[]
): void {
  let foundAny = true;
  while (foundAny) {
    foundAny = false;
    for (let colIdx = 0; colIdx < 10; colIdx++) {
      const col = tableaus[colIdx];
      if (col.faceUp.length >= 13) {
        const tail = col.faceUp.slice(col.faceUp.length - 13);
        if (
          tail[0].rank === 13 &&
          tail[12].rank === 1 &&
          isValidSpiderMovableSequence(tail)
        ) {
          // Remove the completed K->A sequence!
          col.faceUp = col.faceUp.slice(0, col.faceUp.length - 13);
          completedSuits.push(tail[0].suit);
          foundAny = true;
        }
      }

      // Always flip top face-down card if faceUp is empty
      if (col.faceUp.length === 0 && col.faceDown.length > 0) {
        const flipped = col.faceDown.pop()!;
        col.faceUp.push(flipped);
      }
    }
  }
}

/**
 * Executes a validated Spider Solitaire move, flips exposed face-down cards,
 * and automatically sweeps any completed King-to-Ace suit runs.
 */
export function executeSpiderMove(
  state: SpiderGameState,
  move: SpiderMoveAction
): SpiderGameState {
  const snapshot = cloneSpiderSnapshot(state);
  const next = cloneSpiderSnapshot(state);

  const srcCol = next.tableaus[move.from.colIndex];
  srcCol.faceUp = srcCol.faceUp.slice(
    0,
    srcCol.faceUp.length - move.cards.length
  );

  const dstCol = next.tableaus[move.to.colIndex];
  dstCol.faceUp.push(...move.cards);

  sweepCompletedSpiderSuits(next.tableaus, next.completedSuits);

  const isWon = next.completedSuits.length === 8;

  return {
    ...state,
    tableaus: next.tableaus,
    stock: next.stock,
    completedSuits: next.completedSuits,
    moveCount: state.moveCount + 1,
    history: [...state.history, snapshot],
    isWon,
  };
}

/**
 * Official Spider rule for dealing a new row of 10 cards from the Stock:
 * - Stock must have at least 10 cards
 * - Normally, NO tableau column may be empty (unless total cards on board < 10)
 */
export function canDealSpiderStockRow(state: SpiderGameState): {
  allowed: boolean;
  reasonDe?: string;
} {
  if (state.stock.length === 0) {
    return { allowed: false, reasonDe: 'Keine Nachziehkarten mehr übrig.' };
  }

  const totalBoardCards = state.tableaus.reduce(
    (sum, col) => sum + col.faceDown.length + col.faceUp.length,
    0
  );
  const hasEmptyCol = state.tableaus.some(
    (col) => col.faceDown.length === 0 && col.faceUp.length === 0
  );

  if (hasEmptyCol && totalBoardCards >= 10) {
    return {
      allowed: false,
      reasonDe:
        'Vor dem Austeilen einer neuen Reihe muss jede der 10 Spalten mindestens eine Karte enthalten!',
    };
  }

  return { allowed: true };
}

/**
 * Deals 1 face-up card onto each of the 10 tableau columns from the Stock pile
 */
export function dealSpiderStockRow(state: SpiderGameState): SpiderGameState {
  const check = canDealSpiderStockRow(state);
  if (!check.allowed) return state;

  const snapshot = cloneSpiderSnapshot(state);
  const next = cloneSpiderSnapshot(state);

  for (let colIdx = 0; colIdx < 10; colIdx++) {
    if (next.stock.length > 0) {
      const card = next.stock.shift()!;
      next.tableaus[colIdx].faceUp.push(card);
    }
  }

  sweepCompletedSpiderSuits(next.tableaus, next.completedSuits);

  const isWon = next.completedSuits.length === 8;

  return {
    ...state,
    tableaus: next.tableaus,
    stock: next.stock,
    completedSuits: next.completedSuits,
    moveCount: state.moveCount + 1,
    history: [...state.history, snapshot],
    isWon,
  };
}

/**
 * Generates ranked Hints for Spider Solitaire:
 * Prioritizes:
 * 1. Same-suit builds that uncover a face-down card or create longer movable runs
 * 2. Off-suit builds that uncover a face-down card
 * 3. Moving runs to empty columns to uncover buried cards
 * 4. Dealing a new row from Stock if no productive moves remain
 */
export function getAllSpiderHints(state: SpiderGameState): SpiderHint[] {
  const hints: SpiderHint[] = [];

  for (let srcIdx = 0; srcIdx < 10; srcIdx++) {
    const srcCol = state.tableaus[srcIdx];
    if (srcCol.faceUp.length === 0) continue;

    // Find the start of the deepest valid same-suit run at the bottom of srcCol
    let runStart = srcCol.faceUp.length - 1;
    while (
      runStart > 0 &&
      srcCol.faceUp[runStart - 1].suit === srcCol.faceUp[runStart].suit &&
      srcCol.faceUp[runStart - 1].rank ===
        ((srcCol.faceUp[runStart].rank + 1) as Rank)
    ) {
      runStart--;
    }

    const topMovingCard = srcCol.faceUp[runStart];
    const fromLoc: SpiderLocation = {
      colIndex: srcIdx,
      faceUpIndex: runStart,
    };

    const uncoversFaceDown = runStart === 0 && srcCol.faceDown.length > 0;
    const emptiesEntireColumn = runStart === 0 && srcCol.faceDown.length === 0;
    const breaksExistingSameSuit =
      runStart > 0 &&
      srcCol.faceUp[runStart - 1].suit === topMovingCard.suit &&
      srcCol.faceUp[runStart - 1].rank === ((topMovingCard.rank + 1) as Rank);

    if (breaksExistingSameSuit) continue;

    for (let dstIdx = 0; dstIdx < 10; dstIdx++) {
      if (srcIdx === dstIdx) continue;
      const dstCol = state.tableaus[dstIdx];
      const isDstEmpty = dstCol.faceUp.length === 0;

      // Never suggest moving an entire column onto another empty column
      if (isDstEmpty && emptiesEntireColumn) continue;

      const move = validateSpiderMove(state, fromLoc, { colIndex: dstIdx });
      if (!move) continue;

      let score = 50;
      if (!isDstEmpty) {
        const dstBottom = dstCol.faceUp[dstCol.faceUp.length - 1];
        const isSameSuitBuild = dstBottom.suit === topMovingCard.suit;

        if (isSameSuitBuild) {
          score += 55;
        } else {
          // Off-suit build: only high priority if it uncovers a card or empties a column
          score += uncoversFaceDown || emptiesEntireColumn ? 25 : -10;
        }

        if (uncoversFaceDown) score += 30;
        if (emptiesEntireColumn) score += 35;

        hints.push({
          move,
          score,
          reasonDe: `${getCardDisplayName(topMovingCard)}${
            move.cards.length > 1 ? ` (${move.cards.length}er-Reihe)` : ''
          } auf ${getCardDisplayName(dstBottom)} (Spalte ${dstIdx + 1}) legen`,
        });
      } else {
        // Moving to an empty column
        score = uncoversFaceDown ? 65 : 40;
        hints.push({
          move,
          score,
          reasonDe: `${getCardDisplayName(topMovingCard)}${
            move.cards.length > 1 ? ` (${move.cards.length}er-Reihe)` : ''
          } in die freie Spalte ${dstIdx + 1} bewegen`,
        });
      }
    }
  }

  // Fallback: Deal from stock
  if (state.stock.length > 0 && canDealSpiderStockRow(state).allowed) {
    hints.push({
      dealFromStock: true,
      score: 35,
      reasonDe: 'Neue Reihe (10 Karten) vom Nachziehstapel austeilen',
    });
  }

  hints.sort((a, b) => b.score - a.score);
  return hints;
}

/**
 * Smart Quick-Move for Double-Click / Right-Click in Spider Solitaire:
 * Prioritizes:
 * 1. Same-suit parent card on another column
 * 2. Any valid rank+1 parent card on another column
 * 3. Empty tableau column
 */
export function findBestSpiderQuickMove(
  state: SpiderGameState,
  from: SpiderLocation
): SpiderMoveAction | null {
  const movingCards = getSpiderMovableCards(state, from);
  if (!movingCards || movingCards.length === 0) return null;

  const topMovingCard = movingCards[0];

  // 1. Same-suit build on non-empty column
  for (let dstIdx = 0; dstIdx < 10; dstIdx++) {
    if (dstIdx === from.colIndex) continue;
    const dstCol = state.tableaus[dstIdx];
    if (dstCol.faceUp.length === 0) continue;
    const bottom = dstCol.faceUp[dstCol.faceUp.length - 1];
    if (
      bottom.suit === topMovingCard.suit &&
      canStackOnSpiderTableau(bottom, topMovingCard)
    ) {
      return validateSpiderMove(state, from, { colIndex: dstIdx });
    }
  }

  // 2. Any-suit build on non-empty column
  for (let dstIdx = 0; dstIdx < 10; dstIdx++) {
    if (dstIdx === from.colIndex) continue;
    const dstCol = state.tableaus[dstIdx];
    if (dstCol.faceUp.length === 0) continue;
    const bottom = dstCol.faceUp[dstCol.faceUp.length - 1];
    if (canStackOnSpiderTableau(bottom, topMovingCard)) {
      return validateSpiderMove(state, from, { colIndex: dstIdx });
    }
  }

  // 3. Empty tableau column
  for (let dstIdx = 0; dstIdx < 10; dstIdx++) {
    if (dstIdx === from.colIndex) continue;
    const dstCol = state.tableaus[dstIdx];
    if (dstCol.faceUp.length === 0 && dstCol.faceDown.length === 0) {
      return validateSpiderMove(state, from, { colIndex: dstIdx });
    }
  }

  return null;
}

