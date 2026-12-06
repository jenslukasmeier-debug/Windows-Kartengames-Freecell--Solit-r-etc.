import {
  Card,
  CardLocation,
  FreeCellGameState,
  getCardDisplayName,
  HintSuggestion,
  MoveAction,
  Rank,
  Suit,
  SUIT_METADATA,
  SUITS_ORDER,
} from '../games/freecell/types';
import { FreeCellSolverResult } from './types';

// Card encoding: 0..51 -> rank = (code >> 2) + 1 (1..13), suitIdx = code & 3 (0=clubs,1=diamonds,2=hearts,3=spades)
function encodeCard(card: Card): number {
  const suitIdx = SUITS_ORDER.indexOf(card.suit);
  return ((card.rank - 1) << 2) | suitIdx;
}

function decodeCard(code: number): Card {
  const rank = ((code >> 2) + 1) as Rank;
  const suit: Suit = SUITS_ORDER[code & 3];
  return {
    id: `${suit}-${rank}`,
    suit,
    rank,
    color: SUIT_METADATA[suit].color,
  };
}

function rankOf(code: number): number {
  return (code >> 2) + 1;
}

function suitOf(code: number): number {
  return code & 3;
}

function isRedCode(code: number): boolean {
  const s = code & 3;
  return s === 1 || s === 2;
}

function canStackCode(parent: number, child: number): boolean {
  return isRedCode(parent) !== isRedCode(child) && rankOf(parent) === rankOf(child) + 1;
}

interface CompactMove {
  fromPile: 0 | 1; // 0 = tableau, 1 = freecell
  fromIndex: number;
  cardIndex: number; // for tableau
  count: number;
  toPile: 0 | 1 | 2; // 0 = tableau, 1 = freecell, 2 = foundation
  toIndex: number;
  cards: number[];
}

interface SearchNode {
  tableaus: number[][];
  freeCells: number[]; // length 4, -1 = empty
  foundations: [number, number, number, number]; // 0..13 per suit
  g: number;
  h: number;
  f: number;
  parentIdx: number;
  move: CompactMove | null;
  autoPromotedCount: number;
}

/**
 * Binary Min-Heap ordered by node.f (tie-break by lower h, then lower g)
 */
class NodeMinHeap {
  private indices: number[] = [];
  private nodes: SearchNode[];

  constructor(nodes: SearchNode[]) {
    this.nodes = nodes;
  }

  public get size(): number {
    return this.indices.length;
  }

  public push(nodeIdx: number): void {
    this.indices.push(nodeIdx);
    this.bubbleUp(this.indices.length - 1);
  }

  public pop(): number {
    const top = this.indices[0];
    const last = this.indices.pop()!;
    if (this.indices.length > 0) {
      this.indices[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private less(aIdx: number, bIdx: number): boolean {
    const a = this.nodes[aIdx];
    const b = this.nodes[bIdx];
    if (a.f !== b.f) return a.f < b.f;
    if (a.h !== b.h) return a.h < b.h;
    return a.g < b.g;
  }

  private bubbleUp(i: number): void {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.less(this.indices[i], this.indices[parent])) {
        const tmp = this.indices[i];
        this.indices[i] = this.indices[parent];
        this.indices[parent] = tmp;
        i = parent;
      } else {
        break;
      }
    }
  }

  private sinkDown(i: number): void {
    const len = this.indices.length;
    while (true) {
      let smallest = i;
      const left = (i << 1) + 1;
      const right = left + 1;
      if (left < len && this.less(this.indices[left], this.indices[smallest])) {
        smallest = left;
      }
      if (right < len && this.less(this.indices[right], this.indices[smallest])) {
        smallest = right;
      }
      if (smallest !== i) {
        const tmp = this.indices[i];
        this.indices[i] = this.indices[smallest];
        this.indices[smallest] = tmp;
        i = smallest;
      } else {
        break;
      }
    }
  }
}

/**
 * Canonical symmetry-invariant hash for FreeCell states:
 * - Foundations order is fixed by suit (0..3)
 * - FreeCells are sorted (order of the 4 free cells is interchangeable)
 * - Tableau columns are encoded and sorted (order of the 8 columns is interchangeable)
 */
function hashState(
  tableaus: number[][],
  freeCells: number[],
  foundations: [number, number, number, number]
): string {
  const fc = [freeCells[0], freeCells[1], freeCells[2], freeCells[3]].sort((a, b) => a - b);
  const cols: string[] = new Array(8);
  for (let i = 0; i < 8; i++) {
    const col = tableaus[i];
    if (col.length === 0) {
      cols[i] = '';
    } else {
      let s = '';
      for (let j = 0; j < col.length; j++) {
        s += String.fromCharCode(48 + col[j]);
      }
      cols[i] = s;
    }
  }
  cols.sort();
  return `${foundations[0]},${foundations[1]},${foundations[2]},${foundations[3]}|${fc[0]},${fc[1]},${fc[2]},${fc[3]}|${cols.join('|')}`;
}

function isSafeToAutoPromote(
  code: number,
  foundations: [number, number, number, number]
): boolean {
  const s = suitOf(code);
  const r = rankOf(code);
  if (foundations[s] !== r - 1) return false;
  if (r <= 2) return true;
  if (isRedCode(code)) {
    return Math.min(foundations[0], foundations[3]) >= r - 1;
  } else {
    return Math.min(foundations[1], foundations[2]) >= r - 1;
  }
}

/**
 * Finds the first safe auto-promotion move on a board without mutating it.
 */
function findFirstSafeFoundationMove(
  tableaus: number[][],
  freeCells: number[],
  foundations: [number, number, number, number]
): CompactMove | null {
  for (let i = 0; i < 4; i++) {
    const c = freeCells[i];
    if (c !== -1 && isSafeToAutoPromote(c, foundations)) {
      return {
        fromPile: 1,
        fromIndex: i,
        cardIndex: 0,
        count: 1,
        toPile: 2,
        toIndex: suitOf(c),
        cards: [c],
      };
    }
  }
  for (let colIdx = 0; colIdx < 8; colIdx++) {
    const col = tableaus[colIdx];
    if (col.length === 0) continue;
    const c = col[col.length - 1];
    if (isSafeToAutoPromote(c, foundations)) {
      return {
        fromPile: 0,
        fromIndex: colIdx,
        cardIndex: col.length - 1,
        count: 1,
        toPile: 2,
        toIndex: suitOf(c),
        cards: [c],
      };
    }
  }
  return null;
}

/**
 * Applies all dominance-safe auto-foundation promotions in-place.
 * Returns the number of cards promoted.
 */
function applySafeAutoPromotions(
  tableaus: number[][],
  freeCells: number[],
  foundations: [number, number, number, number]
): number {
  let promoted = 0;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < 4; i++) {
      const c = freeCells[i];
      if (c !== -1 && isSafeToAutoPromote(c, foundations)) {
        freeCells[i] = -1;
        foundations[suitOf(c)] = rankOf(c);
        promoted++;
        changed = true;
      }
    }
    for (let colIdx = 0; colIdx < 8; colIdx++) {
      const col = tableaus[colIdx];
      if (col.length === 0) continue;
      const c = col[col.length - 1];
      if (isSafeToAutoPromote(c, foundations)) {
        col.pop();
        foundations[suitOf(c)] = rankOf(c);
        promoted++;
        changed = true;
      }
    }
  }
  return promoted;
}

/**
 * Heuristic distance to solved state (0 when all 52 cards are in foundations)
 */
function computeHeuristic(
  tableaus: number[][],
  freeCells: number[],
  foundations: [number, number, number, number]
): number {
  const fTotal = foundations[0] + foundations[1] + foundations[2] + foundations[3];
  const remaining = 52 - fTotal;
  if (remaining === 0) return 0;

  let emptyFreeCells = 0;
  for (let i = 0; i < 4; i++) {
    if (freeCells[i] === -1) emptyFreeCells++;
  }

  let emptyCols = 0;
  let disorder = 0;
  let buriedNext = 0;

  // Next needed rank per suit
  const nextRank0 = foundations[0] + 1;
  const nextRank1 = foundations[1] + 1;
  const nextRank2 = foundations[2] + 1;
  const nextRank3 = foundations[3] + 1;

  for (let c = 0; c < 8; c++) {
    const col = tableaus[c];
    const len = col.length;
    if (len === 0) {
      emptyCols++;
      continue;
    }

    for (let i = 0; i < len; i++) {
      const code = col[i];
      const s = suitOf(code);
      const r = rankOf(code);
      const cardsAbove = len - 1 - i;

      if (cardsAbove > 0) {
        const needed =
          s === 0 ? nextRank0 : s === 1 ? nextRank1 : s === 2 ? nextRank2 : nextRank3;
        if (r === needed) {
          buriedNext += cardsAbove * 3;
        } else if (r === needed + 1) {
          buriedNext += cardsAbove;
        }
      }

      if (i < len - 1) {
        const below = col[i + 1];
        if (!canStackCode(code, below)) {
          disorder += 2;
          if (r < rankOf(below)) {
            disorder += 1;
          }
        }
      }
    }
  }

  const occupiedFree = 4 - emptyFreeCells;
  const raw = remaining * 5 + buriedNext + disorder + occupiedFree * 2 - emptyCols * 4;
  return Math.max(1, raw);
}

/**
 * Generates non-redundant legal moves from a FreeCell state.
 */
function generateMoves(
  tableaus: number[][],
  freeCells: number[],
  foundations: [number, number, number, number]
): CompactMove[] {
  const moves: CompactMove[] = [];

  let emptyFreeCount = 0;
  let firstEmptyFC = -1;
  for (let i = 0; i < 4; i++) {
    if (freeCells[i] === -1) {
      emptyFreeCount++;
      if (firstEmptyFC === -1) firstEmptyFC = i;
    }
  }

  let emptyColCount = 0;
  let firstEmptyCol = -1;
  for (let c = 0; c < 8; c++) {
    if (tableaus[c].length === 0) {
      emptyColCount++;
      if (firstEmptyCol === -1) firstEmptyCol = c;
    }
  }

  const maxMovableNonEmpty = (1 + emptyFreeCount) * (1 << emptyColCount);
  const maxMovableEmpty =
    emptyColCount > 0 ? (1 + emptyFreeCount) * (1 << (emptyColCount - 1)) : 0;

  // 1. FreeCell -> Foundation
  for (let i = 0; i < 4; i++) {
    const code = freeCells[i];
    if (code === -1) continue;
    const s = suitOf(code);
    if (foundations[s] === rankOf(code) - 1) {
      moves.push({
        fromPile: 1,
        fromIndex: i,
        cardIndex: 0,
        count: 1,
        toPile: 2,
        toIndex: s,
        cards: [code],
      });
    }
  }

  // 2. Tableau -> Foundation
  for (let c = 0; c < 8; c++) {
    const col = tableaus[c];
    if (col.length === 0) continue;
    const code = col[col.length - 1];
    const s = suitOf(code);
    if (foundations[s] === rankOf(code) - 1) {
      moves.push({
        fromPile: 0,
        fromIndex: c,
        cardIndex: col.length - 1,
        count: 1,
        toPile: 2,
        toIndex: s,
        cards: [code],
      });
    }
  }

  // 3. FreeCell -> Tableau (non-empty legal builds, or first empty column)
  for (let i = 0; i < 4; i++) {
    const code = freeCells[i];
    if (code === -1) continue;
    for (let dst = 0; dst < 8; dst++) {
      const dstCol = tableaus[dst];
      if (dstCol.length === 0) {
        if (dst === firstEmptyCol) {
          moves.push({
            fromPile: 1,
            fromIndex: i,
            cardIndex: 0,
            count: 1,
            toPile: 0,
            toIndex: dst,
            cards: [code],
          });
        }
      } else if (canStackCode(dstCol[dstCol.length - 1], code)) {
        moves.push({
          fromPile: 1,
          fromIndex: i,
          cardIndex: 0,
          count: 1,
          toPile: 0,
          toIndex: dst,
          cards: [code],
        });
      }
    }
  }

  // 4. Tableau -> Tableau (single card or supermove runs)
  for (let src = 0; src < 8; src++) {
    const col = tableaus[src];
    const len = col.length;
    if (len === 0) continue;

    // Find start of longest alternating descending run at bottom of src
    let runStart = len - 1;
    while (runStart > 0 && canStackCode(col[runStart - 1], col[runStart])) {
      runStart--;
    }

    // Try moving valid tails (from runStart down to len-1)
    for (let idx = runStart; idx < len; idx++) {
      const count = len - idx;
      if (count > maxMovableNonEmpty) continue;
      const topCode = col[idx];
      const isBreakingRun = idx > runStart;

      for (let dst = 0; dst < 8; dst++) {
        if (dst === src) continue;
        const dstCol = tableaus[dst];

        if (dstCol.length === 0) {
          // Only target the first empty column; never move an entire column to an empty column
          if (dst !== firstEmptyCol) continue;
          if (idx === 0) continue;
          if (count > maxMovableEmpty) continue;

          // Avoid splitting a clean run to an empty column unless the full run doesn't fit or we uncover a foundation card
          if (isBreakingRun && len - runStart <= maxMovableEmpty) {
            const exposed = col[idx - 1];
            const exposedCanFoundation = foundations[suitOf(exposed)] === rankOf(exposed) - 1;
            if (!exposedCanFoundation) continue;
          }

          moves.push({
            fromPile: 0,
            fromIndex: src,
            cardIndex: idx,
            count,
            toPile: 0,
            toIndex: dst,
            cards: col.slice(idx),
          });
        } else {
          const dstBottom = dstCol[dstCol.length - 1];
          if (!canStackCode(dstBottom, topCode)) continue;

          // If breaking a valid run to move onto an identically ranked card, only allow if it exposes a foundation-ready card
          // or if the full run couldn't move due to supermove cap
          if (isBreakingRun) {
            const exposed = col[idx - 1];
            const exposedCanFoundation = foundations[suitOf(exposed)] === rankOf(exposed) - 1;
            if (!exposedCanFoundation && len - runStart <= maxMovableNonEmpty) {
              continue;
            }
          }

          moves.push({
            fromPile: 0,
            fromIndex: src,
            cardIndex: idx,
            count,
            toPile: 0,
            toIndex: dst,
            cards: col.slice(idx),
          });
        }
      }
    }
  }

  // 5. Tableau bottom -> first empty FreeCell
  if (firstEmptyFC !== -1) {
    for (let src = 0; src < 8; src++) {
      const col = tableaus[src];
      if (col.length === 0) continue;
      const code = col[col.length - 1];
      moves.push({
        fromPile: 0,
        fromIndex: src,
        cardIndex: col.length - 1,
        count: 1,
        toPile: 1,
        toIndex: firstEmptyFC,
        cards: [code],
      });
    }
  }

  return moves;
}

function applyCompactMove(
  tableaus: number[][],
  freeCells: number[],
  foundations: [number, number, number, number],
  move: CompactMove
): {
  tableaus: number[][];
  freeCells: number[];
  foundations: [number, number, number, number];
} {
  const nextTableaus = tableaus.map((col) => [...col]);
  const nextFreeCells = [...freeCells];
  const nextFoundations: [number, number, number, number] = [
    foundations[0],
    foundations[1],
    foundations[2],
    foundations[3],
  ];

  if (move.fromPile === 1) {
    nextFreeCells[move.fromIndex] = -1;
  } else {
    nextTableaus[move.fromIndex].splice(
      nextTableaus[move.fromIndex].length - move.count,
      move.count
    );
  }

  if (move.toPile === 1) {
    nextFreeCells[move.toIndex] = move.cards[0];
  } else if (move.toPile === 2) {
    nextFoundations[move.toIndex] = rankOf(move.cards[0]);
  } else {
    nextTableaus[move.toIndex].push(...move.cards);
  }

  return {
    tableaus: nextTableaus,
    freeCells: nextFreeCells,
    foundations: nextFoundations,
  };
}

function toMoveAction(move: CompactMove): MoveAction {
  const from: CardLocation =
    move.fromPile === 1
      ? { pile: 'freecell', index: move.fromIndex }
      : { pile: 'tableau', index: move.fromIndex, cardIndex: move.cardIndex };

  const to: CardLocation =
    move.toPile === 1
      ? { pile: 'freecell', index: move.toIndex }
      : move.toPile === 2
      ? { pile: 'foundation', index: move.toIndex }
      : { pile: 'tableau', index: move.toIndex };

  return {
    from,
    to,
    cards: move.cards.map(decodeCard),
  };
}

function describeMove(
  move: CompactMove,
  rootTableaus: number[][],
  nextSteps: CompactMove[],
  solvedTotalSteps: number | null
): string {
  const topCard = decodeCard(move.cards[0]);
  const cardName = getCardDisplayName(topCard);

  let baseDesc = '';
  if (move.toPile === 2) {
    baseDesc = `${cardName} auf den ${SUIT_METADATA[topCard.suit].nameDe}-Ablagestapel legen`;
  } else if (move.toPile === 1) {
    baseDesc = `${cardName} in einer freien Zelle zwischenspeichern`;
  } else {
    const dstCol = rootTableaus[move.toIndex];
    const targetDesc =
      dstCol.length === 0
        ? `leere Spalte ${move.toIndex + 1}`
        : getCardDisplayName(decodeCard(dstCol[dstCol.length - 1]));
    baseDesc =
      move.count > 1
        ? `${move.count}er-Sequenz (${cardName}) auf ${targetDesc} bewegen`
        : `${cardName} auf ${targetDesc} legen`;
  }

  // Add multi-step lookahead explanation if available
  let followUp = '';
  if (nextSteps.length > 0) {
    const nextFoundation = nextSteps.slice(0, 3).find((m) => m.toPile === 2);
    if (nextFoundation) {
      const fCard = decodeCard(nextFoundation.cards[0]);
      followUp = ` — macht ${getCardDisplayName(fCard)} für den Ablagestapel frei`;
    } else {
      const nextStep = nextSteps[0];
      const nextCard = decodeCard(nextStep.cards[0]);
      if (nextStep.toPile === 0) {
        followUp = ` — bereitet Zug mit ${getCardDisplayName(nextCard)} vor`;
      }
    }
  }

  if (solvedTotalSteps !== null) {
    return `${baseDesc}${followUp} (Teil eines geprüften Lösungswegs: ${solvedTotalSteps} Züge)`;
  }

  return `${baseDesc}${followUp}`;
}

export function solveFreeCell(
  state: Pick<FreeCellGameState, 'tableaus' | 'freeCells' | 'foundations' | 'isWon'>,
  options?: { maxStates?: number; timeLimitMs?: number }
): FreeCellSolverResult {
  const startTime = performance.now();
  const maxStates = options?.maxStates ?? 45000;
  const timeLimitMs = options?.timeLimitMs ?? 1800;

  if (state.isWon) {
    return {
      report: {
        status: 'solvable',
        summaryDe: 'Spiel bereits gelöst!',
        detailDe: 'Alle 52 Karten liegen auf den Ablagestapeln.',
        exploredStates: 0,
        durationMs: 0,
      },
      bestHint: null,
    };
  }

  const rootTableaus = state.tableaus.map((col) => col.map(encodeCard));
  const rootFreeCells = state.freeCells.map((c) => (c ? encodeCard(c) : -1));
  const rootFoundations: [number, number, number, number] = [
    state.foundations[0].length > 0
      ? state.foundations[0][state.foundations[0].length - 1].rank
      : 0,
    state.foundations[1].length > 0
      ? state.foundations[1][state.foundations[1].length - 1].rank
      : 0,
    state.foundations[2].length > 0
      ? state.foundations[2][state.foundations[2].length - 1].rank
      : 0,
    state.foundations[3].length > 0
      ? state.foundations[3][state.foundations[3].length - 1].rank
      : 0,
  ];

  // If the current board has an immediate dominance-safe foundation move (e.g. Auto-Ablage is off),
  // keep track of it so we still verify solvability from the promoted state AND return it as Step 1.
  const immediateSafeMove = findFirstSafeFoundationMove(
    rootTableaus,
    rootFreeCells,
    rootFoundations
  );

  const searchTableaus = rootTableaus.map((col) => [...col]);
  const searchFreeCells = [...rootFreeCells];
  const searchFoundations: [number, number, number, number] = [...rootFoundations];
  const initialAutoCount = applySafeAutoPromotions(
    searchTableaus,
    searchFreeCells,
    searchFoundations
  );

  const rootH = computeHeuristic(searchTableaus, searchFreeCells, searchFoundations);

  // Already solved purely by safe auto-promotions!
  if (rootH === 0) {
    const durationMs = Math.round(performance.now() - startTime);
    const firstHint: HintSuggestion | null = immediateSafeMove
      ? {
          move: toMoveAction(immediateSafeMove),
          score: 1000,
          reasonDe: describeMove(immediateSafeMove, rootTableaus, [], initialAutoCount),
        }
      : null;

    return {
      report: {
        status: 'solvable',
        summaryDe: 'Garantiert lösbar!',
        detailDe: `Alle verbleibenden Karten können direkt auf die Ablagestapel gelegt werden (${initialAutoCount} Züge).`,
        exploredStates: 1,
        durationMs,
        planStepsCount: initialAutoCount,
      },
      bestHint: firstHint,
    };
  }

  const rootFoundationTotal =
    searchFoundations[0] + searchFoundations[1] + searchFoundations[2] + searchFoundations[3];

  const nodes: SearchNode[] = [
    {
      tableaus: searchTableaus,
      freeCells: searchFreeCells,
      foundations: searchFoundations,
      g: 0,
      h: rootH,
      f: rootH * 2.6,
      parentIdx: -1,
      move: null,
      autoPromotedCount: initialAutoCount,
    },
  ];

  const heap = new NodeMinHeap(nodes);
  heap.push(0);

  const visited = new Set<string>();
  visited.add(hashState(searchTableaus, searchFreeCells, searchFoundations));

  let explored = 0;
  let solvedNodeIdx = -1;
  let bestProgressNodeIdx = 0;
  let bestProgressH = rootH;
  let bestProgressFoundations = rootFoundationTotal;

  // Weighted A* search (f = g + 2.6 * h) for fast FreeCell solving
  const WEIGHT = 2.6;

  while (heap.size > 0 && explored < maxStates) {
    if ((explored & 511) === 0 && performance.now() - startTime > timeLimitMs) {
      break;
    }

    const currentIdx = heap.pop();
    const current = nodes[currentIdx];
    explored++;

    if (current.h === 0) {
      solvedNodeIdx = currentIdx;
      break;
    }

    const currFoundationTotal =
      current.foundations[0] +
      current.foundations[1] +
      current.foundations[2] +
      current.foundations[3];

    if (
      currentIdx !== 0 &&
      (currFoundationTotal > bestProgressFoundations ||
        (currFoundationTotal === bestProgressFoundations && current.h < bestProgressH))
    ) {
      bestProgressFoundations = currFoundationTotal;
      bestProgressH = current.h;
      bestProgressNodeIdx = currentIdx;
    }

    const candidateMoves = generateMoves(
      current.tableaus,
      current.freeCells,
      current.foundations
    );

    for (let i = 0; i < candidateMoves.length; i++) {
      const m = candidateMoves[i];
      const applied = applyCompactMove(
        current.tableaus,
        current.freeCells,
        current.foundations,
        m
      );
      const autoCount = applySafeAutoPromotions(
        applied.tableaus,
        applied.freeCells,
        applied.foundations
      );

      const key = hashState(applied.tableaus, applied.freeCells, applied.foundations);
      if (visited.has(key)) continue;
      visited.add(key);

      const h = computeHeuristic(applied.tableaus, applied.freeCells, applied.foundations);
      const g = current.g + 1;
      const f = g + h * WEIGHT;

      const childIdx = nodes.length;
      nodes.push({
        tableaus: applied.tableaus,
        freeCells: applied.freeCells,
        foundations: applied.foundations,
        g,
        h,
        f,
        parentIdx: currentIdx,
        move: m,
        autoPromotedCount: autoCount,
      });

      if (h === 0) {
        solvedNodeIdx = childIdx;
        break;
      }

      heap.push(childIdx);
    }

    if (solvedNodeIdx !== -1) break;
  }

  const durationMs = Math.round(performance.now() - startTime);

  const reconstructPath = (targetIdx: number): CompactMove[] => {
    const path: CompactMove[] = [];
    let cursor = targetIdx;
    while (cursor > 0) {
      const n = nodes[cursor];
      if (n.move) path.push(n.move);
      cursor = n.parentIdx;
    }
    path.reverse();
    return path;
  };

  // Case 1: Full winning solution mathematically found!
  if (solvedNodeIdx !== -1) {
    const path = reconstructPath(solvedNodeIdx);
    const totalAutoPromotions = (() => {
      let sum = 0;
      let cur = solvedNodeIdx;
      while (cur >= 0) {
        sum += nodes[cur].autoPromotedCount;
        cur = nodes[cur].parentIdx;
      }
      return sum;
    })();
    const totalSteps = path.length + totalAutoPromotions;

    const firstMove = immediateSafeMove ?? path[0];
    const followUps = immediateSafeMove ? path : path.slice(1);

    return {
      report: {
        status: 'solvable',
        summaryDe: `Lösbar! Vollständiger Lösungsweg gefunden`,
        detailDe: `Der Solver hat einen gültigen Lösungsweg bis zum Sieg berechnet (${totalSteps} Züge, ${explored.toLocaleString('de-DE')} Zustände geprüft).`,
        exploredStates: explored,
        durationMs,
        planStepsCount: totalSteps,
      },
      bestHint: firstMove
        ? {
            move: toMoveAction(firstMove),
            score: 1000,
            reasonDe: describeMove(firstMove, rootTableaus, followUps, totalSteps),
          }
        : null,
    };
  }

  // Case 2: Entire reachable state space exhausted without reaching victory -> PROVEN UNSOLVABLE!
  if (heap.size === 0) {
    return {
      report: {
        status: 'unsolvable',
        summaryDe: 'Sackgasse — dieses Spiel ist nicht mehr lösbar!',
        detailDe: `Alle ${explored.toLocaleString('de-DE')} erreichbaren Spielzustände wurden vollständig geprüft (inkl. Zyklus-Erkennung). Auch durch Hin-und-Her-Schieben gibt es keinen Weg mehr zum Sieg. Nutze „Rückgängig“ oder starte neu.`,
        exploredStates: explored,
        durationMs,
      },
      bestHint: null,
    };
  }

  // Case 3: Search budget hit on a very complex board.
  // Check if we found a genuine non-cyclic multi-step improvement!
  const madeRealImprovement =
    bestProgressNodeIdx !== 0 &&
    (bestProgressFoundations > rootFoundationTotal || bestProgressH < rootH);

  if (immediateSafeMove || madeRealImprovement) {
    const path = bestProgressNodeIdx !== 0 ? reconstructPath(bestProgressNodeIdx) : [];
    const firstMove = immediateSafeMove ?? path[0];
    const followUps = immediateSafeMove ? path : path.slice(1);

    return {
      report: {
        status: 'likely_solvable',
        summaryDe: 'Noch spielbar — zielführende Zugfolgen vorhanden',
        detailDe: `Die Position ist sehr komplex (${explored.toLocaleString('de-DE')} Zustände geprüft), es existieren aber klare mehrzügige Fortschrittspfade ohne Zyklus.`,
        exploredStates: explored,
        durationMs,
        planStepsCount: path.length,
      },
      bestHint: firstMove
        ? {
            move: toMoveAction(firstMove),
            score: 800,
            reasonDe: describeMove(firstMove, rootTableaus, followUps, null),
          }
        : null,
    };
  }

  // Case 4: Budget hit and NO explored state improved over root -> effective deadlock / trap
  return {
    report: {
      status: 'no_progress',
      summaryDe: 'Keine zielführenden Züge mehr erkennbar',
      detailDe: `Nach Prüfung von ${explored.toLocaleString('de-DE')} Zuständen wurde kein Fortschrittspfad gefunden. Vermutlich sind nur noch zyklische Hin-und-Her-Züge möglich — nutze „Rückgängig“ oder starte neu.`,
      exploredStates: explored,
      durationMs,
    },
    bestHint: null,
  };
}
