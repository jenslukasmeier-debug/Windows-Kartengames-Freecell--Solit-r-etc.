import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import {
  CardBackView,
  CardView,
  SuitSvgIcon,
} from '../../freecell/components/CardView';
import { SolvabilityBanner } from '../../../components/SolvabilityBanner';
import { SolvabilityReport } from '../../../solvers/types';
import { Card } from '../../freecell/types';
import { getSpiderMovableCards, validateSpiderMove } from '../engine';
import {
  SpiderGameState,
  SpiderHint,
  SpiderLocation,
} from '../types';

interface SpiderBoardProps {
  gameState: SpiderGameState;
  totalMoveCount: number;
  hintsUsed: number;
  hintPenaltyMoves: number;
  solvabilityReport: SolvabilityReport | null;
  hintNoticeMessage: string | null;
  selectedLocation: SpiderLocation | null;
  activeHint: SpiderHint | null;
  stockWarningMessage: string | null;
  onSelectLocation: (loc: SpiderLocation | null) => void;
  onDealStockRow: () => void;
  onAttemptMove: (from: SpiderLocation, to: SpiderLocation) => boolean;
  onQuickMove: (from: SpiderLocation) => boolean;
  onUndo: () => void;
  onRestart: () => void;
  onNewGame: () => void;
  onDismissSolvabilityReport: () => void;
}

interface SpiderDragState {
  from: SpiderLocation;
  cards: Card[];
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  cardWidth: number;
}

export const SpiderBoard: React.FC<SpiderBoardProps> = ({
  gameState,
  totalMoveCount,
  hintsUsed,
  hintPenaltyMoves,
  solvabilityReport,
  hintNoticeMessage,
  selectedLocation,
  activeHint,
  stockWarningMessage,
  onSelectLocation,
  onDealStockRow,
  onAttemptMove,
  onQuickMove,
  onUndo,
  onRestart,
  onNewGame,
  onDismissSolvabilityReport,
}) => {
  const [dragState, setDragState] = useState<SpiderDragState | null>(null);
  const [hoveredDropCol, setHoveredDropCol] = useState<number | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  // Confetti on Win
  useEffect(() => {
    if (gameState.isWon) {
      confetti({
        particleCount: 130,
        spread: 90,
        origin: { y: 0.6 },
      });
    }
  }, [gameState.isWon]);

  // Global Pointer Tracking for Drag & Drop
  useEffect(() => {
    if (!dragState) return;

    const findDropColumnAtPoint = (
      clientX: number,
      clientY: number
    ): number | null => {
      const elements = document.elementsFromPoint(clientX, clientY);
      for (const el of elements) {
        const dropZone = (el as HTMLElement).closest('[data-spider-col]');
        if (dropZone) {
          const colIdx = parseInt(
            dropZone.getAttribute('data-spider-col') || '0',
            10
          );
          return colIdx;
        }
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              currentX: e.clientX,
              currentY: e.clientY,
            }
          : null
      );

      const candidateCol = findDropColumnAtPoint(e.clientX, e.clientY);
      if (
        candidateCol !== null &&
        validateSpiderMove(gameState, dragState.from, { colIndex: candidateCol })
      ) {
        setHoveredDropCol(candidateCol);
      } else {
        setHoveredDropCol(null);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - dragState.startX,
        e.clientY - dragState.startY
      );
      if (dist > 6) {
        suppressNextClickRef.current = true;
        const dstCol = findDropColumnAtPoint(e.clientX, e.clientY);
        if (dstCol !== null) {
          onAttemptMove(dragState.from, { colIndex: dstCol });
        }
      }

      setDragState(null);
      setHoveredDropCol(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragState, gameState, onAttemptMove]);

  const handleCardPointerDown = (
    e: React.PointerEvent,
    location: SpiderLocation
  ) => {
    if (e.button !== 0) return;
    const movable = getSpiderMovableCards(gameState, location);
    if (!movable || movable.length === 0) return;

    const targetEl = e.currentTarget as HTMLElement;
    const rect = targetEl.getBoundingClientRect();

    setDragState({
      from: location,
      cards: movable,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      cardWidth: rect.width,
    });
  };

  const handleLocationClick = (targetLoc: SpiderLocation) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    if (selectedLocation) {
      if (
        selectedLocation.colIndex === targetLoc.colIndex &&
        selectedLocation.faceUpIndex === targetLoc.faceUpIndex
      ) {
        onSelectLocation(null);
        return;
      }

      if (onAttemptMove(selectedLocation, { colIndex: targetLoc.colIndex })) {
        return;
      }
    }

    const movable = getSpiderMovableCards(gameState, targetLoc);
    if (movable && movable.length > 0) {
      onSelectLocation(targetLoc);
    } else {
      onSelectLocation(null);
    }
  };

  const isCardBeingDragged = (cardId: string): boolean => {
    if (!dragState) return false;
    const dist = Math.hypot(
      dragState.currentX - dragState.startX,
      dragState.currentY - dragState.startY
    );
    if (dist <= 6) return false;
    return dragState.cards.some((c) => c.id === cardId);
  };

  const isCardHintSource = (cardId: string): boolean => {
    if (!activeHint?.move) return false;
    return activeHint.move.cards.some((c) => c.id === cardId);
  };

  const isColHintTarget = (colIdx: number): boolean => {
    if (!activeHint?.move) return false;
    return activeHint.move.to.colIndex === colIdx;
  };

  const remainingDeals = Math.floor(gameState.stock.length / 10);

  return (
    <main
      className="relative flex-1 w-full overflow-y-auto overflow-x-hidden px-2 sm:px-5 py-3 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onSelectLocation(null);
        }
      }}
    >
      <div className="max-w-[1440px] mx-auto flex flex-col gap-4">
        {/* Top Row: Stock Pile Deals (Left) + Hint/Status Banner (Center) + 8 Completed Suit Slots (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center">
          {/* Left: Stock Pile (5 Deals of 10 Cards) */}
          <div className="lg:col-span-4 bg-white/55 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3 border border-slate-300/70 dark:border-white/10 shadow-sm flex items-center justify-between gap-4">
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Nachziehstapel (10er-Reihen)
              </span>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-0.5">
                {remainingDeals > 0
                  ? `Noch ${remainingDeals} × 10 Karten verfügbar`
                  : 'Alle 5 Reihen wurden ausgeteilt'}
              </p>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                Klicken, um je 1 Karte auf alle 10 Spalten zu legen
              </span>
            </div>

            {/* Visual Stock Decks */}
            <div className="relative w-20 h-20 flex items-center justify-end shrink-0 mr-2">
              {remainingDeals > 0 ? (
                <div
                  onClick={(e) => {
                    e.stopPropagation();
                    onDealStockRow();
                  }}
                  title="Neue Reihe (10 Karten) austeilen"
                  className="relative w-14 aspect-[5/7] cursor-pointer group"
                >
                  {Array.from({ length: remainingDeals }).map((_, idx) => (
                    <div
                      key={`stock-layer-${idx}`}
                      style={{
                        position: 'absolute',
                        top: 0,
                        right: `${idx * 5}px`,
                        width: '100%',
                        zIndex: idx + 1,
                      }}
                    >
                      <CardBackView
                        isInteractive={idx === remainingDeals - 1}
                        isHinted={
                          idx === remainingDeals - 1 &&
                          Boolean(activeHint?.dealFromStock)
                        }
                      />
                    </div>
                  ))}
                  <span className="absolute -bottom-1.5 -right-1.5 z-20 px-1.5 py-0.5 rounded-md bg-purple-600 text-[10px] font-mono font-bold text-white shadow">
                    {remainingDeals}×10
                  </span>
                </div>
              ) : (
                <div className="w-14 aspect-[5/7] rounded-[10px] border-2 border-dashed border-slate-300 dark:border-white/15 flex items-center justify-center text-[10px] font-bold text-slate-400">
                  Leer
                </div>
              )}
            </div>
          </div>

          {/* Center: Hint / Warning / Mode Info */}
          <div className="lg:col-span-3 flex flex-col items-center justify-center text-center px-2">
            {stockWarningMessage ? (
              <div className="w-full rounded-xl bg-rose-500/15 border border-rose-500/40 p-2.5 text-rose-900 dark:text-rose-200 shadow-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="text-xs font-medium text-left">
                  {stockWarningMessage}
                </span>
              </div>
            ) : activeHint ? (
              <div className="w-full rounded-xl bg-amber-500/15 border border-amber-500/35 p-2.5 text-amber-900 dark:text-amber-200 shadow-sm">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-0.5">
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Tipp</span>
                </div>
                <p className="text-xs leading-snug font-medium">
                  {activeHint.reasonDe}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-0.5 opacity-80">
                <span className="text-xs font-bold text-purple-700 dark:text-purple-300">
                  Spider Solitär ({gameState.suitCount}{' '}
                  {gameState.suitCount === 1 ? 'Farbe' : 'Farben'})
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Komplette Reihen (K → A einer Farbe) werden automatisch abgelegt
                </span>
              </div>
            )}
          </div>

          {/* Right: 8 Completed Suit Foundations (King -> Ace) */}
          <div className="lg:col-span-5 bg-white/55 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3 border border-slate-300/70 dark:border-white/10 shadow-sm">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Abgeschlossene Farbreihen (König → Ass)
              </span>
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {gameState.completedSuits.length} / 8 Reihen fertig
              </span>
            </div>

            <div className="grid grid-cols-8 gap-1.5 sm:gap-2">
              {Array.from({ length: 8 }).map((_, slotIdx) => {
                const completedSuit = gameState.completedSuits[slotIdx];
                return (
                  <div
                    key={`completed-suit-${slotIdx}`}
                    className={`w-full aspect-[5/7] rounded-lg flex flex-col items-center justify-center border transition-all ${
                      completedSuit
                        ? 'bg-gradient-to-b from-white to-slate-100 border-emerald-500/70 shadow-sm'
                        : 'bg-slate-200/55 dark:bg-black/25 border-dashed border-slate-300/80 dark:border-white/15'
                    }`}
                  >
                    {completedSuit ? (
                      <div className="flex flex-col items-center justify-center gap-0.5">
                        <span className="text-[10px] font-extrabold text-emerald-600">
                          K-A
                        </span>
                        <SuitSvgIcon suit={completedSuit} className="w-4 h-4" />
                      </div>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-400 dark:text-white/20">
                        {slotIdx + 1}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* On-Demand Solvability / Deadlock / Hint-Limit Feedback Banner */}
        {!gameState.isWon && (
          <SolvabilityBanner
            report={solvabilityReport}
            noticeMessage={hintNoticeMessage}
            canUndo={gameState.history.length > 0}
            onUndo={onUndo}
            onRestart={onRestart}
            onDismiss={onDismissSolvabilityReport}
          />
        )}

        {/* 10 Spider Tableau Columns */}
        <div className="grid grid-cols-10 gap-1.5 sm:gap-2.5 md:gap-3 pt-1 pb-24">
          {gameState.tableaus.map((column, colIdx) => {
            const isHintDst = isColHintTarget(colIdx);
            const isDropTarget = hoveredDropCol === colIdx;

            const faceDownOffset = column.faceDown.length > 6 ? 10 : 13;
            const faceUpOffset =
              column.faceUp.length > 12
                ? 20
                : column.faceUp.length > 8
                ? 24
                : 28;
            const totalHeight =
              180 +
              column.faceDown.length * faceDownOffset +
              Math.max(0, column.faceUp.length - 1) * faceUpOffset;

            // Find the start of the movable same-suit sequence at the bottom of this column
            let movableStartIdx = column.faceUp.length - 1;
            while (
              movableStartIdx > 0 &&
              column.faceUp[movableStartIdx - 1].suit ===
                column.faceUp[movableStartIdx].suit &&
              column.faceUp[movableStartIdx - 1].rank ===
                column.faceUp[movableStartIdx].rank + 1
            ) {
              movableStartIdx--;
            }

            return (
              <div
                key={`spider-col-${colIdx}`}
                data-spider-col={colIdx}
                style={{ minHeight: `${totalHeight}px` }}
                onClick={() => {
                  if (column.faceDown.length === 0 && column.faceUp.length === 0) {
                    handleLocationClick({ colIndex: colIdx });
                  }
                }}
                className={`
                  relative w-full rounded-xl transition-colors
                  ${
                    isDropTarget
                      ? 'ring-4 ring-sky-400/80 bg-sky-500/10'
                      : isHintDst &&
                        column.faceDown.length === 0 &&
                        column.faceUp.length === 0
                      ? 'ring-4 ring-emerald-400 bg-emerald-500/15 animate-pulse'
                      : ''
                  }
                `}
              >
                {/* Empty Tableau Slot */}
                <div className="w-full aspect-[5/7] rounded-[10px] bg-slate-200/45 dark:bg-white/[0.03] border-2 border-dashed border-slate-300/70 dark:border-white/10 flex items-center justify-center pointer-events-none">
                  <span className="text-xs font-mono text-slate-400/70 dark:text-white/15">
                    {colIdx + 1}
                  </span>
                </div>

                {/* Face-Down Cards */}
                {column.faceDown.map((card, fdIdx) => (
                  <div
                    key={`spider-fd-${card.id}`}
                    style={{
                      position: 'absolute',
                      top: `${fdIdx * faceDownOffset}px`,
                      left: 0,
                      right: 0,
                      zIndex: fdIdx + 1,
                    }}
                  >
                    <CardBackView />
                  </div>
                ))}

                {/* Face-Up Cards */}
                {column.faceUp.map((card, fuIdx) => {
                  const topPx =
                    column.faceDown.length * faceDownOffset + fuIdx * faceUpOffset;
                  const loc: SpiderLocation = {
                    colIndex: colIdx,
                    faceUpIndex: fuIdx,
                  };
                  const isPlayable = fuIdx >= movableStartIdx;
                  const isSelected =
                    selectedLocation?.colIndex === colIdx &&
                    selectedLocation.faceUpIndex !== undefined &&
                    fuIdx >= selectedLocation.faceUpIndex;

                  const isBottom = fuIdx === column.faceUp.length - 1;

                  return (
                    <div
                      key={card.id}
                      style={{
                        position: 'absolute',
                        top: `${topPx}px`,
                        left: 0,
                        right: 0,
                        zIndex: column.faceDown.length + fuIdx + 2,
                      }}
                      className={`transition-transform duration-150 ${
                        isCardBeingDragged(card.id)
                          ? 'opacity-25'
                          : isPlayable
                          ? 'opacity-100'
                          : 'opacity-90 brightness-[0.96]'
                      }`}
                    >
                      <CardView
                        card={card}
                        isPlayable={isPlayable}
                        isSelected={isSelected}
                        isHinted={isCardHintSource(card.id)}
                        isHintTarget={isHintDst && isBottom}
                        onPointerDown={(e) => {
                          if (!isPlayable) return;
                          e.stopPropagation();
                          handleCardPointerDown(e, loc);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLocationClick(loc);
                        }}
                        onDoubleClick={(e) => {
                          if (!isPlayable) return;
                          e.stopPropagation();
                          onQuickMove(loc);
                        }}
                        onContextMenu={(e) => {
                          if (!isPlayable) return;
                          e.preventDefault();
                          e.stopPropagation();
                          onQuickMove(loc);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Floating Drag Layer */}
      {dragState &&
        Math.hypot(
          dragState.currentX - dragState.startX,
          dragState.currentY - dragState.startY
        ) > 6 && (
          <div
            style={{
              position: 'fixed',
              left: dragState.currentX - dragState.cardWidth / 2,
              top: dragState.currentY - 28,
              width: dragState.cardWidth,
              zIndex: 9999,
              pointerEvents: 'none',
            }}
          >
            {dragState.cards.map((card, i) => (
              <div
                key={`spider-drag-${card.id}`}
                style={{
                  position: 'absolute',
                  top: `${i * 26}px`,
                  left: 0,
                  right: 0,
                }}
              >
                <CardView card={card} isDragging />
              </div>
            ))}
          </div>
        )}

      {/* Victory Modal */}
      {gameState.isWon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#242830] border border-slate-200 dark:border-white/15 shadow-win-flyout p-6 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Spider Solitär gemeistert!
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
              Du hast alle 8 Farbreihen in Deal{' '}
              <strong>#{gameState.gameNumber}</strong> ({gameState.suitCount}{' '}
              {gameState.suitCount === 1 ? 'Farbe' : 'Farben'}) erfolgreich gelöst!
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-slate-100 dark:bg-black/25 border border-slate-200 dark:border-white/10">
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Gesamtzüge
                </span>
                <span className="text-lg font-mono font-bold text-slate-900 dark:text-white">
                  {totalMoveCount}
                </span>
                {hintPenaltyMoves > 0 && (
                  <span className="block text-[10px] text-amber-600 dark:text-amber-400">
                    inkl. +{hintPenaltyMoves} Strafe
                  </span>
                )}
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Hinweise
                </span>
                <span className="text-lg font-mono font-bold text-amber-600 dark:text-amber-400">
                  {hintsUsed}
                </span>
                {hintsUsed === 0 && (
                  <span className="block text-[10px] text-emerald-600 dark:text-emerald-400">
                    Ohne Hilfe ★
                  </span>
                )}
              </div>
              <div>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Spiel-Seed
                </span>
                <span className="text-lg font-mono font-bold text-purple-600 dark:text-purple-400">
                  #{gameState.gameNumber}
                </span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onRestart}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-800 dark:text-white transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Nochmal spielen</span>
              </button>
              <button
                type="button"
                onClick={onNewGame}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white shadow-md transition"
              >
                <Shuffle className="w-4 h-4" />
                <span>Nächstes Spiel</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

