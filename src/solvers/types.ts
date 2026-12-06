import { FreeCellGameState, HintSuggestion } from '../games/freecell/types';
import { KlondikeGameState, KlondikeHint } from '../games/klondike/types';
import { SpiderGameState, SpiderHint } from '../games/spider/types';

export const MAX_HINTS_PER_GAME = 5;

/**
 * Progressive hint penalty:
 * 1st hint: +2 moves
 * 2nd hint: +4 moves
 * 3rd hint: +6 moves
 * 4th hint: +8 moves
 * 5th hint: +10 moves
 */
export function getNextHintPenalty(hintsUsed: number): number {
  if (hintsUsed >= MAX_HINTS_PER_GAME) return 0;
  return (hintsUsed + 1) * 2;
}

export type SolvabilityStatus =
  | 'idle'
  | 'analyzing'
  | 'solvable'
  | 'likely_solvable'
  | 'no_progress'
  | 'unsolvable';

export interface SolvabilityReport {
  status: SolvabilityStatus;
  summaryDe: string;
  detailDe: string;
  exploredStates: number;
  durationMs: number;
  planStepsCount?: number;
}

export interface FreeCellSolverResult {
  report: SolvabilityReport;
  bestHint: HintSuggestion | null;
}

export interface KlondikeSolverResult {
  report: SolvabilityReport;
  bestHint: KlondikeHint | null;
}

export interface SpiderSolverResult {
  report: SolvabilityReport;
  bestHint: SpiderHint | null;
}

export type SolverWorkerRequest =
  | {
      requestId: number;
      game: 'freecell';
      mode: 'hint' | 'check';
      state: Pick<FreeCellGameState, 'tableaus' | 'freeCells' | 'foundations' | 'gameNumber' | 'moveCount' | 'isWon' | 'isDeadlock'>;
    }
  | {
      requestId: number;
      game: 'klondike';
      mode: 'hint' | 'check';
      state: Pick<KlondikeGameState, 'stock' | 'waste' | 'foundations' | 'tableaus' | 'drawMode' | 'gameNumber' | 'moveCount' | 'isWon'>;
    }
  | {
      requestId: number;
      game: 'spider';
      mode: 'hint' | 'check';
      state: Pick<SpiderGameState, 'tableaus' | 'stock' | 'completedSuits' | 'suitCount' | 'gameNumber' | 'moveCount' | 'isWon'>;
    };

export type SolverWorkerResponse =
  | {
      requestId: number;
      game: 'freecell';
      result: FreeCellSolverResult;
    }
  | {
      requestId: number;
      game: 'klondike';
      result: KlondikeSolverResult;
    }
  | {
      requestId: number;
      game: 'spider';
      result: SpiderSolverResult;
    };
