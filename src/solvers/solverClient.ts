import { FreeCellGameState } from '../games/freecell/types';
import { KlondikeGameState } from '../games/klondike/types';
import { SpiderGameState } from '../games/spider/types';
import { solveFreeCell } from './freecellSolver';
import { solveKlondikeFair } from './klondikeSolver';
import { solveSpiderFair } from './spiderSolver';
import SolverWorker from './solverWorker?worker&inline';
import {
  FreeCellSolverResult,
  KlondikeSolverResult,
  SolverWorkerRequest,
  SolverWorkerResponse,
  SpiderSolverResult,
} from './types';

let workerInstance: Worker | null = null;
let nextRequestId = 1;

const pendingResolvers = new Map<
  number,
  (response: SolverWorkerResponse) => void
>();

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') {
    return null;
  }
  if (!workerInstance) {
    try {
      workerInstance = new SolverWorker();
      workerInstance.onmessage = (event: MessageEvent<SolverWorkerResponse>) => {
        const res = event.data;
        const resolver = pendingResolvers.get(res.requestId);
        if (resolver) {
          pendingResolvers.delete(res.requestId);
          resolver(res);
        }
      };
      workerInstance.onerror = (err) => {
        console.error('Solver worker error:', err);
      };
    } catch {
      return null;
    }
  }
  return workerInstance;
}

function dispatchToWorker<T extends SolverWorkerResponse>(
  req: SolverWorkerRequest
): Promise<T> {
  const worker = getWorker();
  if (!worker) {
    // Graceful synchronous fallback (e.g. non-browser test environments)
    return new Promise((resolve) => {
      if (req.game === 'freecell') {
        resolve({
          requestId: req.requestId,
          game: 'freecell',
          result: solveFreeCell(req.state),
        } as T);
      } else if (req.game === 'klondike') {
        resolve({
          requestId: req.requestId,
          game: 'klondike',
          result: solveKlondikeFair(req.state),
        } as T);
      } else {
        resolve({
          requestId: req.requestId,
          game: 'spider',
          result: solveSpiderFair(req.state),
        } as T);
      }
    });
  }

  return new Promise((resolve) => {
    pendingResolvers.set(req.requestId, (res) => resolve(res as T));
    worker.postMessage(req);
  });
}

export async function analyzeFreeCellAsync(
  state: FreeCellGameState,
  mode: 'hint' | 'check'
): Promise<FreeCellSolverResult> {
  const requestId = nextRequestId++;
  const res = await dispatchToWorker<
    Extract<SolverWorkerResponse, { game: 'freecell' }>
  >({
    requestId,
    game: 'freecell',
    mode,
    state: {
      gameNumber: state.gameNumber,
      tableaus: state.tableaus,
      freeCells: state.freeCells,
      foundations: state.foundations,
      moveCount: state.moveCount,
      isWon: state.isWon,
      isDeadlock: state.isDeadlock,
    },
  });
  return res.result;
}

export async function analyzeKlondikeAsync(
  state: KlondikeGameState,
  mode: 'hint' | 'check'
): Promise<KlondikeSolverResult> {
  const requestId = nextRequestId++;
  const res = await dispatchToWorker<
    Extract<SolverWorkerResponse, { game: 'klondike' }>
  >({
    requestId,
    game: 'klondike',
    mode,
    state: {
      gameNumber: state.gameNumber,
      drawMode: state.drawMode,
      stock: state.stock,
      waste: state.waste,
      foundations: state.foundations,
      tableaus: state.tableaus,
      moveCount: state.moveCount,
      isWon: state.isWon,
    },
  });
  return res.result;
}

export async function analyzeSpiderAsync(
  state: SpiderGameState,
  mode: 'hint' | 'check'
): Promise<SpiderSolverResult> {
  const requestId = nextRequestId++;
  const res = await dispatchToWorker<
    Extract<SolverWorkerResponse, { game: 'spider' }>
  >({
    requestId,
    game: 'spider',
    mode,
    state: {
      gameNumber: state.gameNumber,
      suitCount: state.suitCount,
      tableaus: state.tableaus,
      stock: state.stock,
      completedSuits: state.completedSuits,
      moveCount: state.moveCount,
      isWon: state.isWon,
    },
  });
  return res.result;
}
