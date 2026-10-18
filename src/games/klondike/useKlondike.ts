import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getNextSequentialUnsolvedGameNumber,
  getRandomSolvableGameNumber,
} from '../freecell/deck';
import {
  createInitialKlondikeState,
  drawOrRecycleStock,
  executeKlondikeMove,
  findBestKlondikeQuickMove,
  findNextAnyKlondikeFoundationMove,
  findNextSafeKlondikeAutoMove,
  getAllKlondikeHints,
  isKlondikeAutoCompletable,
  validateKlondikeMove,
} from './engine';
import {
  KlondikeDrawMode,
  KlondikeGameState,
  KlondikeHint,
  KlondikeLocation,
} from './types';

export interface KlondikeStats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  bestMoveCount: number | null;
  solvedGameNumbers: number[];
  lastGameNumber: number;
  preferredDrawMode: KlondikeDrawMode;
}

interface PersistedKlondikeSession {
  gameState: KlondikeGameState;
  elapsedSeconds: number;
}

const KLONDIKE_STATS_KEY = 'win11_klondike_stats_v1';
const KLONDIKE_SESSION_KEY = 'win11_klondike_active_session_v1';

export function loadKlondikeStats(): KlondikeStats {
  try {
    const raw = localStorage.getItem(KLONDIKE_STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KlondikeStats>;
      return {
        gamesPlayed: parsed.gamesPlayed ?? 0,
        gamesWon: parsed.gamesWon ?? 0,
        currentStreak: parsed.currentStreak ?? 0,
        bestMoveCount: parsed.bestMoveCount ?? null,
        solvedGameNumbers: Array.isArray(parsed.solvedGameNumbers)
          ? parsed.solvedGameNumbers
          : [],
        lastGameNumber: parsed.lastGameNumber ?? 1,
        preferredDrawMode: parsed.preferredDrawMode === 3 ? 3 : 1,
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
    preferredDrawMode: 1,
  };
}

function saveKlondikeStats(stats: KlondikeStats): void {
  try {
    localStorage.setItem(KLONDIKE_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

function loadSavedKlondikeSession(
  fallbackSeed: number,
  fallbackDrawMode: KlondikeDrawMode
): PersistedKlondikeSession {
  try {
    const raw = localStorage.getItem(KLONDIKE_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedKlondikeSession;
      if (
        parsed &&
        parsed.gameState &&
        typeof parsed.gameState.gameNumber === 'number' &&
        Array.isArray(parsed.gameState.tableaus) &&
        parsed.gameState.tableaus.length === 7
      ) {
        if (parsed.gameState.isWon) {
          const stats = loadKlondikeStats();
          const solvedSet = new Set(stats.solvedGameNumbers);
          const nextSeed = getNextSequentialUnsolvedGameNumber(
            parsed.gameState.gameNumber,
            solvedSet
          );
          return {
            gameState: createInitialKlondikeState(
              nextSeed,
              parsed.gameState.drawMode || fallbackDrawMode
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
    gameState: createInitialKlondikeState(fallbackSeed, fallbackDrawMode),
    elapsedSeconds: 0,
  };
}

export function useKlondike() {
  const [stats, setStats] = useState<KlondikeStats>(loadKlondikeStats);
  const initialSessionRef = useRef<PersistedKlondikeSession | null>(null);
  if (!initialSessionRef.current) {
    initialSessionRef.current = loadSavedKlondikeSession(
      stats.lastGameNumber || 1,
      stats.preferredDrawMode || 1
    );
  }

  const [gameState, setGameState] = useState<KlondikeGameState>(
    () => initialSessionRef.current!.gameState
  );
  const [selectedLocation, setSelectedLocation] =
    useState<KlondikeLocation | null>(null);
  const [activeHint, setActiveHint] = useState<KlondikeHint | null>(null);
  const [hintIndex, setHintIndex] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    () => initialSessionRef.current!.elapsedSeconds
  );
  const [isAutoCompleting, setIsAutoCompleting] = useState<boolean>(false);
  const [autoFoundationEnabled, setAutoFoundationEnabled] =
    useState<boolean>(true);

  const hintTimeoutRef = useRef<number | null>(null);
  const hasRecordedWinRef = useRef<boolean>(gameState.isWon);

  const clearHint = useCallback(() => {
    if (hintTimeoutRef.current) {
      window.clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setActiveHint(null);
  }, []);

  // Persist active Klondike session & lastGameNumber
  useEffect(() => {
    try {
      const session: PersistedKlondikeSession = {
        gameState,
        elapsedSeconds,
      };
      localStorage.setItem(KLONDIKE_SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore
    }

    setStats((prev) => {
      if (
        prev.lastGameNumber === gameState.gameNumber &&
        prev.preferredDrawMode === gameState.drawMode
      ) {
        return prev;
      }
      const updated: KlondikeStats = {
        ...prev,
        lastGameNumber: gameState.gameNumber,
        preferredDrawMode: gameState.drawMode,
      };
      saveKlondikeStats(updated);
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
      setIsAutoCompleting(false);
      setStats((prev) => {
        const solvedSet = new Set(prev.solvedGameNumbers);
        solvedSet.add(gameState.gameNumber);
        const solvedGameNumbers = Array.from(solvedSet).sort((a, b) => a - b);

        const updated: KlondikeStats = {
          gamesPlayed: prev.gamesPlayed + 1,
          gamesWon: solvedGameNumbers.length,
          currentStreak: prev.currentStreak + 1,
          bestMoveCount:
            prev.bestMoveCount === null
              ? gameState.moveCount
              : Math.min(prev.bestMoveCount, gameState.moveCount),
          solvedGameNumbers,
          lastGameNumber: gameState.gameNumber,
          preferredDrawMode: gameState.drawMode,
        };
        saveKlondikeStats(updated);
        return updated;
      });
    }
  }, [gameState.isWon, gameState.moveCount, gameState.gameNumber, gameState.drawMode]);

  // Safe auto-foundation promotion
  useEffect(() => {
    if (!autoFoundationEnabled || gameState.isWon || isAutoCompleting) {
      return;
    }

    const nextSafeMove = findNextSafeKlondikeAutoMove(gameState);
    if (!nextSafeMove) return;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        const verified = findNextSafeKlondikeAutoMove(prev);
        if (!verified) return prev;
        return executeKlondikeMove(prev, verified);
      });
    }, 160);

    return () => window.clearTimeout(timer);
  }, [gameState, autoFoundationEnabled, isAutoCompleting]);

  // Fast Auto-Complete cascade
  useEffect(() => {
    if (!isAutoCompleting || gameState.isWon) {
      if (gameState.isWon) setIsAutoCompleting(false);
      return;
    }

    const nextMove = findNextAnyKlondikeFoundationMove(gameState);
    if (!nextMove) {
      setIsAutoCompleting(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        const verified = findNextAnyKlondikeFoundationMove(prev);
        if (!verified) return prev;
        return executeKlondikeMove(prev, verified);
      });
    }, 65);

    return () => window.clearTimeout(timer);
  }, [isAutoCompleting, gameState]);

  const startGameByNumber = useCallback(
    (gameNumber: number, drawMode: KlondikeDrawMode = gameState.drawMode) => {
      clearHint();
      setSelectedLocation(null);
      setIsAutoCompleting(false);
      setElapsedSeconds(0);
      setHintIndex(0);
      hasRecordedWinRef.current = false;
      setGameState(createInitialKlondikeState(gameNumber, drawMode));
    },
    [clearHint, gameState.drawMode]
  );

  const startNewRandomGame = useCallback(() => {
    const solvedSet = new Set(stats.solvedGameNumbers);
    const nextSeed = getRandomSolvableGameNumber(
      gameState.gameNumber,
      solvedSet
    );
    startGameByNumber(nextSeed, gameState.drawMode);
  }, [
    gameState.gameNumber,
    gameState.drawMode,
    stats.solvedGameNumbers,
    startGameByNumber,
  ]);

  const startNextSequentialGame = useCallback(() => {
    const solvedSet = new Set(stats.solvedGameNumbers);
    const nextSeed = getNextSequentialUnsolvedGameNumber(
      gameState.gameNumber,
      solvedSet
    );
    startGameByNumber(nextSeed, gameState.drawMode);
  }, [
    gameState.gameNumber,
    gameState.drawMode,
    stats.solvedGameNumbers,
    startGameByNumber,
  ]);

  const restartCurrentGame = useCallback(() => {
    startGameByNumber(gameState.gameNumber, gameState.drawMode);
  }, [gameState.gameNumber, gameState.drawMode, startGameByNumber]);

  const toggleDrawMode = useCallback(() => {
    const nextMode: KlondikeDrawMode = gameState.drawMode === 1 ? 3 : 1;
    startGameByNumber(gameState.gameNumber, nextMode);
  }, [gameState.gameNumber, gameState.drawMode, startGameByNumber]);

  const handleStockClick = useCallback(() => {
    clearHint();
    setSelectedLocation(null);
    setHintIndex(0);
    setGameState((prev) => drawOrRecycleStock(prev));
  }, [clearHint]);

  const undoMove = useCallback(() => {
    clearHint();
    setSelectedLocation(null);
    setIsAutoCompleting(false);

    setGameState((prev) => {
      if (prev.history.length === 0) return prev;
      const last = prev.history[prev.history.length - 1];
      return {
        ...prev,
        stock: [...last.stock],
        waste: [...last.waste],
        foundations: last.foundations.map((f) => [...f]),
        tableaus: last.tableaus.map((col) => ({
          faceDown: [...col.faceDown],
          faceUp: [...col.faceUp],
        })),
        moveCount: last.moveCount,
        history: prev.history.slice(0, prev.history.length - 1),
        isWon: false,
      };
    });
  }, [clearHint]);

  const attemptMove = useCallback(
    (from: KlondikeLocation, to: KlondikeLocation): boolean => {
      const validMove = validateKlondikeMove(gameState, from, to);
      if (!validMove) return false;

      clearHint();
      setSelectedLocation(null);
      setHintIndex(0);
      setGameState((prev) => executeKlondikeMove(prev, validMove));
      return true;
    },
    [gameState, clearHint]
  );

  const attemptQuickMove = useCallback(
    (from: KlondikeLocation): boolean => {
      const bestMove = findBestKlondikeQuickMove(gameState, from);
      if (!bestMove) return false;

      clearHint();
      setSelectedLocation(null);
      setHintIndex(0);
      setGameState((prev) => executeKlondikeMove(prev, bestMove));
      return true;
    },
    [gameState, clearHint]
  );

  const requestHint = useCallback(() => {
    clearHint();
    const allHints = getAllKlondikeHints(gameState);
    if (allHints.length === 0) return;

    const chosen = allHints[hintIndex % allHints.length];
    setHintIndex((prev) => (prev + 1) % allHints.length);
    setActiveHint(chosen);

    hintTimeoutRef.current = window.setTimeout(() => {
      setActiveHint(null);
    }, 3800);
  }, [gameState, hintIndex, clearHint]);

  const triggerAutoComplete = useCallback(() => {
    clearHint();
    setSelectedLocation(null);
    setIsAutoCompleting(true);
  }, [clearHint]);

  const canAutoComplete = isKlondikeAutoCompletable(gameState);
  const isCurrentGameAlreadySolved = stats.solvedGameNumbers.includes(
    gameState.gameNumber
  );

  return {
    gameState,
    selectedLocation,
    setSelectedLocation,
    activeHint,
    elapsedSeconds,
    stats,
    isCurrentGameAlreadySolved,
    canAutoComplete,
    autoFoundationEnabled,
    setAutoFoundationEnabled,
    startGameByNumber,
    startNewRandomGame,
    startNextSequentialGame,
    restartCurrentGame,
    toggleDrawMode,
    handleStockClick,
    undoMove,
    attemptMove,
    attemptQuickMove,
    requestHint,
    triggerAutoComplete,
  };
}

