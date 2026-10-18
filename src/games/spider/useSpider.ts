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
  getAllSpiderHints,
  validateSpiderMove,
} from './engine';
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
}

const SPIDER_STATS_KEY = 'win11_spider_stats_v1';
const SPIDER_SESSION_KEY = 'win11_spider_active_session_v1';

export function loadSpiderStats(): SpiderStats {
  try {
    const raw = localStorage.getItem(SPIDER_STATS_KEY);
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
  try {
    localStorage.setItem(SPIDER_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

function loadSavedSpiderSession(
  fallbackSeed: number,
  fallbackSuitCount: SpiderSuitCount
): PersistedSpiderSession {
  try {
    const raw = localStorage.getItem(SPIDER_SESSION_KEY);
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
          };
        }
        return {
          gameState: parsed.gameState,
          elapsedSeconds:
            typeof parsed.elapsedSeconds === 'number' ? parsed.elapsedSeconds : 0,
        };
      }
    }
  } catch {
    // ignore
  }

  return {
    gameState: createInitialSpiderState(fallbackSeed, fallbackSuitCount),
    elapsedSeconds: 0,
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
  const [hintIndex, setHintIndex] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    () => initialSessionRef.current!.elapsedSeconds
  );
  const [stockWarningMessage, setStockWarningMessage] = useState<string | null>(
    null
  );

  const hintTimeoutRef = useRef<number | null>(null);
  const warningTimeoutRef = useRef<number | null>(null);
  const hasRecordedWinRef = useRef<boolean>(gameState.isWon);

  const clearHint = useCallback(() => {
    if (hintTimeoutRef.current) {
      window.clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setActiveHint(null);
  }, []);

  // Persist active Spider session & lastGameNumber
  useEffect(() => {
    try {
      const session: PersistedSpiderSession = {
        gameState,
        elapsedSeconds,
      };
      localStorage.setItem(SPIDER_SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore
    }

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
  }, [gameState, elapsedSeconds]);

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

  // Persist solved game numbers on win
  useEffect(() => {
    if (gameState.isWon && !hasRecordedWinRef.current) {
      hasRecordedWinRef.current = true;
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
              ? gameState.moveCount
              : Math.min(prev.bestMoveCount, gameState.moveCount),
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
    gameState.moveCount,
    gameState.gameNumber,
    gameState.suitCount,
  ]);

  const startGameByNumber = useCallback(
    (
      gameNumber: number,
      suitCount: SpiderSuitCount = gameState.suitCount
    ) => {
      clearHint();
      setSelectedLocation(null);
      setStockWarningMessage(null);
      setElapsedSeconds(0);
      setHintIndex(0);
      hasRecordedWinRef.current = false;
      setGameState(createInitialSpiderState(gameNumber, suitCount));
    },
    [clearHint, gameState.suitCount]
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
    clearHint();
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
    setHintIndex(0);
    setGameState((prev) => dealSpiderStockRow(prev));
  }, [gameState, clearHint]);

  const undoMove = useCallback(() => {
    clearHint();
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
  }, [clearHint]);

  const attemptMove = useCallback(
    (from: SpiderLocation, to: SpiderLocation): boolean => {
      const validMove = validateSpiderMove(gameState, from, to);
      if (!validMove) return false;

      clearHint();
      setSelectedLocation(null);
      setStockWarningMessage(null);
      setHintIndex(0);
      setGameState((prev) => executeSpiderMove(prev, validMove));
      return true;
    },
    [gameState, clearHint]
  );

  const attemptQuickMove = useCallback(
    (from: SpiderLocation): boolean => {
      const bestMove = findBestSpiderQuickMove(gameState, from);
      if (!bestMove) return false;

      clearHint();
      setSelectedLocation(null);
      setStockWarningMessage(null);
      setHintIndex(0);
      setGameState((prev) => executeSpiderMove(prev, bestMove));
      return true;
    },
    [gameState, clearHint]
  );

  const requestHint = useCallback(() => {
    clearHint();
    const allHints = getAllSpiderHints(gameState);
    if (allHints.length === 0) return;

    const chosen = allHints[hintIndex % allHints.length];
    setHintIndex((prev) => (prev + 1) % allHints.length);
    setActiveHint(chosen);

    hintTimeoutRef.current = window.setTimeout(() => {
      setActiveHint(null);
    }, 3800);
  }, [gameState, hintIndex, clearHint]);

  const isCurrentGameAlreadySolved = stats.solvedGameNumbers.includes(
    gameState.gameNumber
  );

  return {
    gameState,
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
  };
}

