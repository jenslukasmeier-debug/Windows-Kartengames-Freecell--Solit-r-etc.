import { canStackOnTableau, dealFreeCellGame, getFoundationIndexForSuit } from './deck';
import {
  Card,
  CardLocation,
  FreeCellGameState,
  FreeCellSnapshot,
  getCardDisplayName,
  HintSuggestion,
  MoveAction,
  Rank,
  SUIT_METADATA,
} from './types';

/**
 * Deep clones the board arrays for immutable state updates and undo history
 */
export function cloneBoardState(state: {
  tableaus: Card[][];
  freeCells: (Card | null)[];
  foundations: Card[][];
  moveCount: number;
}): FreeCellSnapshot {
  return {
    tableaus: state.tableaus.map((col) => [...col]),
    freeCells: [...state.freeCells],
    foundations: state.foundations.map((pile) => [...pile]),
    moveCount: state.moveCount,
  };
}

/**
 * Creates a fresh FreeCell game state from a game number (seed)
 */
export function createInitialGameState(gameNumber: number): FreeCellGameState {
  const tableaus = dealFreeCellGame(gameNumber);
  const freeCells: (Card | null)[] = [null, null, null, null];
  const foundations: Card[][] = [[], [], [], []];

  const initialState: FreeCellGameState = {
    gameNumber,
    tableaus,
    freeCells,
    foundations,
    moveCount: 0,
    history: [],
    isWon: false,
    isDeadlock: false,
  };

  initialState.isDeadlock = !hasAnyValidMove(initialState);
  return initialState;
}

/**
 * Checks if a subset of cards at the bottom of a tableau column forms a valid
 * alternating-color descending sequence.
 */
export function isValidTableauRun(cards: Card[]): boolean {
  if (cards.length === 0) return false;
  for (let i = 0; i < cards.length - 1; i++) {
    if (!canStackOnTableau(cards[i], cards[i + 1])) {
      return false;
    }
  }
  return true;
}

/**
 * Computes the maximum number of cards that can be moved simultaneously ("Supermove")
 * Formula: (1 + emptyFreeCells) * 2^(emptyTableauColumns)
 * Note: If the destination itself is an empty tableau column, that column cannot be used
 * as an intermediate storage column, so emptyTableauColumns is reduced by 1.
 */
export function getMaxMovableCards(
  state: Pick<FreeCellGameState, 'tableaus' | 'freeCells'>,
  targetIsEmptyTableau: boolean
): number {
  const emptyFreeCells = state.freeCells.filter((c) => c === null).length;
  let emptyTableaus = state.tableaus.filter((col) => col.length === 0).length;

  if (targetIsEmptyTableau && emptyTableaus > 0) {
    emptyTableaus -= 1;
  }

  return (1 + emptyFreeCells) * Math.pow(2, emptyTableaus);
}

/**
 * Checks if a single card can be placed onto a specific foundation pile (or its suit's foundation)
 */
export function canMoveToFoundation(
  card: Card,
  foundationPile: Card[],
  foundationIndex: number
): boolean {
  const expectedIndex = getFoundationIndexForSuit(card.suit);
  if (foundationIndex !== expectedIndex) {
    return false;
  }

  if (foundationPile.length === 0) {
    return card.rank === 1; // Ace
  }

  const topCard = foundationPile[foundationPile.length - 1];
  return topCard.suit === card.suit && card.rank === ((topCard.rank + 1) as Rank);
}

/**
 * Extracts the card(s) to be moved from a source location.
 * Returns null if the source cannot initiate a move.
 */
export function getMovableCardsFromLocation(
  state: FreeCellGameState,
  from: CardLocation
): Card[] | null {
  if (from.pile === 'freecell') {
    const card = state.freeCells[from.index];
    return card ? [card] : null;
  }

  if (from.pile === 'foundation') {
    // Standard modern FreeCell does not require pulling back from foundations,
    // and keeping foundations locked prevents cyclic infinite hint loops.
    return null;
  }

  if (from.pile === 'tableau') {
    const column = state.tableaus[from.index];
    if (!column || column.length === 0) return null;

    const startIdx = from.cardIndex !== undefined ? from.cardIndex : column.length - 1;
    if (startIdx < 0 || startIdx >= column.length) return null;

    const slice = column.slice(startIdx);
    if (!isValidTableauRun(slice)) return null;

    return slice;
  }

  return null;
}

/**
 * Validates whether a move from `from` to `to` is legal according to official FreeCell rules.
 */
export function validateMove(
  state: FreeCellGameState,
  from: CardLocation,
  to: CardLocation
): MoveAction | null {
  if (from.pile === to.pile && from.index === to.index) {
    return null;
  }

  const movingCards = getMovableCardsFromLocation(state, from);
  if (!movingCards || movingCards.length === 0) {
    return null;
  }

  // 1. Target: FreeCell (only single card, only if empty)
  if (to.pile === 'freecell') {
    if (movingCards.length !== 1) return null;
    if (state.freeCells[to.index] !== null) return null;

    return { from, to, cards: movingCards };
  }

  // 2. Target: Foundation / Home Cell (only single card)
  if (to.pile === 'foundation') {
    if (movingCards.length !== 1) return null;
    const card = movingCards[0];
    const foundationPile = state.foundations[to.index];
    if (!canMoveToFoundation(card, foundationPile, to.index)) {
      return null;
    }

    return { from, to, cards: movingCards };
  }

  // 3. Target: Tableau column (single card or valid supermove sequence)
  if (to.pile === 'tableau') {
    const targetCol = state.tableaus[to.index];
    const isTargetEmpty = targetCol.length === 0;
    const maxAllowed = getMaxMovableCards(state, isTargetEmpty);

    if (movingCards.length > maxAllowed) {
      return null;
    }

    if (isTargetEmpty) {
      return { from, to, cards: movingCards };
    }

    const targetBottomCard = targetCol[targetCol.length - 1];
    const movingTopCard = movingCards[0];

    if (canStackOnTableau(targetBottomCard, movingTopCard)) {
      return { from, to, cards: movingCards };
    }

    return null;
  }

  return null;
}

/**
 * Executes a validated move and returns the new immutable FreeCellGameState.
 */
export function executeMove(state: FreeCellGameState, move: MoveAction): FreeCellGameState {
  const snapshot = cloneBoardState(state);
  const next = cloneBoardState(state);

  // Remove cards from source
  if (move.from.pile === 'freecell') {
    next.freeCells[move.from.index] = null;
  } else if (move.from.pile === 'tableau') {
    const col = next.tableaus[move.from.index];
    next.tableaus[move.from.index] = col.slice(0, col.length - move.cards.length);
  }

  // Add cards to target
  if (move.to.pile === 'freecell') {
    next.freeCells[move.to.index] = move.cards[0];
  } else if (move.to.pile === 'foundation') {
    next.foundations[move.to.index].push(move.cards[0]);
  } else if (move.to.pile === 'tableau') {
    next.tableaus[move.to.index].push(...move.cards);
  }

  const totalFoundationCards = next.foundations.reduce((sum, pile) => sum + pile.length, 0);
  const isWon = totalFoundationCards === 52;

  const updatedState: FreeCellGameState = {
    gameNumber: state.gameNumber,
    tableaus: next.tableaus,
    freeCells: next.freeCells,
    foundations: next.foundations,
    moveCount: state.moveCount + 1,
    history: [...state.history, snapshot],
    isWon,
    isDeadlock: false,
  };

  if (!isWon) {
    updatedState.isDeadlock = !hasAnyValidMove(updatedState);
  }

  return updatedState;
}

/**
 * Checks whether a card is "safe" to automatically move to its Home Cell (Foundation).
 * A card is safe to auto-promote if:
 * - It is an Ace (rank 1) or a 2 (rank 2), OR
 * - Both opposite-color foundations have already reached at least (card.rank - 1).
 */
export function isSafeFoundationMove(state: FreeCellGameState, card: Card): boolean {
  const targetFoundationIdx = getFoundationIndexForSuit(card.suit);
  const targetPile = state.foundations[targetFoundationIdx];

  if (!canMoveToFoundation(card, targetPile, targetFoundationIdx)) {
    return false;
  }

  if (card.rank <= 2) {
    return true;
  }

  const oppositeSuits =
    card.color === 'red' ? (['clubs', 'spades'] as const) : (['hearts', 'diamonds'] as const);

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
 * Finds the next safe automatic move to a foundation cell (if any).
 */
export function findNextSafeAutoFoundationMove(state: FreeCellGameState): MoveAction | null {
  // Check FreeCells first
  for (let i = 0; i < 4; i++) {
    const card = state.freeCells[i];
    if (card && isSafeFoundationMove(state, card)) {
      const targetIdx = getFoundationIndexForSuit(card.suit);
      return {
        from: { pile: 'freecell', index: i },
        to: { pile: 'foundation', index: targetIdx },
        cards: [card],
        isAutoMove: true,
      };
    }
  }

  // Check bottom cards of each Tableau column
  for (let colIdx = 0; colIdx < 8; colIdx++) {
    const col = state.tableaus[colIdx];
    if (col.length === 0) continue;
    const card = col[col.length - 1];
    if (isSafeFoundationMove(state, card)) {
      const targetIdx = getFoundationIndexForSuit(card.suit);
      return {
        from: { pile: 'tableau', index: colIdx, cardIndex: col.length - 1 },
        to: { pile: 'foundation', index: targetIdx },
        cards: [card],
        isAutoMove: true,
      };
    }
  }

  return null;
}

/**
 * Checks if the entire board is solved / trivially auto-completable
 * (all remaining tableau columns are strictly descending in rank)
 */
export function isTriviallyAutoCompletable(state: FreeCellGameState): boolean {
  if (state.isWon) return false;

  for (const col of state.tableaus) {
    for (let i = 0; i < col.length - 1; i++) {
      if (col[i].rank < col[i + 1].rank) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Finds any valid move to foundation (used when the player triggers "Auto-Complete" or double-clicks)
 */
export function findNextAnyFoundationMove(state: FreeCellGameState): MoveAction | null {
  for (let i = 0; i < 4; i++) {
    const card = state.freeCells[i];
    if (!card) continue;
    const targetIdx = getFoundationIndexForSuit(card.suit);
    if (canMoveToFoundation(card, state.foundations[targetIdx], targetIdx)) {
      return {
        from: { pile: 'freecell', index: i },
        to: { pile: 'foundation', index: targetIdx },
        cards: [card],
        isAutoMove: true,
      };
    }
  }

  for (let colIdx = 0; colIdx < 8; colIdx++) {
    const col = state.tableaus[colIdx];
    if (col.length === 0) continue;
    const card = col[col.length - 1];
    const targetIdx = getFoundationIndexForSuit(card.suit);
    if (canMoveToFoundation(card, state.foundations[targetIdx], targetIdx)) {
      return {
        from: { pile: 'tableau', index: colIdx, cardIndex: col.length - 1 },
        to: { pile: 'foundation', index: targetIdx },
        cards: [card],
        isAutoMove: true,
      };
    }
  }

  return null;
}

/**
 * Phase 3: Hint System & Deadlock Detection
 * Generates all valid moves and ranks them heuristically so the Hint system suggests smart plays.
 */
export function getAllRankedHints(state: FreeCellGameState): HintSuggestion[] {
  const suggestions: HintSuggestion[] = [];

  // 1. Moves to Foundation (Highest Priority)
  for (let i = 0; i < 4; i++) {
    const card = state.freeCells[i];
    if (!card) continue;
    const fIdx = getFoundationIndexForSuit(card.suit);
    const move = validateMove(
      state,
      { pile: 'freecell', index: i },
      { pile: 'foundation', index: fIdx }
    );
    if (move) {
      suggestions.push({
        move,
        score: 120,
        reasonDe: `${getCardDisplayName(card)} auf den ${SUIT_METADATA[card.suit].nameDe}-Ablagestapel legen`,
      });
    }
  }

  for (let colIdx = 0; colIdx < 8; colIdx++) {
    const col = state.tableaus[colIdx];
    if (col.length === 0) continue;
    const card = col[col.length - 1];
    const fIdx = getFoundationIndexForSuit(card.suit);
    const move = validateMove(
      state,
      { pile: 'tableau', index: colIdx, cardIndex: col.length - 1 },
      { pile: 'foundation', index: fIdx }
    );
    if (move) {
      suggestions.push({
        move,
        score: 115,
        reasonDe: `${getCardDisplayName(card)} auf den ${SUIT_METADATA[card.suit].nameDe}-Ablagestapel spielen`,
      });
    }
  }

  // 2. Moves from FreeCells onto Tableau columns (Frees up a FreeCell!)
  for (let i = 0; i < 4; i++) {
    const card = state.freeCells[i];
    if (!card) continue;
    for (let targetCol = 0; targetCol < 8; targetCol++) {
      const move = validateMove(
        state,
        { pile: 'freecell', index: i },
        { pile: 'tableau', index: targetCol }
      );
      if (move) {
        const isTargetEmpty = state.tableaus[targetCol].length === 0;
        const score = isTargetEmpty ? (card.rank === 13 ? 75 : 40) : 95;
        const targetDesc = isTargetEmpty
          ? `leere Spalte ${targetCol + 1}`
          : getCardDisplayName(state.tableaus[targetCol][state.tableaus[targetCol].length - 1]);
        suggestions.push({
          move,
          score,
          reasonDe: `${getCardDisplayName(card)} aus FreeCell auf ${targetDesc} setzen`,
        });
      }
    }
  }

  // 3. Moves between Tableau columns (Single cards & Supermove stacks)
  for (let srcCol = 0; srcCol < 8; srcCol++) {
    const col = state.tableaus[srcCol];
    if (col.length === 0) continue;

    // Find the highest start index of a valid run at the bottom of srcCol
    let runStart = col.length - 1;
    while (runStart > 0 && canStackOnTableau(col[runStart - 1], col[runStart])) {
      runStart--;
    }

    for (let cardIdx = runStart; cardIdx < col.length; cardIdx++) {
      const topMovingCard = col[cardIdx];
      const isMovingEntireColumn = cardIdx === 0;
      const exposesNewCard = cardIdx > 0 && !canStackOnTableau(col[cardIdx - 1], topMovingCard);

      for (let dstCol = 0; dstCol < 8; dstCol++) {
        if (srcCol === dstCol) continue;
        const dstCards = state.tableaus[dstCol];
        const isDstEmpty = dstCards.length === 0;

        // Avoid pointless move of an entire column to another empty column
        if (isMovingEntireColumn && isDstEmpty) continue;

        // Avoid splitting a well-ordered sequence only to place it on an empty column unless it frees a buried card
        if (isDstEmpty && !exposesNewCard && cardIdx > runStart) continue;

        const move = validateMove(
          state,
          { pile: 'tableau', index: srcCol, cardIndex: cardIdx },
          { pile: 'tableau', index: dstCol }
        );

        if (move) {
          let score = 60;
          if (!isDstEmpty) {
            score += 25;
            if (exposesNewCard || isMovingEntireColumn) {
              score += 15;
            } else {
              // Moving from one valid parent to another identical-rank parent without exposing a card is low utility
              score -= 35;
            }
          } else {
            // Moving to an empty column
            score = topMovingCard.rank === 13 ? 70 : 45;
          }

          // Bonus if the exposed card in srcCol can immediately go to Foundation
          if (cardIdx > 0) {
            const newlyExposed = col[cardIdx - 1];
            const fIdx = getFoundationIndexForSuit(newlyExposed.suit);
            if (canMoveToFoundation(newlyExposed, state.foundations[fIdx], fIdx)) {
              score += 30;
            }
          }

          const targetDesc = isDstEmpty
            ? `leere Spalte ${dstCol + 1}`
            : getCardDisplayName(dstCards[dstCards.length - 1]);

          suggestions.push({
            move,
            score,
            reasonDe:
              move.cards.length > 1
                ? `${move.cards.length}er-Sequenz (${getCardDisplayName(topMovingCard)}) auf ${targetDesc} bewegen`
                : `${getCardDisplayName(topMovingCard)} auf ${targetDesc} legen`,
          });
        }
      }
    }
  }

  // 4. Moves from Tableau to an empty FreeCell (Fallback when direct builds aren't available)
  const firstEmptyFreeCell = state.freeCells.findIndex((c) => c === null);
  if (firstEmptyFreeCell !== -1) {
    for (let srcCol = 0; srcCol < 8; srcCol++) {
      const col = state.tableaus[srcCol];
      if (col.length === 0) continue;
      const card = col[col.length - 1];

      const move = validateMove(
        state,
        { pile: 'tableau', index: srcCol, cardIndex: col.length - 1 },
        { pile: 'freecell', index: firstEmptyFreeCell }
      );

      if (move) {
        let score = 20;
        if (col.length >= 2) {
          const underneath = col[col.length - 2];
          const fIdx = getFoundationIndexForSuit(underneath.suit);
          // Immediate foundation play underneath
          if (canMoveToFoundation(underneath, state.foundations[fIdx], fIdx)) {
            score = 88;
          } else if (underneath.rank <= 2) {
            score = 65;
          } else {
            // Check if the card underneath can be moved onto another tableau column or receive another exposed card
            for (let otherCol = 0; otherCol < 8; otherCol++) {
              if (otherCol === srcCol) continue;
              const otherCards = state.tableaus[otherCol];
              if (otherCards.length > 0) {
                const otherBottom = otherCards[otherCards.length - 1];
                if (
                  canStackOnTableau(otherBottom, underneath) ||
                  canStackOnTableau(underneath, otherBottom)
                ) {
                  score = Math.max(score, 52);
                }
              }
            }
          }
        }

        suggestions.push({
          move,
          score,
          reasonDe: `${getCardDisplayName(card)} in einer freien Zelle zwischenspeichern`,
        });
      }
    }
  }

  suggestions.sort((a, b) => b.score - a.score);
  return suggestions;
}

/**
 * Quick check for Deadlock Detection:
 * Returns true if at least one legal move exists on the board.
 */
export function hasAnyValidMove(state: FreeCellGameState): boolean {
  // If any FreeCell is empty and any tableau has a card, a move exists
  const hasEmptyFreeCell = state.freeCells.some((c) => c === null);
  const hasAnyTableauCard = state.tableaus.some((col) => col.length > 0);
  if (hasEmptyFreeCell && hasAnyTableauCard) {
    return true;
  }

  // If any Tableau column is empty and any FreeCell or multi-card Tableau has a card, a move exists
  const hasEmptyTableau = state.tableaus.some((col) => col.length === 0);
  if (hasEmptyTableau) {
    if (state.freeCells.some((c) => c !== null)) return true;
    if (state.tableaus.some((col) => col.length > 1)) return true;
  }

  // Otherwise check ranked hints (Foundation & Tableau-to-Tableau moves)
  return getAllRankedHints(state).length > 0;
}

/**
 * Smart Quick-Move (for Double-Click or Right-Click on a card):
 * Prioritizes Foundation -> Non-empty Tableau -> Empty Tableau -> Empty FreeCell
 */
export function findBestQuickMoveFrom(
  state: FreeCellGameState,
  from: CardLocation
): MoveAction | null {
  const movingCards = getMovableCardsFromLocation(state, from);
  if (!movingCards || movingCards.length === 0) return null;

  // 1. If single card, try Foundation first
  if (movingCards.length === 1) {
    const card = movingCards[0];
    const fIdx = getFoundationIndexForSuit(card.suit);
    const foundationMove = validateMove(state, from, { pile: 'foundation', index: fIdx });
    if (foundationMove) return foundationMove;
  }

  // 2. Try non-empty Tableau column
  for (let colIdx = 0; colIdx < 8; colIdx++) {
    if (from.pile === 'tableau' && from.index === colIdx) continue;
    if (state.tableaus[colIdx].length === 0) continue;
    const tabMove = validateMove(state, from, { pile: 'tableau', index: colIdx });
    if (tabMove) return tabMove;
  }

  // 3. Try empty Tableau column
  for (let colIdx = 0; colIdx < 8; colIdx++) {
    if (from.pile === 'tableau' && from.index === colIdx) continue;
    if (state.tableaus[colIdx].length !== 0) continue;
    const emptyTabMove = validateMove(state, from, { pile: 'tableau', index: colIdx });
    if (emptyTabMove) return emptyTabMove;
  }

  // 4. Try empty FreeCell (if single card and not already in a FreeCell)
  if (movingCards.length === 1 && from.pile !== 'freecell') {
    const emptyFcIdx = state.freeCells.findIndex((c) => c === null);
    if (emptyFcIdx !== -1) {
      const fcMove = validateMove(state, from, { pile: 'freecell', index: emptyFcIdx });
      if (fcMove) return fcMove;
    }
  }

  return null;
}

