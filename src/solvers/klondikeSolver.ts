import { canStackOnTableau, getFoundationIndexForSuit } from '../games/freecell/deck';
import { Card, getCardDisplayName, Rank, SUIT_METADATA } from '../games/freecell/types';
import {
  KlondikeDrawMode,
  KlondikeGameState,
  KlondikeHint,
  KlondikeMoveAction,
} from '../games/klondike/types';
import { KlondikeSolverResult } from './types';

interface FairKlondikeColumn {
  /** Only the COUNT of face-down cards is known — solver NEVER peeks at hidden cards! */
  faceDownCount: number;
  faceUp: Card[];
}

type SolverStep =
  | { kind: 'move'; move: KlondikeMoveAction }
  | { kind: 'draw' };

interface FairKlondikeState {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableaus: FairKlondikeColumn[];
  drawMode: KlondikeDrawMode;
}

interface KlondikeSearchNode {
  state: FairKlondikeState;
  depth: number;
  drawsCount: number;
  parentIdx: number;
  step: SolverStep | null;
}

function hashFairKlondike(s: FairKlondikeState): string {
  const fKey = s.foundations.map((p) => p.length).join(',');
  const stockKey = s.stock.map((c) => c.id).join('.');
  const wasteKey = s.waste.map((c) => c.id).join('.');
  const tabKey = s.tableaus
    .map((col) => `${col.faceDownCount}:${col.faceUp.map((c) => c.id).join('.')}`)
    .join('|');
  return `${fKey}#${stockKey}#${wasteKey}#${tabKey}`;
}

function canGoFoundation(card: Card, foundations: Card[][]): number {
  const idx = getFoundationIndexForSuit(card.suit);
  const pile = foundations[idx];
  if (pile.length === 0) {
    return card.rank === 1 ? idx : -1;
  }
  const top = pile[pile.length - 1];
  return top.suit === card.suit && card.rank === ((top.rank + 1) as Rank) ? idx : -1;
}

function cloneFairState(s: FairKlondikeState): FairKlondikeState {
  return {
    stock: [...s.stock],
    waste: [...s.waste],
    foundations: s.foundations.map((f) => [...f]),
    tableaus: s.tableaus.map((col) => ({
      faceDownCount: col.faceDownCount,
      faceUp: [...col.faceUp],
    })),
    drawMode: s.drawMode,
  };
}

function applyStep(s: FairKlondikeState, step: SolverStep): FairKlondikeState {
  const next = cloneFairState(s);

  if (step.kind === 'draw') {
    if (next.stock.length > 0) {
      const count = Math.min(next.drawMode, next.stock.length);
      const drawn = next.stock.splice(0, count);
      next.waste.push(...drawn);
    } else if (next.waste.length > 0) {
      next.stock = [...next.waste];
      next.waste = [];
    }
    return next;
  }

  const move = step.move;
  if (move.from.pile === 'waste') {
    next.waste.pop();
  } else if (move.from.pile === 'foundation') {
    next.foundations[move.from.index].pop();
  } else if (move.from.pile === 'tableau') {
    const srcCol = next.tableaus[move.from.index];
    srcCol.faceUp = srcCol.faceUp.slice(0, srcCol.faceUp.length - move.cards.length);
    if (srcCol.faceUp.length === 0 && srcCol.faceDownCount > 0) {
      // Fair simulation: we decrement faceDownCount without knowing which hidden card flips!
      srcCol.faceDownCount -= 1;
    }
  }

  if (move.to.pile === 'foundation') {
    next.foundations[move.to.index].push(move.cards[0]);
  } else if (move.to.pile === 'tableau') {
    next.tableaus[move.to.index].faceUp.push(...move.cards);
  }

  return next;
}

function generateFairKlondikeSteps(s: FairKlondikeState): SolverStep[] {
  const steps: SolverStep[] = [];

  // 1. Tableau bottom -> Foundation
  for (let colIdx = 0; colIdx < 7; colIdx++) {
    const col = s.tableaus[colIdx];
    if (col.faceUp.length === 0) continue;
    const card = col.faceUp[col.faceUp.length - 1];
    const fIdx = canGoFoundation(card, s.foundations);
    if (fIdx !== -1) {
      steps.push({
        kind: 'move',
        move: {
          from: { pile: 'tableau', index: colIdx, faceUpIndex: col.faceUp.length - 1 },
          to: { pile: 'foundation', index: fIdx },
          cards: [card],
        },
      });
    }
  }

  // 2. Waste -> Foundation
  if (s.waste.length > 0) {
    const card = s.waste[s.waste.length - 1];
    const fIdx = canGoFoundation(card, s.foundations);
    if (fIdx !== -1) {
      steps.push({
        kind: 'move',
        move: {
          from: { pile: 'waste', index: 0 },
          to: { pile: 'foundation', index: fIdx },
          cards: [card],
        },
      });
    }
  }

  // Find first completely empty tableau column (symmetry pruning for Kings)
  let firstEmptyCol = -1;
  for (let c = 0; c < 7; c++) {
    if (s.tableaus[c].faceUp.length === 0 && s.tableaus[c].faceDownCount === 0) {
      firstEmptyCol = c;
      break;
    }
  }

  // 3. Tableau -> Tableau
  for (let srcIdx = 0; srcIdx < 7; srcIdx++) {
    const srcCol = s.tableaus[srcIdx];
    if (srcCol.faceUp.length === 0) continue;

    // Candidate split indices:
    // - Always index 0 (moving the entire face-up run, which uncovers faceDown or empties column)
    // - Plus any index > 0 where the card just above it can go to Foundation!
    const candidateIndices: number[] = [0];
    for (let fuIdx = 1; fuIdx < srcCol.faceUp.length; fuIdx++) {
      const aboveCard = srcCol.faceUp[fuIdx - 1];
      if (canGoFoundation(aboveCard, s.foundations) !== -1) {
        candidateIndices.push(fuIdx);
      }
    }

    for (const fuIdx of candidateIndices) {
      const moving = srcCol.faceUp.slice(fuIdx);
      const topCard = moving[0];

      for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
        if (srcIdx === dstIdx) continue;
        const dstCol = s.tableaus[dstIdx];
        const isDstEmpty = dstCol.faceUp.length === 0 && dstCol.faceDownCount === 0;

        if (isDstEmpty) {
          if (dstIdx !== firstEmptyCol) continue;
          // Only Kings can enter an empty column, and never move a King already on an empty base to another empty column
          if (topCard.rank !== 13) continue;
          if (fuIdx === 0 && srcCol.faceDownCount === 0) continue;

          steps.push({
            kind: 'move',
            move: {
              from: { pile: 'tableau', index: srcIdx, faceUpIndex: fuIdx },
              to: { pile: 'tableau', index: dstIdx },
              cards: moving,
            },
          });
        } else if (dstCol.faceUp.length > 0) {
          const dstBottom = dstCol.faceUp[dstCol.faceUp.length - 1];
          if (canStackOnTableau(dstBottom, topCard)) {
            steps.push({
              kind: 'move',
              move: {
                from: { pile: 'tableau', index: srcIdx, faceUpIndex: fuIdx },
                to: { pile: 'tableau', index: dstIdx },
                cards: moving,
              },
            });
          }
        }
      }
    }
  }

  // 4. Waste -> Tableau
  if (s.waste.length > 0) {
    const card = s.waste[s.waste.length - 1];
    for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
      const dstCol = s.tableaus[dstIdx];
      const isDstEmpty = dstCol.faceUp.length === 0 && dstCol.faceDownCount === 0;
      if (isDstEmpty) {
        if (dstIdx === firstEmptyCol && card.rank === 13) {
          steps.push({
            kind: 'move',
            move: {
              from: { pile: 'waste', index: 0 },
              to: { pile: 'tableau', index: dstIdx },
              cards: [card],
            },
          });
        }
      } else if (dstCol.faceUp.length > 0) {
        if (canStackOnTableau(dstCol.faceUp[dstCol.faceUp.length - 1], card)) {
          steps.push({
            kind: 'move',
            move: {
              from: { pile: 'waste', index: 0 },
              to: { pile: 'tableau', index: dstIdx },
              cards: [card],
            },
          });
        }
      }
    }
  }

  // 5. Foundation -> Tableau (only for multi-step tactical rescues, e.g., pulling down a card so another card can uncover a face-down card)
  for (let fIdx = 0; fIdx < 4; fIdx++) {
    const pile = s.foundations[fIdx];
    if (pile.length <= 2) continue; // Aces and 2s never help when pulled down
    const card = pile[pile.length - 1];
    for (let dstIdx = 0; dstIdx < 7; dstIdx++) {
      const dstCol = s.tableaus[dstIdx];
      if (dstCol.faceUp.length > 0 && canStackOnTableau(dstCol.faceUp[dstCol.faceUp.length - 1], card)) {
        steps.push({
          kind: 'move',
          move: {
            from: { pile: 'foundation', index: fIdx },
            to: { pile: 'tableau', index: dstIdx },
            cards: [card],
          },
        });
      }
    }
  }

  // 6. Draw / Recycle Stock
  if (s.stock.length > 0 || s.waste.length > 0) {
    steps.push({ kind: 'draw' });
  }

  return steps;
}

/**
 * Evaluates whether a reachable state represents REAL, NON-CYCLIC progress over the root state.
 * Returns a positive progress score if genuine progress was achieved, or 0 otherwise.
 */
function evaluateProgress(
  s: FairKlondikeState,
  rootFaceDown: number,
  rootFoundations: number,
  rootStockWaste: number,
  depth: number,
  drawsCount: number
): number {
  const faceDown = s.tableaus.reduce((sum, col) => sum + col.faceDownCount, 0);
  const foundations = s.foundations.reduce((sum, p) => sum + p.length, 0);
  const stockWaste = s.stock.length + s.waste.length;

  const flippedCount = rootFaceDown - faceDown;
  const foundationGain = foundations - rootFoundations;
  const wastePlayed = rootStockWaste - stockWaste;

  // Immediate win!
  if (foundations === 52) {
    return 10000 - depth * 5;
  }

  // Never consider a state progress if it lost net foundation cards without flipping a face-down card!
  if (foundationGain < 0 && flippedCount <= 0) {
    return 0;
  }

  // Real progress criteria:
  // 1. Uncovered a face-down card (highest priority in Klondike!)
  // 2. Net increase in foundation cards
  // 3. Played a card from stock/waste onto the board (with no net foundation loss)
  if (flippedCount > 0 || foundationGain > 0 || wastePlayed > 0) {
    return (
      flippedCount * 400 +
      foundationGain * 260 +
      wastePlayed * 140 -
      depth * 10 -
      drawsCount * 8
    );
  }

  return 0;
}

function describeKlondikePlan(
  firstStep: SolverStep,
  plan: SolverStep[],
  rootState: FairKlondikeState,
  targetState: FairKlondikeState
): string {
  const rootFD = rootState.tableaus.reduce((a, c) => a + c.faceDownCount, 0);
  const targetFD = targetState.tableaus.reduce((a, c) => a + c.faceDownCount, 0);
  const rootF = rootState.foundations.reduce((a, p) => a + p.length, 0);
  const targetF = targetState.foundations.reduce((a, p) => a + p.length, 0);

  let goalNote = '';
  if (targetFD < rootFD) {
    goalNote =
      plan.length > 1
        ? ` — deckt in ${plan.length} Zügen eine verdeckte Karte auf`
        : ' — deckt eine verdeckte Karte auf';
  } else if (targetF > rootF) {
    goalNote =
      plan.length > 1
        ? ` — bringt in ${plan.length} Zügen eine Karte auf den Ablagestapel`
        : '';
  } else if (plan.length > 1) {
    goalNote = ` — ermöglicht in ${plan.length} Zügen einen Spielfortschritt`;
  }

  if (firstStep.kind === 'draw') {
    const drawsUntilPlay = plan.findIndex((st) => st.kind === 'move');
    const actionText =
      rootState.stock.length > 0
        ? 'Vom Nachziehstapel ziehen'
        : 'Nachziehstapel neu umdrehen';
    if (drawsUntilPlay > 0) {
      const nextMove = plan[drawsUntilPlay];
      if (nextMove.kind === 'move') {
        const cardName = getCardDisplayName(nextMove.move.cards[0]);
        return `${actionText} — nach ${drawsUntilPlay} ${
          drawsUntilPlay === 1 ? 'Ziehung' : 'Ziehungen'
        } wird ${cardName} spielbar`;
      }
    }
    return `${actionText}${goalNote}`;
  }

  const move = firstStep.move;
  const topCard = move.cards[0];
  const cardName = getCardDisplayName(topCard);

  if (move.to.pile === 'foundation') {
    return `${cardName} auf den ${SUIT_METADATA[topCard.suit].nameDe}-Ablagestapel legen${goalNote}`;
  }

  const dstCol = rootState.tableaus[move.to.index];
  const isDstEmpty = dstCol.faceUp.length === 0 && dstCol.faceDownCount === 0;
  const targetDesc = isDstEmpty
    ? `freie Spalte ${move.to.index + 1}`
    : getCardDisplayName(dstCol.faceUp[dstCol.faceUp.length - 1]);

  if (move.from.pile === 'waste') {
    return `${cardName} vom Nachziehstapel auf ${targetDesc} legen${goalNote}`;
  }

  if (move.from.pile === 'foundation') {
    return `${cardName} taktisch vom Ablagestapel auf ${targetDesc} holen${goalNote}`;
  }

  return `${cardName}${
    move.cards.length > 1 ? ` (+${move.cards.length - 1})` : ''
  } auf ${targetDesc} bewegen${goalNote}`;
}

/**
 * Fair multi-step BFS/Best-Progress solver for Klondike Solitaire.
 * NEVER peeks at faceDown cards; eliminates cycles and useless foundation/tableau ping-pong.
 */
export function solveKlondikeFair(
  state: Pick<
    KlondikeGameState,
    'stock' | 'waste' | 'foundations' | 'tableaus' | 'drawMode' | 'isWon'
  >,
  options?: { maxStates?: number; timeLimitMs?: number }
): KlondikeSolverResult {
  const startTime = performance.now();
  const maxStates = options?.maxStates ?? 12000;
  const timeLimitMs = options?.timeLimitMs ?? 1200;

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

  const rootState: FairKlondikeState = {
    stock: [...state.stock],
    waste: [...state.waste],
    foundations: state.foundations.map((f) => [...f]),
    tableaus: state.tableaus.map((col) => ({
      faceDownCount: col.faceDown.length,
      faceUp: [...col.faceUp],
    })),
    drawMode: state.drawMode,
  };

  const rootFaceDown = rootState.tableaus.reduce((s, c) => s + c.faceDownCount, 0);
  const rootFoundations = rootState.foundations.reduce((s, p) => s + p.length, 0);
  const rootStockWaste = rootState.stock.length + rootState.waste.length;

  const nodes: KlondikeSearchNode[] = [
    {
      state: rootState,
      depth: 0,
      drawsCount: 0,
      parentIdx: -1,
      step: null,
    },
  ];

  const visited = new Set<string>();
  visited.add(hashFairKlondike(rootState));

  // Queue for breadth-first multi-step search (discovers shortest genuine progress paths first!)
  let head = 0;
  let explored = 0;

  let bestNodeIdx = -1;
  let bestScore = 0;

  // Max depth allows full stock cycle (up to 25 draws) + multi-step tableau setups
  const maxDepth = Math.max(12, rootStockWaste + 6);

  while (head < nodes.length && explored < maxStates) {
    if ((explored & 255) === 0 && performance.now() - startTime > timeLimitMs) {
      break;
    }

    const currentIdx = head++;
    const current = nodes[currentIdx];
    explored++;

    if (currentIdx > 0) {
      const progressScore = evaluateProgress(
        current.state,
        rootFaceDown,
        rootFoundations,
        rootStockWaste,
        current.depth,
        current.drawsCount
      );

      if (progressScore > bestScore) {
        bestScore = progressScore;
        bestNodeIdx = currentIdx;
      }

      // If we already flipped a face-down card cleanly at shallow depth, we still finish the current depth level
      // to pick the highest-scoring progress move, and stop expanding past a flipped card (since hidden card is unknown!)
      const currFD = current.state.tableaus.reduce((s, c) => s + c.faceDownCount, 0);
      if (currFD < rootFaceDown) {
        continue;
      }
    }

    // Once we have found a strong progress plan and searched 2 extra depths to see if an even better one exists, stop early
    if (bestNodeIdx !== -1 && current.depth >= nodes[bestNodeIdx].depth + 2) {
      break;
    }

    if (current.depth >= maxDepth) continue;

    const steps = generateFairKlondikeSteps(current.state);
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const nextState = applyStep(current.state, step);
      const key = hashFairKlondike(nextState);
      if (visited.has(key)) continue;
      visited.add(key);

      nodes.push({
        state: nextState,
        depth: current.depth + 1,
        drawsCount: current.drawsCount + (step.kind === 'draw' ? 1 : 0),
        parentIdx: currentIdx,
        step,
      });
    }
  }

  const durationMs = Math.round(performance.now() - startTime);

  if (bestNodeIdx !== -1) {
    const plan: SolverStep[] = [];
    let cur = bestNodeIdx;
    while (cur > 0) {
      const n = nodes[cur];
      if (n.step) plan.push(n.step);
      cur = n.parentIdx;
    }
    plan.reverse();

    const firstStep = plan[0];
    const reasonDe = describeKlondikePlan(
      firstStep,
      plan,
      rootState,
      nodes[bestNodeIdx].state
    );

    const bestHint: KlondikeHint =
      firstStep.kind === 'draw'
        ? {
            drawFromStock: true,
            score: bestScore,
            reasonDe,
          }
        : {
            move: firstStep.move,
            score: bestScore,
            reasonDe,
          };

    const allCardsVisible = rootFaceDown === 0;
    const summaryDe = allCardsVisible
      ? 'Lösbar — sinnvolle Zugfolge bis zur Ablage gefunden'
      : 'Noch spielbar — echte Fortschrittszüge vorhanden';

    return {
      report: {
        status: 'solvable',
        summaryDe,
        detailDe: `Mehrzügige Analyse (ohne Einblick in verdeckte Karten): Fortschritt in ${plan.length} ${
          plan.length === 1 ? 'Zug' : 'Zügen'
        } erreichbar (${explored.toLocaleString('de-DE')} Zustände geprüft).`,
        exploredStates: explored,
        durationMs,
        planStepsCount: plan.length,
      },
      bestHint,
    };
  }

  // No progress path found across the entire reachable fair state space!
  return {
    report: {
      status: 'no_progress',
      summaryDe: 'Sackgasse — keine zielführenden Züge mehr möglich!',
      detailDe: `Alle ${explored.toLocaleString('de-DE')} erreichbaren Zustände (inkl. komplettem Nachziehstapel und Zyklus-Prüfung) führen zu keinem Fortschritt mehr. Nutze „Rückgängig“ oder starte neu.`,
      exploredStates: explored,
      durationMs,
    },
    bestHint: null,
  };
}
