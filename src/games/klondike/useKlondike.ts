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
  isKlondikeAutoCompletable,
  validateKlondikeMove,
} from './engine';
import { getPersistedItem, setPersistedItem } from '../../utils/persistentStorage';
import { analyzeKlondikeAsync } from '../../solvers/solverClient';
import {
  getNextHintPenalty,
  MAX_HINTS_PER_GAME,
  SolvabilityReport,
} from '../../solvers/types';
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
  hintsUsed?: number;
  hintPenaltyMoves?: number;
}

const KLONDIKE_STATS_KEY = 'win11_klondike_stats_v1';
const KLONDIKE_SESSION_KEY = 'win11_klondike_active_session_v1';

function getKlondikeBoardSignature(state: KlondikeGameState): string {
  const f = state.foundations.map((p) => p.length).join(',');
  const s = state.stock.map((c) => c.id).join('.');
  const w = state.waste.map((c) => c.id).join('.');
  const t = state.tableaus
    .map((col) => `${col.faceDown.length}:${col.faceUp.map((c) => c.id).join('.')}`)
    .join('|');
  return `${state.gameNumber}#${state.drawMode}#${f}#${s}#${w}#${t}`;
}

export function loadKlondikeStats(): KlondikeStats {
  try {
    const raw = getPersistedItem(KLONDIKE_STATS_KEY);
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
  setPersistedItem(KLONDIKE_STATS_KEY, JSON.stringify(stats));
}

function loadSavedKlondikeSession(
  fallbackSeed: number,
  fallbackDrawMode: KlondikeDrawMode
): PersistedKlondikeSession {
  try {
    const raw = getPersistedItem(KLONDIKE_SESSION_KEY);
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
    gameState: createInitialKlondikeState(fallbackSeed, fallbackDrawMode),
    elapsedSeconds: 0,
    hintsUsed: 0,
    hintPenaltyMoves: 0,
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
  const [autoFoundationEnabled, setAutoFoundationEnabled] =
    useState<boolean>(true);

  const hintTimeoutRef = useRef<number | null>(null);
  const noticeTimeoutRef = useRef<number | null>(null);
  const hasRecordedWinRef = useRef<boolean>(gameState.isWon);
  const solverGenerationRef = useRef<number>(0);
  const paidHintCacheRef = useRef<{
    signature: string;
    hint: KlondikeHint;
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

  // Persist active Klondike session, hint economy & lastGameNumber
  useEffect(() => {
    const session: PersistedKlondikeSession = {
      gameState,
      elapsedSeconds,
      hintsUsed,
      hintPenaltyMoves,
    };
    setPersistedItem(KLONDIKE_SESSION_KEY, JSON.stringify(session));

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
      setIsAutoCompleting(false);
      setSolvabilityReport(null);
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
              ? totalMoveCount
              : Math.min(prev.bestMoveCount, totalMoveCount),
          solvedGameNumbers,
          lastGameNumber: gameState.gameNumber,
          preferredDrawMode: gameState.drawMode,
        };
        saveKlondikeStats(updated);
        return updated;
      });
    }
  }, [gameState.isWon, totalMoveCount, gameState.gameNumber, gameState.drawMode]);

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
      clearTransientFeedback();
      paidHintCacheRef.current = null;
      setSelectedLocation(null);
      setIsAutoCompleting(false);
      setElapsedSeconds(0);
      setHintsUsed(0);
      setHintPenaltyMoves(0);
      hasRecordedWinRef.current = false;
      setGameState(createInitialKlondikeState(gameNumber, drawMode));
    },
    [clearTransientFeedback, gameState.drawMode]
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
    clearTransientFeedback();
    setSelectedLocation(null);
    setGameState((prev) => drawOrRecycleStock(prev));
  }, [clearTransientFeedback]);

  /**
   * Undoes the last move (hints used & hint penalty moves are NOT refunded!)
   */
  const undoMove = useCallback(() => {
    clearTransientFeedback();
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
  }, [clearTransientFeedback]);

  const attemptMove = useCallback(
    (from: KlondikeLocation, to: KlondikeLocation): boolean => {
      const validMove = validateKlondikeMove(gameState, from, to);
      if (!validMove) return false;

      clearTransientFeedback();
      setSelectedLocation(null);
      setGameState((prev) => executeKlondikeMove(prev, validMove));
      return true;
    },
    [gameState, clearTransientFeedback]
  );

  const attemptQuickMove = useCallback(
    (from: KlondikeLocation): boolean => {
      const bestMove = findBestKlondikeQuickMove(gameState, from);
      if (!bestMove) return false;

      clearTransientFeedback();
      setSelectedLocation(null);
      setGameState((prev) => executeKlondikeMove(prev, bestMove));
      return true;
    },
    [gameState, clearTransientFeedback]
  );

  /**
   * Fair Multi-Step Hint via Web Worker Solver (max 5 hints, progressive +2/+4/+6/+8/+10 penalty)
   */
  const requestHint = useCallback(async () => {
    if (gameState.isWon || isAnalyzingHint) return;

    const sig = getKlondikeBoardSignature(gameState);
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

    const result = await analyzeKlondikeAsync(gameState, 'hint');
    if (solverGenerationRef.current !== generation) {
      return;
    }

    setIsAnalyzingHint(false);

    if (result.bestHint) {
      const penalty = getNextHintPenalty(hintsUsed);
      setHintsUsed((prev) => prev + 1);
      setHintPenaltyMoves((prev) => prev + penalty);

      const enrichedHint: KlondikeHint = {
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
    setIsCheckingSolvability(true);
    const generation = ++solverGenerationRef.current;

    const result = await analyzeKlondikeAsync(gameState, 'check');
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

  const canAutoComplete = isKlondikeAutoCompletable(gameState);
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
    checkSolvability,
    dismissSolvabilityReport,
    triggerAutoComplete,
  };
}
