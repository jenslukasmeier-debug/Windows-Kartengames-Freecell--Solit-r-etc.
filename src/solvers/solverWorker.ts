import { solveFreeCell } from './freecellSolver';
import { solveKlondikeFair } from './klondikeSolver';
import { solveSpiderFair } from './spiderSolver';
import { SolverWorkerRequest, SolverWorkerResponse } from './types';

self.onmessage = (event: MessageEvent<SolverWorkerRequest>) => {
  const req = event.data;

  if (req.game === 'freecell') {
    const result = solveFreeCell(req.state, {
      maxStates: req.mode === 'check' ? 50000 : 40000,
      timeLimitMs: req.mode === 'check' ? 2000 : 1500,
    });
    const response: SolverWorkerResponse = {
      requestId: req.requestId,
      game: 'freecell',
      result,
    };
    self.postMessage(response);
    return;
  }

  if (req.game === 'klondike') {
    const result = solveKlondikeFair(req.state, {
      maxStates: req.mode === 'check' ? 16000 : 12000,
      timeLimitMs: req.mode === 'check' ? 1500 : 1200,
    });
    const response: SolverWorkerResponse = {
      requestId: req.requestId,
      game: 'klondike',
      result,
    };
    self.postMessage(response);
    return;
  }

  if (req.game === 'spider') {
    const result = solveSpiderFair(req.state, {
      maxDepth: req.mode === 'check' ? 6 : 5,
      beamWidth: req.mode === 'check' ? 75 : 65,
      timeLimitMs: req.mode === 'check' ? 1500 : 1200,
    });
    const response: SolverWorkerResponse = {
      requestId: req.requestId,
      game: 'spider',
      result,
    };
    self.postMessage(response);
  }
};
