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
  hasAnyValidMove,
  isTriviallyAutoCompletable,
  validateMove,
} from './engine';
import { getPersistedItem, setPersistedItem } from '../../utils/persistentStorage';
import { analyzeFreeCellAsync } from '../../solvers/solverClient';
import {
  getNextHintPenalty,
  MAX_HINTS_PER_GAME,
  SolvabilityReport,
} from '../../solvers/types';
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
  hintsUsed?: number;
  hintPenaltyMoves?: number;
}

const STATS_STORAGE_KEY = 'win11_freecell_stats_v2';
const LEGACY_STATS_KEY_V1 = 'win11_freecell_stats_v1';
const SESSION_STORAGE_KEY = 'win11_freecell_active_session_v1';

function getBoardSignature(state: FreeCellGameState): string {
  const f = state.foundations.map((p) => p.length).join(',');
  const fc = state.freeCells.map((c) => (c ? c.id : '_')).join(',');
  const t = state.tableaus.map((col) => col.map((c) => c.id).join('.')).join('|');
  return `${state.gameNumber}#${f}#${fc}#${t}`;
}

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
    // ignore storage errors
  }

  return {
    gameState: createInitialGameState(fallbackSeed),
    elapsedSeconds: 0,
    hintsUsed: 0,
    hintPenaltyMoves: 0,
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
  const [isAutoCompleting, setIsAutoCompleting] = useState<boolean>(false);
  const [autoFoundationEnabled, setAutoFoundationEnabled] = useState<boolean>(true);

  const hintTimeoutRef = useRef<number | null>(null);
  const noticeTimeoutRef = useRef<number | null>(null);
  const hasRecordedWinRef = useRef<boolean>(gameState.isWon);
  const solverGenerationRef = useRef<number>(0);
  const paidHintCacheRef = useRef<{
    signature: string;
    hint: HintSuggestion;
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

  // Persist current active game session, hint economy & lastGameNumber automatically
  useEffect(() => {
    const session: PersistedSession = {
      gameState,
      elapsedSeconds,
      hintsUsed,
      hintPenaltyMoves,
    };
    setPersistedItem(SESSION_STORAGE_KEY, JSON.stringify(session));

    setStats((prev) => {
      if (prev.lastGameNumber === gameState.gameNumber) return prev;
      const updated = { ...prev, lastGameNumber: gameState.gameNumber };
      saveStatsToStorage(updated);
      return updated;
    });
  }, [gameState, elapsedSeconds, hintsUsed, hintPenaltyMoves]);

  // Game Timer: starts after first move and stops when won
  useEffect(() => {
    if (gameState.moveCount === 0 || gameState.isWon) {
      return;
    }
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [gameState.moveCount, gameState.isWon]);

  // Persist win statistics using totalMoveCount (including hint penalties)
  useEffect(() => {
    if (gameState.isWon && !hasRecordedWinRef.current) {
      hasRecordedWinRef.current = true;
      setIsAutoCompleting(false);
      setSolvabilityReport(null);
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
              ? totalMoveCount
              : Math.min(prev.bestMoveCount, totalMoveCount),
          solvedGameNumbers,
          lastGameNumber: gameState.gameNumber,
        };
        saveStatsToStorage(updated);
        return updated;
      });
    }
  }, [gameState.isWon, totalMoveCount, gameState.gameNumber]);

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

  const startGameByNumber = useCallback(
    (gameNumber: number) => {
      clearTransientFeedback();
      paidHintCacheRef.current = null;
      setSelectedLocation(null);
      setIsAutoCompleting(false);
      setElapsedSeconds(0);
      setHintsUsed(0);
      setHintPenaltyMoves(0);
      hasRecordedWinRef.current = false;
      setGameState(createInitialGameState(gameNumber));
    },
    [clearTransientFeedback]
  );

  const startNewRandomGame = useCallback(() => {
    const solvedSet = new Set(stats.solvedGameNumbers);
    const nextSeed = getRandomSolvableGameNumber(gameState.gameNumber, solvedSet);
    startGameByNumber(nextSeed);
  }, [gameState.gameNumber, stats.solvedGameNumbers, startGameByNumber]);

  const startNextSequentialGame = useCallback(() => {
    const solvedSet = new Set(stats.solvedGameNumbers);
    const nextSeed = getNextSequentialUnsolvedGameNumber(
      gameState.gameNumber,
      solvedSet
    );
    startGameByNumber(nextSeed);
  }, [gameState.gameNumber, stats.solvedGameNumbers, startGameByNumber]);

  const restartCurrentGame = useCallback(() => {
    startGameByNumber(gameState.gameNumber);
  }, [gameState.gameNumber, startGameByNumber]);

  /**
   * Undoes the last move.
   * Fair play rule: Used hints & accumulated hint penalty moves are NOT refunded by Undo!
   */
  const undoMove = useCallback(() => {
    clearTransientFeedback();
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
  }, [clearTransientFeedback]);

  const attemptMove = useCallback(
    (from: CardLocation, to: CardLocation): boolean => {
      const validMove = validateMove(gameState, from, to);
      if (!validMove) {
        return false;
      }

      clearTransientFeedback();
      setSelectedLocation(null);
      setGameState((prev) => executeMove(prev, validMove));
      return true;
    },
    [gameState, clearTransientFeedback]
  );

  const attemptQuickMove = useCallback(
    (from: CardLocation): boolean => {
      const bestMove = findBestQuickMoveFrom(gameState, from);
      if (!bestMove) return false;

      clearTransientFeedback();
      setSelectedLocation(null);
      setGameState((prev) => executeMove(prev, bestMove));
      return true;
    },
    [gameState, clearTransientFeedback]
  );

  /**
   * Intelligent Multi-Step Hint via Web Worker Solver:
   * - Limited to 5 hints per game with progressive penalty (+2, +4, +6, +8, +10 moves)
   * - Re-clicking on the exact same board state re-displays the already paid hint for free
   * - If the board is unsolvable/deadlocked, shows the diagnosis WITHOUT charging a hint!
   */
  const requestHint = useCallback(async () => {
    if (gameState.isWon || isAnalyzingHint) return;

    const sig = getBoardSignature(gameState);

    // If the player already paid for a hint on this exact board state, re-highlight it for free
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
    setIsAnalyzingHint(true);
    const generation = ++solverGenerationRef.current;

    const result = await analyzeFreeCellAsync(gameState, 'hint');
    if (solverGenerationRef.current !== generation) {
      return;
    }

    setIsAnalyzingHint(false);

    if (result.bestHint) {
      const penalty = getNextHintPenalty(hintsUsed);
      setHintsUsed((prev) => prev + 1);
      setHintPenaltyMoves((prev) => prev + penalty);

      const enrichedHint: HintSuggestion = {
        ...result.bestHint,
        reasonDe: `${result.bestHint.reasonDe} (+${penalty} Strafzüge)`,
      };
      paidHintCacheRef.current = { signature: sig, hint: enrichedHint };
      setActiveHint(enrichedHint);

      hintTimeoutRef.current = window.setTimeout(() => {
        setActiveHint(null);
      }, 6000);
    } else {
      // Board is genuinely deadlocked/unsolvable — inform player without charging a hint!
      setSolvabilityReport(result.report);
    }
  }, [gameState, isAnalyzingHint, hintsUsed, clearHint, showTemporaryNotice]);

  /**
   * On-Demand Solvability Check (does NOT reveal a move and does NOT cost a hint!)
   */
  const checkSolvability = useCallback(async () => {
    if (gameState.isWon || isCheckingSolvability) return;

    setHintNoticeMessage(null);
    setIsCheckingSolvability(true);
    const generation = ++solverGenerationRef.current;

    const result = await analyzeFreeCellAsync(gameState, 'check');
    if (solverGenerationRef.current !== generation) {
      return;
    }

    setIsCheckingSolvability(false);
    setSolvabilityReport(result.report);
  }, [gameState, isCheckingSolvability]);

  const dismissSolvabilityReport = useCallback(() => {
    setSolvabilityReport(null);
  }, []);

  const triggerAutoComplete = useCallback(() => {
    clearTransientFeedback();
    setSelectedLocation(null);
    setIsAutoCompleting(true);
  }, [clearTransientFeedback]);

  const canAutoComplete = isTriviallyAutoCompletable(gameState);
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
    checkSolvability,
    dismissSolvabilityReport,
    triggerAutoComplete,
  };
}
