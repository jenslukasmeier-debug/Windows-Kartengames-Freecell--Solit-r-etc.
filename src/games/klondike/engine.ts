import {
  canStackOnTableau,
  createStandardDeck,
  getFoundationIndexForSuit,
  MicrosoftRandom,
} from '../freecell/deck';
import {
  Card,
  getCardDisplayName,
  Rank,
  SUIT_METADATA,
} from '../freecell/types';
import {
  KlondikeDrawMode,
  KlondikeGameState,
  KlondikeHint,
  KlondikeLocation,
  KlondikeMoveAction,
  KlondikeSnapshot,
  KlondikeTableauColumn,
} from './types';

/**
 * Clones the Klondike board state for immutable history / Undo support
 */
export function cloneKlondikeSnapshot(state: {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableaus: KlondikeTableauColumn[];
  moveCount: number;
}): KlondikeSnapshot {
  return {
    stock: [...state.stock],
    waste: [...state.waste],
    foundations: state.foundations.map((f) => [...f]),
    tableaus: state.tableaus.map((col) => ({
      faceDown: [...col.faceDown],
      faceUp: [...col.faceUp],
    })),
    moveCount: state.moveCount,
  };
}

/**
 * Generates a deterministic Klondike deal from a gameNumber (Seed):
 * - 7 Tableau columns: Column i (0..6) has i face-down cards and 1 face-up card (total 28 cards)
 * - Remaining 24 cards form the Stock pile
 */
export function createInitialKlondikeState(
  gameNumber: number,
  drawMode: KlondikeDrawMode = 1
): KlondikeGameState {
  const sanitizedSeed = Math.max(1, Math.min(9999999, Math.floor(gameNumber)));
  const rng = new MicrosoftRandom(sanitizedSeed);
  const deck = createStandardDeck();

  // Shuffle deterministically using the same Microsoft LCG
  const shuffled: Card[] = [];
  let cardsLeft = 52;
  for (let i = 0; i < 52; i++) {
    const j = rng.next() % cardsLeft;
    shuffled.push(deck[j]);
    deck[j] = deck[cardsLeft - 1];
    cardsLeft--;
  }

  const tableaus: KlondikeTableauColumn[] = Array.from({ length: 7 }, () => ({
    faceDown: [],
    faceUp: [],
  }));

  let cursor = 0;
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row <= col; row++) {
      const card = shuffled[cursor++];
      if (row === col) {
        tableaus[col].faceUp.push(card);
      } else {
        tableaus[col].faceDown.push(card);
      }
    }
  }

  const stock = shuffled.slice(cursor); // 24 remaining cards

  return {
    gameNumber: sanitizedSeed,
    drawMode,
    stock,
    waste: [],
    foundations: [[], [], [], []],
    tableaus,
    moveCount: 0,
    history: [],
    isWon: false,
  };
}

/**
 * Draws 1 or 3 cards from the Stock pile to the Waste pile,
 * or recycles the Waste pile back into the Stock pile if Stock is empty.
 */
export function drawOrRecycleStock(state: KlondikeGameState): KlondikeGameState {
  if (state.stock.length === 0 && state.waste.length === 0) {
    return state;
  }

  const snapshot = cloneKlondikeSnapshot(state);
  const next = cloneKlondikeSnapshot(state);

  if (next.stock.length > 0) {
    const count = Math.min(state.drawMode, next.stock.length);
    const drawn = next.stock.splice(0, count);
    next.waste.push(...drawn);
  } else {
    // Recycle waste back to stock in original order
    next.stock = [...next.waste];
    next.waste = [];
  }

  return {
    ...state,
    stock: next.stock,
    waste: next.waste,
    moveCount: state.moveCount + 1,
    history: [...state.history, snapshot],
  };
}

/**
 * Checks if a card can be placed on a Klondike Foundation pile
 */
export function canMoveToKlondikeFoundation(
  card: Card,
  foundationPile: Card[],
  foundationIndex: number
): boolean {
  const expectedIndex = getFoundationIndexForSuit(card.suit);
  if (foundationIndex !== expectedIndex) return false;

  if (foundationPile.length === 0) {
    return card.rank === 1; // Ace
  }

  const top = foundationPile[foundationPile.length - 1];
  return top.suit === card.suit && card.rank === ((top.rank + 1) as Rank);
}

/**
 * Returns the movable card(s) from a Klondike location
 */
export function getKlondikeMovableCards(
  state: KlondikeGameState,
  from: KlondikeLocation
): Card[] | null {
  if (from.pile === 'waste') {
    if (state.waste.length === 0) return null;
    return [state.waste[state.waste.length - 1]];
  }

  if (from.pile === 'foundation') {
    const pile = state.foundations[from.index];
    if (!pile || pile.length === 0) return null;
    return [pile[pile.length - 1]];
  }

  if (from.pile === 'tableau') {
    const col = state.tableaus[from.index];
    if (!col || col.faceUp.length === 0) return null;
    const idx =
      from.faceUpIndex !== undefined ? from.faceUpIndex : col.faceUp.length - 1;
    if (idx < 0 || idx >= col.faceUp.length) return null;
    return col.faceUp.slice(idx);
  }

  return null;
}

/**
 * Validates a move in Klondike Solitaire:
 * - Empty Tableau columns ONLY accept a King (rank 13) or a sequence starting with a King!
 * - Non-empty Tableau columns accept alternating color and descending rank.
 * - Foundations accept single cards ascending Ace -> King by suit.
 */
export function validateKlondikeMove(
  state: KlondikeGameState,
  from: KlondikeLocation,
  to: KlondikeLocation
): KlondikeMoveAction | null {
  if (from.pile === to.pile && from.index === to.index) {
    return null;
  }

  const movingCards = getKlondikeMovableCards(state, from);
  if (!movingCards || movingCards.length === 0) {
    return null;
  }

  // Target: Foundation (only single card)
  if (to.pile === 'foundation') {
    if (movingCards.length !== 1) return null;
    const card = movingCards[0];
    if (!canMoveToKlondikeFoundation(card, state.foundations[to.index], to.index)) {
      return null;
    }
    return { from, to, cards: movingCards };
  }

  // Target: Tableau column
  if (to.pile === 'tableau') {
    const dstCol = state.tableaus[to.index];
    const topMovingCard = movingCards[0];

    // If the column is completely empty (no faceDown and no faceUp cards), only a King can be placed!
    if (dstCol.faceUp.length === 0 && dstCol.faceDown.length === 0) {
      if (topMovingCard.rank === 13) {
        return { from, to, cards: movingCards };
      }
      return null;
    }

    if (dstCol.faceUp.length > 0) {
      const targetBottomCard = dstCol.faceUp[dstCol.faceUp.length - 1];
      if (canStackOnTableau(targetBottomCard, topMovingCard)) {
        return { from, to, cards: movingCards };
      }
    }

    return null;
  }

  return null;
}

/**
 * Executes a validated Klondike move and automatically flips a newly exposed face-down tableau card!
 */
export function executeKlondikeMove(
  state: KlondikeGameState,
  move: KlondikeMoveAction
): KlondikeGameState {
  const snapshot = cloneKlondikeSnapshot(state);
  const next = cloneKlondikeSnapshot(state);

  // 1. Remove from source
  if (move.from.pile === 'waste') {
    next.waste.pop();
  } else if (move.from.pile === 'foundation') {
    next.foundations[move.from.index].pop();
  } else if (move.from.pile === 'tableau') {
    const srcCol = next.tableaus[move.from.index];
    srcCol.faceUp = srcCol.faceUp.slice(
      0,
      srcCol.faceUp.length - move.cards.length
    );
    // Auto-flip top face-down card if faceUp is now empty!
    if (srcCol.faceUp.length === 0 && srcCol.faceDown.length > 0) {
      const flipped = srcCol.faceDown.pop()!;
      srcCol.faceUp.push(flipped);
    }
  }

  // 2. Add to destination
  if (move.to.pile === 'foundation') {
    next.foundations[move.to.index].push(move.cards[0]);
  } else if (move.to.pile === 'tableau') {
    next.tableaus[move.to.index].faceUp.push(...move.cards);
  }

  const totalFoundationCards = next.foundations.reduce(
    (sum, p) => sum + p.length,
    0
  );
  const isWon = totalFoundationCards === 52;

  return {
    ...state,
    stock: next.stock,
    waste: next.waste,
    foundations: next.foundations,
    tableaus: next.tableaus,
    moveCount: state.moveCount + 1,
    history: [...state.history, snapshot],
    isWon,
  };
}

/**
 * Checks if a card is safe to automatically move to its Foundation pile
 */
export function isSafeKlondikeFoundationMove(
  state: KlondikeGameState,
  card: Card
): boolean {
  const fIdx = getFoundationIndexForSuit(card.suit);
  if (!canMoveToKlondikeFoundation(card, state.foundations[fIdx], fIdx)) {
    return false;
  }

  if (card.rank <= 2) return true;

  const oppositeSuits =
    card.color === 'red'
      ? (['clubs', 'spades'] as const)
      : (['hearts', 'diamonds'] as const);

  const minOppositeRank = Math.min(
    ...oppositeSuits.map((suit) => {
      const idx = getFoundationIndexForSuit(suit);
      const pile = state.foundations[idx];
      return pile.length > 0 ? pile[pile.length - 1].rank : 0;
    })
  );

  return minOppositeRank >= card.rank - 1;
}

/**
 * Finds the next safe auto-foundation move in Klondike
 */
export function findNextSafeKlondikeAutoMove(
  state: KlondikeGameState
): KlondikeMoveAction | null {
  // Check top of Waste
  if (state.waste.length > 0) {
    const card = state.waste[state.waste.length - 1];
    if (isSafeKlondikeFoundationMove(state, card)) {
      return {
        from: { pile: 'waste', index: 0 },
        to: { pile: 'foundation', index: getFoundationIndexForSuit(card.suit) },
        cards: [card],
      };
    }
  }

  // Check bottom of each Tableau column
  for (let colIdx = 0; colIdx < 7; colIdx++) {
    const col = state.tableaus[colIdx];
    if (col.faceUp.length === 0) continue;
    const card = col.faceUp[col.faceUp.length - 1];
    if (isSafeKlondikeFoundationMove(state, card)) {
      return {
        from: {
          pile: 'tableau',
          index: colIdx,
          faceUpIndex: col.faceUp.length - 1,
        },
        to: { pile: 'foundation', index: getFoundationIndexForSuit(card.suit) },
        cards: [card],
      };
    }
  }

  return null;
}

/**
 * Checks if the Klondike board can be trivially auto-completed
 * (Stock and Waste are empty, and all face-down cards in all 7 tableaus have been flipped!)
 */
export function isKlondikeAutoCompletable(state: KlondikeGameState): boolean {
  if (state.isWon) return false;
  if (state.stock.length > 0 || state.waste.length > 0) return false;
  return state.tableaus.every((col) => col.faceDown.length === 0);
}

/**
 * Finds any valid foundation move (for Auto-Complete cascade)
 */
export function findNextAnyKlondikeFoundationMove(
  state: KlondikeGameState
): KlondikeMoveAction | null {
  if (state.waste.length > 0) {
    const card = state.waste[state.waste.length - 1];
    const fIdx = getFoundationIndexForSuit(card.suit);
    if (canMoveToKlondikeFoundation(card, state.foundations[fIdx], fIdx)) {
      return {
        from: { pile: 'waste', index: 0 },
        to: { pile: 'foundation', index: fIdx },
        cards: [card],
      };
    }
  }

  for (let colIdx = 0; colIdx < 7; colIdx++) {
    const col = state.tableaus[colIdx];
    if (col.faceUp.length === 0) continue;
    const card = col.faceUp[col.faceUp.length - 1];
    const fIdx = getFoundationIndexForSuit(card.suit);
    if (canMoveToKlondikeFoundation(card, state.foundations[fIdx], fIdx)) {
      return {
        from: {
          pile: 'tableau',
          index: colIdx,
          faceUpIndex: col.faceUp.length - 1,
        },
        to: { pile: 'foundation', index: fIdx },
        cards: [card],
      };
    }
  }

  return null;
}

/**
 * Generates ranked Hints for Klondike Solitaire
 */
export function getAllKlondikeHints(state: KlondikeGameState): KlondikeHint[] {
  const hints: KlondikeHint[] = [];

  // 1. Waste to Foundation
  if (state.waste.length > 0) {
    const card = state.waste[state.waste.length - 1];
    const fIdx = getFoundationIndexForSuit(card.suit);
    const move = validateKlondikeMove(
      state,
      { pile: 'waste', index: 0 },
      { pile: 'foundation', index: fIdx }
    );
    if (move) {
      hints.push({
        move,
        score: 115,
        reasonDe: `${getCardDisplayName(card)} vom Nachziehstapel auf den ${SUIT_METADATA[card.suit].nameDe}-Ablagestapel legen`,
      });
    }
  }

  // 2. Tableau to Foundation
  for (let colIdx = 0; colIdx < 7; colIdx++) {
    const col = state.tableaus[colIdx];
    if (col.faceUp.length === 0) continue;
    const card = col.faceUp[col.faceUp.length - 1];
    const fIdx = getFoundationIndexForSuit(card.suit);
    const move = validateKlondikeMove(
      state,
      { pile: 'tableau', index: colIdx, faceUpIndex: col.faceUp.length - 1 },
      { pile: 'foundation', index: fIdx }
    );
    if (move) {
      const revealsFaceDown = col.faceUp.length === 1 && col.faceDown.length > 0;
      hints.push({
        move,
        score: revealsFaceDown ? 125 : 105,
        reasonDe: `${getCardDisplayName(card)} auf den ${SUIT_METADATA[card.suit].nameDe}-Ablagestapel legen`,
      });
    }
  }

  // 3. Tableau to Tableau (especially moves that uncover a face-down card or free an empty column for a King)
  for (let srcIdx = 0; srcIdx < 7; srcIdx++) {
    const srcCol = state.tableaus[srcIdx];
    if (srcCol.faceUp.length === 0) continue;

    // Usually in Klondike we want to move the entire faceUp run (faceUpIndex = 0) to uncover a faceDown card
    const topCard = srcCol.faceUp[0];
    const uncoversFaceDown = srcCol.faceDown.length > 0;

    for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
      if (srcIdx === dstIdx) continue;
      const dstCol = state.tableaus[dstIdx];
      const isDstEmpty =
        dstCol.faceUp.length === 0 && dstCol.faceDown.length === 0;

      // Don't move a King from an already empty base to another empty column
      if (isDstEmpty && srcCol.faceDown.length === 0) continue;

      const move = validateKlondikeMove(
        state,
        { pile: 'tableau', index: srcIdx, faceUpIndex: 0 },
        { pile: 'tableau', index: dstIdx }
      );

      if (move) {
        const score = uncoversFaceDown ? 100 : isDstEmpty ? 75 : 55;
        const targetDesc = isDstEmpty
          ? `freie Spalte ${dstIdx + 1}`
          : getCardDisplayName(dstCol.faceUp[dstCol.faceUp.length - 1]);

        hints.push({
          move,
          score,
          reasonDe: `${getCardDisplayName(topCard)}${
            move.cards.length > 1 ? ` (+${move.cards.length - 1})` : ''
          } auf ${targetDesc} bewegen`,
        });
      }
    }
  }

  // 4. Waste to Tableau
  if (state.waste.length > 0) {
    const card = state.waste[state.waste.length - 1];
    for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
      const dstCol = state.tableaus[dstIdx];
      const isDstEmpty =
        dstCol.faceUp.length === 0 && dstCol.faceDown.length === 0;
      const move = validateKlondikeMove(
        state,
        { pile: 'waste', index: 0 },
        { pile: 'tableau', index: dstIdx }
      );
      if (move) {
        const targetDesc = isDstEmpty
          ? `freie Spalte ${dstIdx + 1}`
          : getCardDisplayName(dstCol.faceUp[dstCol.faceUp.length - 1]);
        hints.push({
          move,
          score: 85,
          reasonDe: `${getCardDisplayName(card)} vom Nachziehstapel auf ${targetDesc} spielen`,
        });
      }
    }
  }

  // 5. Fallback: Draw from Stock pile
  if (state.stock.length > 0 || state.waste.length > 0) {
    hints.push({
      drawFromStock: true,
      score: 30,
      reasonDe:
        state.stock.length > 0
          ? 'Neue Karte vom Nachziehstapel (oben links) aufdecken'
          : 'Nachziehstapel neu umdrehen',
    });
  }

  hints.sort((a, b) => b.score - a.score);
  return hints;
}

/**
 * Quick Move for Double-Click / Right-Click in Klondike
 */
export function findBestKlondikeQuickMove(
  state: KlondikeGameState,
  from: KlondikeLocation
): KlondikeMoveAction | null {
  const moving = getKlondikeMovableCards(state, from);
  if (!moving || moving.length === 0) return null;

  // 1. If single card, try Foundation first
  if (moving.length === 1) {
    const card = moving[0];
    const fIdx = getFoundationIndexForSuit(card.suit);
    const fMove = validateKlondikeMove(state, from, {
      pile: 'foundation',
      index: fIdx,
    });
    if (fMove) return fMove;
  }

  // 2. Try non-empty Tableau columns first
  for (let colIdx = 0; colIdx < 7; colIdx++) {
    if (from.pile === 'tableau' && from.index === colIdx) continue;
    if (state.tableaus[colIdx].faceUp.length === 0) continue;
    const tMove = validateKlondikeMove(state, from, {
      pile: 'tableau',
      index: colIdx,
    });
    if (tMove) return tMove;
  }

  // 3. Try empty Tableau column (if King)
  for (let colIdx = 0; colIdx < 7; colIdx++) {
    if (from.pile === 'tableau' && from.index === colIdx) continue;
    if (
      state.tableaus[colIdx].faceUp.length === 0 &&
      state.tableaus[colIdx].faceDown.length === 0
    ) {
      const kMove = validateKlondikeMove(state, from, {
        pile: 'tableau',
        index: colIdx,
      });
      if (kMove) return kMove;
    }
  }

  return null;
}

