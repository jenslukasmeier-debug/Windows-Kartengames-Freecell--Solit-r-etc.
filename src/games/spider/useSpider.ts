import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getNextSequentialUnsolvedGameNumber,
  getRandomSolvableGameNumber,
} from '../freecell/deck';
import {
  canDealSpiderStockRow,
  createInitialSpiderState,
  dealSpiderStockRow,
  executeSpiderMove,
  findBestSpiderQuickMove,
  validateSpiderMove,
} from './engine';
import { getPersistedItem, setPersistedItem } from '../../utils/persistentStorage';
import { analyzeSpiderAsync } from '../../solvers/solverClient';
import {
  getNextHintPenalty,
  MAX_HINTS_PER_GAME,
  SolvabilityReport,
} from '../../solvers/types';
import {
  SpiderGameState,
  SpiderHint,
  SpiderLocation,
  SpiderSuitCount,
} from './types';

export interface SpiderStats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  bestMoveCount: number | null;
  solvedGameNumbers: number[];
  lastGameNumber: number;
  preferredSuitCount: SpiderSuitCount;
}

interface PersistedSpiderSession {
  gameState: SpiderGameState;
  elapsedSeconds: number;
  hintsUsed?: number;
  hintPenaltyMoves?: number;
}

const SPIDER_STATS_KEY = 'win11_spider_stats_v1';
const SPIDER_SESSION_KEY = 'win11_spider_active_session_v1';

function getSpiderBoardSignature(state: SpiderGameState): string {
  const t = state.tableaus
    .map((col) => `${col.faceDown.length}:${col.faceUp.map((c) => c.id).join('.')}`)
    .join('|');
  return `${state.gameNumber}#${state.suitCount}#${state.completedSuits.length}#${state.stock.length}#${t}`;
}

export function loadSpiderStats(): SpiderStats {
  try {
    const raw = getPersistedItem(SPIDER_STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SpiderStats>;
      const validSuit =
        parsed.preferredSuitCount === 4
          ? 4
          : parsed.preferredSuitCount === 2
          ? 2
          : 1;
      return {
        gamesPlayed: parsed.gamesPlayed ?? 0,
        gamesWon: parsed.gamesWon ?? 0,
        currentStreak: parsed.currentStreak ?? 0,
        bestMoveCount: parsed.bestMoveCount ?? null,
        solvedGameNumbers: Array.isArray(parsed.solvedGameNumbers)
          ? parsed.solvedGameNumbers
          : [],
        lastGameNumber: parsed.lastGameNumber ?? 1,
        preferredSuitCount: validSuit,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    gamesPlayed: 0,
    gamesWon: 0,
    currentStreak: 0,
    bestMoveCount: null,
    solvedGameNumbers: [],
    lastGameNumber: 1,
    preferredSuitCount: 1,
  };
}

function saveSpiderStats(stats: SpiderStats): void {
  setPersistedItem(SPIDER_STATS_KEY, JSON.stringify(stats));
}

function loadSavedSpiderSession(
  fallbackSeed: number,
  fallbackSuitCount: SpiderSuitCount
): PersistedSpiderSession {
  try {
    const raw = getPersistedItem(SPIDER_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedSpiderSession;
      if (
        parsed &&
        parsed.gameState &&
        typeof parsed.gameState.gameNumber === 'number' &&
        Array.isArray(parsed.gameState.tableaus) &&
        parsed.gameState.tableaus.length === 10
      ) {
        if (parsed.gameState.isWon) {
          const stats = loadSpiderStats();
          const solvedSet = new Set(stats.solvedGameNumbers);
          const nextSeed = getNextSequentialUnsolvedGameNumber(
            parsed.gameState.gameNumber,
            solvedSet
          );
          return {
            gameState: createInitialSpiderState(
              nextSeed,
              parsed.gameState.suitCount || fallbackSuitCount
            ),
            elapsedSeconds: 0,
            hintsUsed: 0,
            hintPenaltyMoves: 0,
          };
        }
        return {
          gameState: parsed.gameState,
          elapsedSeconds:
            typeof parsed.elapsedSeconds === 'number' ? parsed.elapsedSeconds : 0,
          hintsUsed:
            typeof parsed.hintsUsed === 'number' ? parsed.hintsUsed : 0,
          hintPenaltyMoves:
            typeof parsed.hintPenaltyMoves === 'number'
              ? parsed.hintPenaltyMoves
              : 0,
        };
      }
    }
  } catch {
    // ignore
  }

  return {
    gameState: createInitialSpiderState(fallbackSeed, fallbackSuitCount),
    elapsedSeconds: 0,
    hintsUsed: 0,
    hintPenaltyMoves: 0,
  };
}

export function useSpider() {
  const [stats, setStats] = useState<SpiderStats>(loadSpiderStats);
  const initialSessionRef = useRef<PersistedSpiderSession | null>(null);
  if (!initialSessionRef.current) {
    initialSessionRef.current = loadSavedSpiderSession(
      stats.lastGameNumber || 1,
      stats.preferredSuitCount || 1
    );
  }

  const [gameState, setGameState] = useState<SpiderGameState>(
    () => initialSessionRef.current!.gameState
  );
  const [selectedLocation, setSelectedLocation] =
    useState<SpiderLocation | null>(null);
  const [activeHint, setActiveHint] = useState<SpiderHint | null>(null);
  const [hintsUsed, setHintsUsed] = useState<number>(
    () => initialSessionRef.current!.hintsUsed ?? 0
  );
  const [hintPenaltyMoves, setHintPenaltyMoves] = useState<number>(
    () => initialSessionRef.current!.hintPenaltyMoves ?? 0
  );
  const [hintNoticeMessage, setHintNoticeMessage] = useState<string | null>(null);
  const [isAnalyzingHint, setIsAnalyzingHint] = useState<boolean>(false);
  const [solvabilityReport, setSolvabilityReport] =
    useState<SolvabilityReport | null>(null);
  const [isCheckingSolvability, setIsCheckingSolvability] =
    useState<boolean>(false);

  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    () => initialSessionRef.current!.elapsedSeconds
  );
  const [stockWarningMessage, setStockWarningMessage] = useState<string | null>(
    null
  );

  const hintTimeoutRef = useRef<number | null>(null);
  const warningTimeoutRef = useRef<number | null>(null);
  const noticeTimeoutRef = useRef<number | null>(null);
  const hasRecordedWinRef = useRef<boolean>(gameState.isWon);
  const solverGenerationRef = useRef<number>(0);
  const paidHintCacheRef = useRef<{
    signature: string;
    hint: SpiderHint;
  } | null>(null);

  const totalMoveCount = gameState.moveCount + hintPenaltyMoves;
  const hintsRemaining = Math.max(0, MAX_HINTS_PER_GAME - hintsUsed);
  const nextHintPenalty = getNextHintPenalty(hintsUsed);

  const clearHint = useCallback(() => {
    if (hintTimeoutRef.current) {
      window.clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setActiveHint(null);
  }, []);

  const clearTransientFeedback = useCallback(() => {
    solverGenerationRef.current++;
    clearHint();
    setIsAnalyzingHint(false);
    setIsCheckingSolvability(false);
    setSolvabilityReport(null);
    setHintNoticeMessage(null);
  }, [clearHint]);

  const showTemporaryNotice = useCallback((msg: string) => {
    if (noticeTimeoutRef.current) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    setHintNoticeMessage(msg);
    noticeTimeoutRef.current = window.setTimeout(() => {
      setHintNoticeMessage(null);
    }, 3800);
  }, []);

  // Persist active Spider session, hint economy & lastGameNumber
  useEffect(() => {
    const session: PersistedSpiderSession = {
      gameState,
      elapsedSeconds,
      hintsUsed,
      hintPenaltyMoves,
    };
    setPersistedItem(SPIDER_SESSION_KEY, JSON.stringify(session));

    setStats((prev) => {
      if (
        prev.lastGameNumber === gameState.gameNumber &&
        prev.preferredSuitCount === gameState.suitCount
      ) {
        return prev;
      }
      const updated: SpiderStats = {
        ...prev,
        lastGameNumber: gameState.gameNumber,
        preferredSuitCount: gameState.suitCount,
      };
      saveSpiderStats(updated);
      return updated;
    });
  }, [gameState, elapsedSeconds, hintsUsed, hintPenaltyMoves]);

  // Game Timer
  useEffect(() => {
    if (gameState.moveCount === 0 || gameState.isWon) {
      return;
    }
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [gameState.moveCount, gameState.isWon]);

  // Persist solved game numbers on win using totalMoveCount
  useEffect(() => {
    if (gameState.isWon && !hasRecordedWinRef.current) {
      hasRecordedWinRef.current = true;
      setSolvabilityReport(null);
      setStats((prev) => {
        const solvedSet = new Set(prev.solvedGameNumbers);
        solvedSet.add(gameState.gameNumber);
        const solvedGameNumbers = Array.from(solvedSet).sort((a, b) => a - b);

        const updated: SpiderStats = {
          gamesPlayed: prev.gamesPlayed + 1,
          gamesWon: solvedGameNumbers.length,
          currentStreak: prev.currentStreak + 1,
          bestMoveCount:
            prev.bestMoveCount === null
              ? totalMoveCount
              : Math.min(prev.bestMoveCount, totalMoveCount),
          solvedGameNumbers,
          lastGameNumber: gameState.gameNumber,
          preferredSuitCount: gameState.suitCount,
        };
        saveSpiderStats(updated);
        return updated;
      });
    }
  }, [
    gameState.isWon,
    totalMoveCount,
    gameState.gameNumber,
    gameState.suitCount,
  ]);

  const startGameByNumber = useCallback(
    (
      gameNumber: number,
      suitCount: SpiderSuitCount = gameState.suitCount
    ) => {
      clearTransientFeedback();
      paidHintCacheRef.current = null;
      setSelectedLocation(null);
      setStockWarningMessage(null);
      setElapsedSeconds(0);
      setHintsUsed(0);
      setHintPenaltyMoves(0);
      hasRecordedWinRef.current = false;
      setGameState(createInitialSpiderState(gameNumber, suitCount));
    },
    [clearTransientFeedback, gameState.suitCount]
  );

  const startNewRandomGame = useCallback(() => {
    const solvedSet = new Set(stats.solvedGameNumbers);
    const nextSeed = getRandomSolvableGameNumber(
      gameState.gameNumber,
      solvedSet
    );
    startGameByNumber(nextSeed, gameState.suitCount);
  }, [
    gameState.gameNumber,
    gameState.suitCount,
    stats.solvedGameNumbers,
    startGameByNumber,
  ]);

  const startNextSequentialGame = useCallback(() => {
    const solvedSet = new Set(stats.solvedGameNumbers);
    const nextSeed = getNextSequentialUnsolvedGameNumber(
      gameState.gameNumber,
      solvedSet
    );
    startGameByNumber(nextSeed, gameState.suitCount);
  }, [
    gameState.gameNumber,
    gameState.suitCount,
    stats.solvedGameNumbers,
    startGameByNumber,
  ]);

  const restartCurrentGame = useCallback(() => {
    startGameByNumber(gameState.gameNumber, gameState.suitCount);
  }, [gameState.gameNumber, gameState.suitCount, startGameByNumber]);

  const changeSuitCount = useCallback(
    (nextSuitCount: SpiderSuitCount) => {
      if (nextSuitCount === gameState.suitCount) return;
      startGameByNumber(gameState.gameNumber, nextSuitCount);
    },
    [gameState.gameNumber, gameState.suitCount, startGameByNumber]
  );

  const handleDealStockRow = useCallback(() => {
    clearTransientFeedback();
    setSelectedLocation(null);

    const check = canDealSpiderStockRow(gameState);
    if (!check.allowed) {
      if (check.reasonDe) {
        setStockWarningMessage(check.reasonDe);
        if (warningTimeoutRef.current) {
          window.clearTimeout(warningTimeoutRef.current);
        }
        warningTimeoutRef.current = window.setTimeout(() => {
          setStockWarningMessage(null);
        }, 4000);
      }
      return;
    }

    setStockWarningMessage(null);
    setGameState((prev) => dealSpiderStockRow(prev));
  }, [gameState, clearTransientFeedback]);

  /**
   * Undoes the last move (hints used & hint penalty moves are NOT refunded!)
   */
  const undoMove = useCallback(() => {
    clearTransientFeedback();
    setSelectedLocation(null);
    setStockWarningMessage(null);

    setGameState((prev) => {
      if (prev.history.length === 0) return prev;
      const last = prev.history[prev.history.length - 1];
      return {
        ...prev,
        tableaus: last.tableaus.map((col) => ({
          faceDown: [...col.faceDown],
          faceUp: [...col.faceUp],
        })),
        stock: [...last.stock],
        completedSuits: [...last.completedSuits],
        moveCount: last.moveCount,
        history: prev.history.slice(0, prev.history.length - 1),
        isWon: false,
      };
    });
  }, [clearTransientFeedback]);

  const attemptMove = useCallback(
    (from: SpiderLocation, to: SpiderLocation): boolean => {
      const validMove = validateSpiderMove(gameState, from, to);
      if (!validMove) return false;

      clearTransientFeedback();
      setSelectedLocation(null);
      setStockWarningMessage(null);
      setGameState((prev) => executeSpiderMove(prev, validMove));
      return true;
    },
    [gameState, clearTransientFeedback]
  );

  const attemptQuickMove = useCallback(
    (from: SpiderLocation): boolean => {
      const bestMove = findBestSpiderQuickMove(gameState, from);
      if (!bestMove) return false;

      clearTransientFeedback();
      setSelectedLocation(null);
      setStockWarningMessage(null);
      setGameState((prev) => executeSpiderMove(prev, bestMove));
      return true;
    },
    [gameState, clearTransientFeedback]
  );

  /**
   * Fair Multi-Step Hint via Web Worker Solver (max 5 hints, progressive +2/+4/+6/+8/+10 penalty)
   */
  const requestHint = useCallback(async () => {
    if (gameState.isWon || isAnalyzingHint) return;

    const sig = getSpiderBoardSignature(gameState);
    if (paidHintCacheRef.current && paidHintCacheRef.current.signature === sig) {
      clearHint();
      setActiveHint(paidHintCacheRef.current.hint);
      hintTimeoutRef.current = window.setTimeout(() => {
        setActiveHint(null);
      }, 5000);
      return;
    }

    if (hintsUsed >= MAX_HINTS_PER_GAME) {
      showTemporaryNotice(
        `Hinweis-Limit erreicht: Alle ${MAX_HINTS_PER_GAME} Hinweise für dieses Spiel wurden bereits genutzt.`
      );
      return;
    }

    clearHint();
    setHintNoticeMessage(null);
    setStockWarningMessage(null);
    setIsAnalyzingHint(true);
    const generation = ++solverGenerationRef.current;

    const result = await analyzeSpiderAsync(gameState, 'hint');
    if (solverGenerationRef.current !== generation) {
      return;
    }

    setIsAnalyzingHint(false);

    if (result.bestHint) {
      const penalty = getNextHintPenalty(hintsUsed);
      setHintsUsed((prev) => prev + 1);
      setHintPenaltyMoves((prev) => prev + penalty);

      const enrichedHint: SpiderHint = {
        ...result.bestHint,
        reasonDe: `${result.bestHint.reasonDe} (+${penalty} Strafzüge)`,
      };
      paidHintCacheRef.current = { signature: sig, hint: enrichedHint };
      setActiveHint(enrichedHint);

      hintTimeoutRef.current = window.setTimeout(() => {
        setActiveHint(null);
      }, 6000);
    } else {
      setSolvabilityReport(result.report);
    }
  }, [gameState, isAnalyzingHint, hintsUsed, clearHint, showTemporaryNotice]);

  /**
   * On-Demand Solvability / Deadlock Check (Fair, no hint cost, no move spoilers)
   */
  const checkSolvability = useCallback(async () => {
    if (gameState.isWon || isCheckingSolvability) return;

    setHintNoticeMessage(null);
    setStockWarningMessage(null);
    setIsCheckingSolvability(true);
    const generation = ++solverGenerationRef.current;

    const result = await analyzeSpiderAsync(gameState, 'check');
    if (solverGenerationRef.current !== generation) {
      return;
    }

    setIsCheckingSolvability(false);
    setSolvabilityReport(result.report);
  }, [gameState, isCheckingSolvability]);

  const dismissSolvabilityReport = useCallback(() => {
    setSolvabilityReport(null);
  }, []);

  const isCurrentGameAlreadySolved = stats.solvedGameNumbers.includes(
    gameState.gameNumber
  );

  return {
    gameState,
    totalMoveCount,
    hintsUsed,
    hintsRemaining,
    maxHints: MAX_HINTS_PER_GAME,
    hintPenaltyMoves,
    nextHintPenalty,
    hintNoticeMessage,
    isAnalyzingHint,
    solvabilityReport,
    isCheckingSolvability,
    selectedLocation,
    setSelectedLocation,
    activeHint,
    stockWarningMessage,
    elapsedSeconds,
    stats,
    isCurrentGameAlreadySolved,
    startGameByNumber,
    startNewRandomGame,
    startNextSequentialGame,
    restartCurrentGame,
    changeSuitCount,
    handleDealStockRow,
    undoMove,
    attemptMove,
    attemptQuickMove,
    requestHint,
    checkSolvability,
    dismissSolvabilityReport,
  };
}
