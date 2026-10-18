import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getNextSequentialUnsolvedGameNumber,
  getRandomSolvableGameNumber,
} from './deck';
import {
  createInitialGameState,
  executeMove,
  findBestQuickMoveFrom,
  findNextAnyFoundationMove,
  findNextSafeAutoFoundationMove,
  getAllRankedHints,
  hasAnyValidMove,
  isTriviallyAutoCompletable,
  validateMove,
} from './engine';
import { getPersistedItem, setPersistedItem } from '../../utils/persistentStorage';
import { CardLocation, FreeCellGameState, HintSuggestion } from './types';

export interface FreeCellStats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  bestMoveCount: number | null;
  solvedGameNumbers: number[];
  lastGameNumber: number;
}

interface PersistedSession {
  gameState: FreeCellGameState;
  elapsedSeconds: number;
}

const STATS_STORAGE_KEY = 'win11_freecell_stats_v2';
const LEGACY_STATS_KEY_V1 = 'win11_freecell_stats_v1';
const SESSION_STORAGE_KEY = 'win11_freecell_active_session_v1';

function loadStats(): FreeCellStats {
  try {
    const raw =
      getPersistedItem(STATS_STORAGE_KEY) ??
      getPersistedItem(LEGACY_STATS_KEY_V1);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FreeCellStats>;
      return {
        gamesPlayed: parsed.gamesPlayed ?? 0,
        gamesWon: parsed.gamesWon ?? 0,
        currentStreak: parsed.currentStreak ?? 0,
        bestMoveCount: parsed.bestMoveCount ?? null,
        solvedGameNumbers: Array.isArray(parsed.solvedGameNumbers)
          ? parsed.solvedGameNumbers
          : [],
        lastGameNumber: parsed.lastGameNumber ?? 1,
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
  };
}

function saveStatsToStorage(stats: FreeCellStats): void {
  setPersistedItem(STATS_STORAGE_KEY, JSON.stringify(stats));
}

function loadSavedSession(fallbackSeed: number): PersistedSession {
  try {
    const raw = getPersistedItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedSession;
      if (
        parsed &&
        parsed.gameState &&
        typeof parsed.gameState.gameNumber === 'number' &&
        Array.isArray(parsed.gameState.tableaus) &&
        parsed.gameState.tableaus.length === 8
      ) {
        // If the saved game was already finished (won), start the next unsolved game automatically
        if (parsed.gameState.isWon) {
          const stats = loadStats();
          const solvedSet = new Set(stats.solvedGameNumbers);
          const nextSeed = getNextSequentialUnsolvedGameNumber(
            parsed.gameState.gameNumber,
            solvedSet
          );
          return {
            gameState: createInitialGameState(nextSeed),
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
    // ignore storage errors
  }

  return {
    gameState: createInitialGameState(fallbackSeed),
    elapsedSeconds: 0,
  };
}

export function useFreeCell() {
  const [stats, setStats] = useState<FreeCellStats>(loadStats);
  const initialSessionRef = useRef<PersistedSession | null>(null);
  if (!initialSessionRef.current) {
    initialSessionRef.current = loadSavedSession(stats.lastGameNumber || 1);
  }

  const [gameState, setGameState] = useState<FreeCellGameState>(
    () => initialSessionRef.current!.gameState
  );
  const [selectedLocation, setSelectedLocation] = useState<CardLocation | null>(null);
  const [activeHint, setActiveHint] = useState<HintSuggestion | null>(null);
  const [hintIndex, setHintIndex] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(
    () => initialSessionRef.current!.elapsedSeconds
  );
  const [isAutoCompleting, setIsAutoCompleting] = useState<boolean>(false);
  const [autoFoundationEnabled, setAutoFoundationEnabled] = useState<boolean>(true);

  const hintTimeoutRef = useRef<number | null>(null);
  const hasRecordedWinRef = useRef<boolean>(gameState.isWon);

  // Clear temporary hint highlight
  const clearHint = useCallback(() => {
    if (hintTimeoutRef.current) {
      window.clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setActiveHint(null);
  }, []);

  // Persist current active game session & lastGameNumber automatically
  useEffect(() => {
    const session: PersistedSession = {
      gameState,
      elapsedSeconds,
    };
    setPersistedItem(SESSION_STORAGE_KEY, JSON.stringify(session));

    setStats((prev) => {
      if (prev.lastGameNumber === gameState.gameNumber) return prev;
      const updated = { ...prev, lastGameNumber: gameState.gameNumber };
      saveStatsToStorage(updated);
      return updated;
    });
  }, [gameState, elapsedSeconds]);

  // Game Timer: starts after first move and stops when won or deadlocked
  useEffect(() => {
    if (gameState.moveCount === 0 || gameState.isWon || gameState.isDeadlock) {
      return;
    }
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [gameState.moveCount, gameState.isWon, gameState.isDeadlock]);

  // Persist win statistics and add gameNumber to solvedGameNumbers
  useEffect(() => {
    if (gameState.isWon && !hasRecordedWinRef.current) {
      hasRecordedWinRef.current = true;
      setIsAutoCompleting(false);
      setStats((prev) => {
        const solvedSet = new Set(prev.solvedGameNumbers);
        solvedSet.add(gameState.gameNumber);
        const solvedGameNumbers = Array.from(solvedSet).sort((a, b) => a - b);

        const updated: FreeCellStats = {
          gamesPlayed: prev.gamesPlayed + 1,
          gamesWon: solvedGameNumbers.length,
          currentStreak: prev.currentStreak + 1,
          bestMoveCount:
            prev.bestMoveCount === null
              ? gameState.moveCount
              : Math.min(prev.bestMoveCount, gameState.moveCount),
          solvedGameNumbers,
          lastGameNumber: gameState.gameNumber,
        };
        saveStatsToStorage(updated);
        return updated;
      });
    }
  }, [gameState.isWon, gameState.moveCount, gameState.gameNumber]);

  // Safe automatic foundation promotion (Aces, 2s, and safe higher cards)
  useEffect(() => {
    if (!autoFoundationEnabled || gameState.isWon || isAutoCompleting) {
      return;
    }

    const nextSafeMove = findNextSafeAutoFoundationMove(gameState);
    if (!nextSafeMove) return;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        const verifiedMove = findNextSafeAutoFoundationMove(prev);
        if (!verifiedMove) return prev;
        return executeMove(prev, verifiedMove);
      });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [gameState, autoFoundationEnabled, isAutoCompleting]);

  // Fast Auto-Complete cascade when triggered by user
  useEffect(() => {
    if (!isAutoCompleting || gameState.isWon) {
      if (gameState.isWon) setIsAutoCompleting(false);
      return;
    }

    const nextMove = findNextAnyFoundationMove(gameState);
    if (!nextMove) {
      setIsAutoCompleting(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        const verified = findNextAnyFoundationMove(prev);
        if (!verified) return prev;
        return executeMove(prev, verified);
      });
    }, 65);

    return () => window.clearTimeout(timer);
  }, [isAutoCompleting, gameState]);

  /**
   * Starts a specific game by Game-ID (Seed)
   */
  const startGameByNumber = useCallback(
    (gameNumber: number) => {
      clearHint();
      setSelectedLocation(null);
      setIsAutoCompleting(false);
      setElapsedSeconds(0);
      setHintIndex(0);
      hasRecordedWinRef.current = false;
      setGameState(createInitialGameState(gameNumber));
    },
    [clearHint]
  );

  /**
   * Starts a new random solvable deal that has NOT been solved yet
   */
  const startNewRandomGame = useCallback(() => {
    const solvedSet = new Set(stats.solvedGameNumbers);
    const nextSeed = getRandomSolvableGameNumber(gameState.gameNumber, solvedSet);
    startGameByNumber(nextSeed);
  }, [gameState.gameNumber, stats.solvedGameNumbers, startGameByNumber]);

  /**
   * Starts the next sequential unsolved game (e.g., #1 -> #2 -> #3)
   */
  const startNextSequentialGame = useCallback(() => {
    const solvedSet = new Set(stats.solvedGameNumbers);
    const nextSeed = getNextSequentialUnsolvedGameNumber(
      gameState.gameNumber,
      solvedSet
    );
    startGameByNumber(nextSeed);
  }, [gameState.gameNumber, stats.solvedGameNumbers, startGameByNumber]);

  /**
   * Restarts the current game seed from the beginning
   */
  const restartCurrentGame = useCallback(() => {
    startGameByNumber(gameState.gameNumber);
  }, [gameState.gameNumber, startGameByNumber]);

  /**
   * Undoes the last move
   */
  const undoMove = useCallback(() => {
    clearHint();
    setSelectedLocation(null);
    setIsAutoCompleting(false);

    setGameState((prev) => {
      if (prev.history.length === 0) return prev;
      const lastSnapshot = prev.history[prev.history.length - 1];
      const remainingHistory = prev.history.slice(0, prev.history.length - 1);

      const restored: FreeCellGameState = {
        gameNumber: prev.gameNumber,
        tableaus: lastSnapshot.tableaus.map((col) => [...col]),
        freeCells: [...lastSnapshot.freeCells],
        foundations: lastSnapshot.foundations.map((pile) => [...pile]),
        moveCount: lastSnapshot.moveCount,
        history: remainingHistory,
        isWon: false,
        isDeadlock: false,
      };
      restored.isDeadlock = !hasAnyValidMove(restored);
      return restored;
    });
  }, [clearHint]);

  /**
   * Attempts to execute a move from `from` to `to`
   */
  const attemptMove = useCallback(
    (from: CardLocation, to: CardLocation): boolean => {
      const validMove = validateMove(gameState, from, to);
      if (!validMove) {
        return false;
      }

      clearHint();
      setSelectedLocation(null);
      setHintIndex(0);
      setGameState((prev) => executeMove(prev, validMove));
      return true;
    },
    [gameState, clearHint]
  );

  /**
   * Double-click / Right-click smart move
   */
  const attemptQuickMove = useCallback(
    (from: CardLocation): boolean => {
      const bestMove = findBestQuickMoveFrom(gameState, from);
      if (!bestMove) return false;

      clearHint();
      setSelectedLocation(null);
      setHintIndex(0);
      setGameState((prev) => executeMove(prev, bestMove));
      return true;
    },
    [gameState, clearHint]
  );

  /**
   * Triggers the Hint System (cycles through ranked legal moves and highlights source + target)
   */
  const requestHint = useCallback(() => {
    clearHint();
    const allHints = getAllRankedHints(gameState);
    if (allHints.length === 0) {
      return;
    }

    const chosenHint = allHints[hintIndex % allHints.length];
    setHintIndex((prev) => (prev + 1) % allHints.length);
    setActiveHint(chosenHint);

    hintTimeoutRef.current = window.setTimeout(() => {
      setActiveHint(null);
    }, 3800);
  }, [gameState, hintIndex, clearHint]);

  /**
   * Triggers full Auto-Complete cascade when the board is trivially solvable
   */
  const triggerAutoComplete = useCallback(() => {
    clearHint();
    setSelectedLocation(null);
    setIsAutoCompleting(true);
  }, [clearHint]);

  const canAutoComplete = isTriviallyAutoCompletable(gameState);
  const isCurrentGameAlreadySolved = stats.solvedGameNumbers.includes(
    gameState.gameNumber
  );

  return {
    gameState,
    selectedLocation,
    setSelectedLocation,
    activeHint,
    clearHint,
    elapsedSeconds,
    stats,
    isCurrentGameAlreadySolved,
    canAutoComplete,
    isAutoCompleting,
    autoFoundationEnabled,
    setAutoFoundationEnabled,
    startGameByNumber,
    startNewRandomGame,
    startNextSequentialGame,
    restartCurrentGame,
    undoMove,
    attemptMove,
    attemptQuickMove,
    requestHint,
    triggerAutoComplete,
  };
}
