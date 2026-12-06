import { canDealSpiderStockRow } from '../games/spider/engine';
import {
  SpiderGameState,
  SpiderMoveAction,
} from '../games/spider/types';
import { Card, getCardDisplayName, Rank, Suit } from '../games/freecell/types';
import { SpiderSolverResult } from './types';

interface FairSpiderColumn {
  /** Only the COUNT of face-down cards is known — solver NEVER peeks at hidden cards! */
  faceDownCount: number;
  faceUp: Card[];
}

interface FairSpiderState {
  tableaus: FairSpiderColumn[];
  completedCount: number;
  stockCount: number;
}

interface SpiderMetrics {
  completedCount: number;
  faceDownTotal: number;
  sameSuitLinks: number;
  sameSuitRunBonus: number;
  emptyCols: number;
  offSuitLinks: number;
  score: number;
}

interface SpiderSearchNode {
  state: FairSpiderState;
  metrics: SpiderMetrics;
  depth: number;
  parentIdx: number;
  move: SpiderMoveAction | null;
}

function suitShort(suit: Suit): string {
  switch (suit) {
    case 'clubs':
      return 'c';
    case 'diamonds':
      return 'd';
    case 'hearts':
      return 'h';
    case 'spades':
      return 's';
  }
}

/**
 * Symmetry-invariant hash for Spider Solitaire states (sorts the 10 column encodings)
 */
function hashFairSpider(s: FairSpiderState): string {
  const cols: string[] = new Array(10);
  for (let i = 0; i < 10; i++) {
    const col = s.tableaus[i];
    if (col.faceDownCount === 0 && col.faceUp.length === 0) {
      cols[i] = '';
    } else {
      let str = `${col.faceDownCount}:`;
      for (let j = 0; j < col.faceUp.length; j++) {
        const c = col.faceUp[j];
        str += `${suitShort(c.suit)}${c.rank}.`;
      }
      cols[i] = str;
    }
  }
  cols.sort();
  return `${s.completedCount}|${cols.join('|')}`;
}

function evaluateSpiderState(s: FairSpiderState): SpiderMetrics {
  let faceDownTotal = 0;
  let sameSuitLinks = 0;
  let sameSuitRunBonus = 0;
  let emptyCols = 0;
  let offSuitLinks = 0;

  for (let i = 0; i < 10; i++) {
    const col = s.tableaus[i];
    faceDownTotal += col.faceDownCount;
    const fu = col.faceUp;
    if (col.faceDownCount === 0 && fu.length === 0) {
      emptyCols++;
      continue;
    }

    let currentRun = 1;
    for (let j = 0; j < fu.length - 1; j++) {
      const a = fu[j];
      const b = fu[j + 1];
      if (a.rank === ((b.rank + 1) as Rank)) {
        if (a.suit === b.suit) {
          sameSuitLinks++;
          currentRun++;
        } else {
          offSuitLinks++;
          if (currentRun > 1) {
            sameSuitRunBonus += currentRun * currentRun;
          }
          currentRun = 1;
        }
      } else {
        if (currentRun > 1) {
          sameSuitRunBonus += currentRun * currentRun;
        }
        currentRun = 1;
      }
    }
    if (currentRun > 1) {
      sameSuitRunBonus += currentRun * currentRun;
    }
  }

  const score =
    s.completedCount * 5000 -
    faceDownTotal * 550 +
    sameSuitLinks * 65 +
    sameSuitRunBonus * 4 +
    emptyCols * 145 +
    offSuitLinks * 6;

  return {
    completedCount: s.completedCount,
    faceDownTotal,
    sameSuitLinks,
    sameSuitRunBonus,
    emptyCols,
    offSuitLinks,
    score,
  };
}

function cloneFairSpider(s: FairSpiderState): FairSpiderState {
  return {
    tableaus: s.tableaus.map((col) => ({
      faceDownCount: col.faceDownCount,
      faceUp: [...col.faceUp],
    })),
    completedCount: s.completedCount,
    stockCount: s.stockCount,
  };
}

function isSameSuitDescending(cards: Card[]): boolean {
  if (cards.length === 0) return false;
  const suit = cards[0].suit;
  for (let i = 0; i < cards.length - 1; i++) {
    if (
      cards[i].suit !== suit ||
      cards[i + 1].suit !== suit ||
      cards[i].rank !== ((cards[i + 1].rank + 1) as Rank)
    ) {
      return false;
    }
  }
  return true;
}

function applyFairSpiderMove(
  s: FairSpiderState,
  move: SpiderMoveAction
): FairSpiderState {
  const next = cloneFairSpider(s);
  const srcCol = next.tableaus[move.from.colIndex];
  const dstCol = next.tableaus[move.to.colIndex];

  srcCol.faceUp = srcCol.faceUp.slice(0, srcCol.faceUp.length - move.cards.length);
  dstCol.faceUp.push(...move.cards);

  // Check if destination column completed a 13-card K->A same-suit sequence
  if (dstCol.faceUp.length >= 13) {
    const tail = dstCol.faceUp.slice(dstCol.faceUp.length - 13);
    if (tail[0].rank === 13 && tail[12].rank === 1 && isSameSuitDescending(tail)) {
      dstCol.faceUp = dstCol.faceUp.slice(0, dstCol.faceUp.length - 13);
      next.completedCount += 1;
    }
  }

  // Fair flip: if a column's faceUp becomes empty and faceDownCount > 0, decrement faceDownCount
  // without peeking at the hidden card!
  for (const colIdx of [move.from.colIndex, move.to.colIndex]) {
    const col = next.tableaus[colIdx];
    if (col.faceUp.length === 0 && col.faceDownCount > 0) {
      col.faceDownCount -= 1;
    }
  }

  return next;
}

/**
 * Generates non-redundant legal moves for Spider Solitaire
 */
function generateFairSpiderMoves(s: FairSpiderState): SpiderMoveAction[] {
  const moves: SpiderMoveAction[] = [];

  let firstEmptyCol = -1;
  for (let c = 0; c < 10; c++) {
    if (s.tableaus[c].faceUp.length === 0 && s.tableaus[c].faceDownCount === 0) {
      firstEmptyCol = c;
      break;
    }
  }

  for (let srcIdx = 0; srcIdx < 10; srcIdx++) {
    const srcCol = s.tableaus[srcIdx];
    const len = srcCol.faceUp.length;
    if (len === 0) continue;

    // Find start of movable same-suit descending sequence at bottom of srcCol
    let runStart = len - 1;
    while (
      runStart > 0 &&
      srcCol.faceUp[runStart - 1].suit === srcCol.faceUp[runStart].suit &&
      srcCol.faceUp[runStart - 1].rank === ((srcCol.faceUp[runStart].rank + 1) as Rank)
    ) {
      runStart--;
    }

    // Primarily move the full movable same-suit run (`runStart`), and also allow partial splits
    // only onto a same-suit parent (never needed in standard Spider because full run has higher top rank!)
    // Actually in Spider, splitting a same-suit run onto a different-suit parent can sometimes free a lower card
    // or move a sub-run to an empty column? Rarely, except when a K->A completion needs a sub-run detached.
    // Let's check full run (`runStart`) plus any split index `idx > runStart` where dst has matching suit!
    const topFull = srcCol.faceUp[runStart];
    const emptiesEntireCol = runStart === 0 && srcCol.faceDownCount === 0;

    for (let dstIdx = 0; dstIdx < 10; dstIdx++) {
      if (dstIdx === srcIdx) continue;
      const dstCol = s.tableaus[dstIdx];
      const isDstEmpty = dstCol.faceUp.length === 0 && dstCol.faceDownCount === 0;

      if (isDstEmpty) {
        if (dstIdx !== firstEmptyCol) continue;
        // Never move an entire column with no face-down cards to an empty column (pure symmetry)
        if (emptiesEntireCol) continue;

        moves.push({
          from: { colIndex: srcIdx, faceUpIndex: runStart },
          to: { colIndex: dstIdx },
          cards: srcCol.faceUp.slice(runStart),
        });
      } else if (dstCol.faceUp.length > 0) {
        const dstBottom = dstCol.faceUp[dstCol.faceUp.length - 1];
        if (dstBottom.rank === ((topFull.rank + 1) as Rank)) {
          moves.push({
            from: { colIndex: srcIdx, faceUpIndex: runStart },
            to: { colIndex: dstIdx },
            cards: srcCol.faceUp.slice(runStart),
          });
        } else if (
          dstBottom.suit === topFull.suit &&
          dstBottom.rank <= topFull.rank &&
          dstBottom.rank > srcCol.faceUp[len - 1].rank
        ) {
          // Partial split of a same-suit run to unite directly onto a same-suit parent!
          for (let splitIdx = runStart + 1; splitIdx < len; splitIdx++) {
            if (dstBottom.rank === ((srcCol.faceUp[splitIdx].rank + 1) as Rank)) {
              moves.push({
                from: { colIndex: srcIdx, faceUpIndex: splitIdx },
                to: { colIndex: dstIdx },
                cards: srcCol.faceUp.slice(splitIdx),
              });
              break;
            }
          }
        }
      }
    }
  }

  return moves;
}

/**
 * Checks whether targetMetrics represents genuine, non-oscillating progress over rootMetrics.
 */
function isGenuineSpiderProgress(
  root: SpiderMetrics,
  target: SpiderMetrics
): boolean {
  if (target.completedCount > root.completedCount) return true;
  if (target.faceDownTotal < root.faceDownTotal) return true;
  if (target.score >= root.score + 30) return true;
  if (
    target.sameSuitLinks > root.sameSuitLinks &&
    target.score > root.score
  ) {
    return true;
  }
  if (
    target.emptyCols > root.emptyCols &&
    target.sameSuitLinks >= root.sameSuitLinks
  ) {
    return true;
  }
  return false;
}

function describeSpiderPlan(
  firstMove: SpiderMoveAction,
  planLength: number,
  rootState: FairSpiderState,
  rootMetrics: SpiderMetrics,
  targetMetrics: SpiderMetrics
): string {
  const topCard = firstMove.cards[0];
  const cardName = getCardDisplayName(topCard);
  const dstCol = rootState.tableaus[firstMove.to.colIndex];
  const isDstEmpty = dstCol.faceUp.length === 0 && dstCol.faceDownCount === 0;

  const moveDesc = isDstEmpty
    ? `${cardName}${
        firstMove.cards.length > 1 ? ` (${firstMove.cards.length}er-Reihe)` : ''
      } in die freie Spalte ${firstMove.to.colIndex + 1} verschieben`
    : `${cardName}${
        firstMove.cards.length > 1 ? ` (${firstMove.cards.length}er-Reihe)` : ''
      } auf ${getCardDisplayName(dstCol.faceUp[dstCol.faceUp.length - 1])} (Spalte ${
        firstMove.to.colIndex + 1
      }) legen`;

  const stepSuffix = planLength > 1 ? ` in ${planLength} Zügen` : '';

  if (targetMetrics.completedCount > rootMetrics.completedCount) {
    return `${moveDesc} — vervollständigt${stepSuffix} eine komplette Farbreihe (K → A)!`;
  }
  if (targetMetrics.faceDownTotal < rootMetrics.faceDownTotal) {
    return `${moveDesc} — deckt${stepSuffix} eine verdeckte Karte auf`;
  }
  if (targetMetrics.emptyCols > rootMetrics.emptyCols) {
    return `${moveDesc} — schafft${stepSuffix} eine wertvolle freie Spalte`;
  }
  if (targetMetrics.sameSuitLinks > rootMetrics.sameSuitLinks) {
    return `${moveDesc} — verbindet${stepSuffix} eine längere farbreine Sequenz`;
  }
  return `${moveDesc} — verbessert die Spielstellung${stepSuffix}`;
}

/**
 * Fair multi-step Beam Search solver for Spider Solitaire (1, 2, or 4 suits).
 * NEVER peeks at face-down or stock cards; eliminates oscillating off-suit swaps.
 */
export function solveSpiderFair(
  state: Pick<
    SpiderGameState,
    'tableaus' | 'stock' | 'completedSuits' | 'suitCount' | 'isWon'
  >,
  options?: { maxDepth?: number; beamWidth?: number; timeLimitMs?: number }
): SpiderSolverResult {
  const startTime = performance.now();
  const maxDepth = options?.maxDepth ?? 6;
  const beamWidth = options?.beamWidth ?? 65;
  const timeLimitMs = options?.timeLimitMs ?? 1200;

  if (state.isWon) {
    return {
      report: {
        status: 'solvable',
        summaryDe: 'Spiel bereits gelöst!',
        detailDe: 'Alle 8 Farbreihen (König → Ass) wurden erfolgreich vervollständigt.',
        exploredStates: 0,
        durationMs: 0,
      },
      bestHint: null,
    };
  }

  const rootState: FairSpiderState = {
    tableaus: state.tableaus.map((col) => ({
      faceDownCount: col.faceDown.length,
      faceUp: [...col.faceUp],
    })),
    completedCount: state.completedSuits.length,
    stockCount: state.stock.length,
  };

  const rootMetrics = evaluateSpiderState(rootState);

  const nodes: SpiderSearchNode[] = [
    {
      state: rootState,
      metrics: rootMetrics,
      depth: 0,
      parentIdx: -1,
      move: null,
    },
  ];

  const visited = new Set<string>();
  visited.add(hashFairSpider(rootState));

  let currentFrontier: number[] = [0];
  let explored = 0;

  let bestNodeIdx = -1;
  let bestEffectiveScore = -Infinity;

  for (let depth = 1; depth <= maxDepth; depth++) {
    if (currentFrontier.length === 0) break;
    if (performance.now() - startTime > timeLimitMs) break;

    const nextCandidates: number[] = [];

    for (let f = 0; f < currentFrontier.length; f++) {
      if ((explored & 127) === 0 && performance.now() - startTime > timeLimitMs) {
        break;
      }

      const parentIdx = currentFrontier[f];
      const parent = nodes[parentIdx];
      explored++;

      const moves = generateFairSpiderMoves(parent.state);
      for (let mIdx = 0; mIdx < moves.length; mIdx++) {
        const move = moves[mIdx];
        const nextState = applyFairSpiderMove(parent.state, move);
        const key = hashFairSpider(nextState);
        if (visited.has(key)) continue;
        visited.add(key);

        const metrics = evaluateSpiderState(nextState);
        const childIdx = nodes.length;
        nodes.push({
          state: nextState,
          metrics,
          depth,
          parentIdx,
          move,
        });

        // Evaluate if this state is genuine progress (prefer shorter plans slightly via -depth * 18)
        if (isGenuineSpiderProgress(rootMetrics, metrics)) {
          const effectiveScore = metrics.score - depth * 18;
          if (effectiveScore > bestEffectiveScore) {
            bestEffectiveScore = effectiveScore;
            bestNodeIdx = childIdx;
          }
        }

        // Do not expand past uncovering a face-down card (fairness: hidden card is unknown!)
        if (metrics.faceDownTotal === rootMetrics.faceDownTotal) {
          nextCandidates.push(childIdx);
        }
      }
    }

    // Keep top `beamWidth` states by structural score for the next ply
    nextCandidates.sort((a, b) => nodes[b].metrics.score - nodes[a].metrics.score);
    currentFrontier = nextCandidates.slice(0, beamWidth);

    // If we already found a K->A completion or face-down reveal, stop searching deeper
    if (
      bestNodeIdx !== -1 &&
      (nodes[bestNodeIdx].metrics.completedCount > rootMetrics.completedCount ||
        nodes[bestNodeIdx].metrics.faceDownTotal < rootMetrics.faceDownTotal)
    ) {
      break;
    }
  }

  const durationMs = Math.round(performance.now() - startTime);

  if (bestNodeIdx !== -1) {
    const plan: SpiderMoveAction[] = [];
    let cur = bestNodeIdx;
    while (cur > 0) {
      const n = nodes[cur];
      if (n.move) plan.push(n.move);
      cur = n.parentIdx;
    }
    plan.reverse();

    const firstMove = plan[0];
    const targetMetrics = nodes[bestNodeIdx].metrics;
    const reasonDe = describeSpiderPlan(
      firstMove,
      plan.length,
      rootState,
      rootMetrics,
      targetMetrics
    );

    return {
      report: {
        status: 'solvable',
        summaryDe: 'Noch spielbar — echte Fortschrittszüge vorhanden',
        detailDe: `Mehrzügige Analyse (ohne Einblick in verdeckte Karten): Spürbarer Fortschritt in ${
          plan.length
        } ${plan.length === 1 ? 'Zug' : 'Zügen'} erreichbar (${explored.toLocaleString(
          'de-DE'
        )} Zustände geprüft).`,
        exploredStates: explored,
        durationMs,
        planStepsCount: plan.length,
      },
      bestHint: {
        move: firstMove,
        score: bestEffectiveScore,
        reasonDe,
      },
    };
  }

  // No productive tableau move found! Check if Stock has remaining 10-card rows
  if (state.stock.length > 0) {
    const dealCheck = canDealSpiderStockRow(state as SpiderGameState);
    if (dealCheck.allowed) {
      const remainingDeals = Math.floor(state.stock.length / 10);
      return {
        report: {
          status: 'solvable',
          summaryDe: 'Noch spielbar — nächste 10er-Reihe austeilen',
          detailDe: `Auf dem aktuellen Feld gibt es keine sinnvollen Fortschrittszüge mehr (${explored.toLocaleString(
            'de-DE'
          )} Zustände geprüft). Es sind aber noch ${remainingDeals} Nachzieh-Reihen verfügbar.`,
          exploredStates: explored,
          durationMs,
          planStepsCount: 1,
        },
        bestHint: {
          dealFromStock: true,
          score: 100,
          reasonDe:
            'Aktuell keine Fortschrittszüge auf dem Feld — nächste 10er-Reihe vom Nachziehstapel austeilen',
        },
      };
    }

    // Stock has cards, but an empty column blocks dealing -> suggest filling an empty column!
    const fillMoves = generateFairSpiderMoves(rootState).filter(
      (m) =>
        rootState.tableaus[m.to.colIndex].faceUp.length === 0 &&
        rootState.tableaus[m.to.colIndex].faceDownCount === 0
    );
    if (fillMoves.length > 0) {
      const fillMove = fillMoves[0];
      const cardName = getCardDisplayName(fillMove.cards[0]);
      return {
        report: {
          status: 'solvable',
          summaryDe: 'Leere Spalte füllen, um nächste Reihe auszuteilen',
          detailDe:
            'Auf dem Feld gibt es keine Fortschrittszüge mehr. Fülle zunächst die leere Spalte, um die nächste 10er-Reihe austeilen zu können.',
          exploredStates: explored,
          durationMs,
          planStepsCount: 2,
        },
        bestHint: {
          move: fillMove,
          score: 90,
          reasonDe: `${cardName} in leere Spalte ${
            fillMove.to.colIndex + 1
          } legen, um danach die nächste 10er-Reihe austeilen zu können`,
        },
      };
    }
  }

  // Stock is empty AND no multi-step move sequence improves the board!
  return {
    report: {
      status: 'no_progress',
      summaryDe: 'Sackgasse — keine zielführenden Züge mehr möglich!',
      detailDe: `Alle Nachziehkarten sind aufgebraucht und nach mehrzügiger Prüfung (${explored.toLocaleString(
        'de-DE'
      )} Zustände) gibt es keinen Fortschritt mehr — nur noch Hin-und-Her-Schieben. Nutze „Rückgängig“ oder starte neu.`,
      exploredStates: explored,
      durationMs,
    },
    bestHint: null,
  };
}
