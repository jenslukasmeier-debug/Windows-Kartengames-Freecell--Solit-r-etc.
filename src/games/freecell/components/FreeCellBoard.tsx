import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, Lightbulb, RotateCcw, Shuffle } from 'lucide-react';
import { SolvabilityBanner } from '../../../components/SolvabilityBanner';
import { SolvabilityReport } from '../../../solvers/types';
import { getFoundationIndexForSuit } from '../deck';
import { getMaxMovableCards, getMovableCardsFromLocation, validateMove } from '../engine';
import {
  Card,
  CardLocation,
  FreeCellGameState,
  HintSuggestion,
  SUIT_METADATA,
  SUITS_ORDER,
} from '../types';
import { CardView, SuitSvgIcon } from './CardView';

interface FreeCellBoardProps {
  gameState: FreeCellGameState;
  totalMoveCount: number;
  hintsUsed: number;
  hintPenaltyMoves: number;
  solvabilityReport: SolvabilityReport | null;
  hintNoticeMessage: string | null;
  selectedLocation: CardLocation | null;
  activeHint: HintSuggestion | null;
  onSelectLocation: (loc: CardLocation | null) => void;
  onAttemptMove: (from: CardLocation, to: CardLocation) => boolean;
  onQuickMove: (from: CardLocation) => boolean;
  onUndo: () => void;
  onRestart: () => void;
  onNewGame: () => void;
  onDismissSolvabilityReport: () => void;
}

interface DragState {
  from: CardLocation;
  cards: Card[];
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  cardWidth: number;
}

export const FreeCellBoard: React.FC<FreeCellBoardProps> = ({
  gameState,
  totalMoveCount,
  hintsUsed,
  hintPenaltyMoves,
  solvabilityReport,
  hintNoticeMessage,
  selectedLocation,
  activeHint,
  onSelectLocation,
  onAttemptMove,
  onQuickMove,
  onUndo,
  onRestart,
  onNewGame,
  onDismissSolvabilityReport,
}) => {
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoveredDropTarget, setHoveredDropTarget] = useState<CardLocation | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  // Trigger celebratory confetti when the player wins
  useEffect(() => {
    if (gameState.isWon) {
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.6 },
      });
    }
  }, [gameState.isWon]);

  // Global pointer tracking for smooth drag-and-drop
  useEffect(() => {
    if (!dragState) return;

    const findDropTargetAtPoint = (clientX: number, clientY: number): CardLocation | null => {
      const elements = document.elementsFromPoint(clientX, clientY);
      for (const el of elements) {
        const dropZone = (el as HTMLElement).closest('[data-drop-pile]');
        if (dropZone) {
          const pile = dropZone.getAttribute('data-drop-pile') as
            | 'freecell'
            | 'foundation'
            | 'tableau';
          const index = parseInt(dropZone.getAttribute('data-drop-index') || '0', 10);
          return { pile, index };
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

      const candidate = findDropTargetAtPoint(e.clientX, e.clientY);
      if (candidate && validateMove(gameState, dragState.from, candidate)) {
        setHoveredDropTarget(candidate);
      } else {
        setHoveredDropTarget(null);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const distanceMoved = Math.hypot(
        e.clientX - dragState.startX,
        e.clientY - dragState.startY
      );

      if (distanceMoved > 6) {
        suppressNextClickRef.current = true;
        const dropTarget = findDropTargetAtPoint(e.clientX, e.clientY);
        if (dropTarget) {
          onAttemptMove(dragState.from, dropTarget);
        }
      }

      setDragState(null);
      setHoveredDropTarget(null);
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
    location: CardLocation
  ) => {
    if (e.button !== 0) return; // Only primary mouse button / touch
    const movableCards = getMovableCardsFromLocation(gameState, location);
    if (!movableCards || movableCards.length === 0) return;

    const targetEl = e.currentTarget as HTMLElement;
    const rect = targetEl.getBoundingClientRect();

    setDragState({
      from: location,
      cards: movableCards,
      startX: e.clientX,
      startY: e.clientY,
      currentX: e.clientX,
      currentY: e.clientY,
      cardWidth: rect.width,
    });
  };

  /**
   * Handles click-to-select and click-to-move interaction
   */
  const handleLocationClick = (targetLoc: CardLocation) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    if (selectedLocation) {
      // Clicking the exact same location deselects it
      if (
        selectedLocation.pile === targetLoc.pile &&
        selectedLocation.index === targetLoc.index &&
        selectedLocation.cardIndex === targetLoc.cardIndex
      ) {
        onSelectLocation(null);
        return;
      }

      // Attempt to move from selectedLocation to targetLoc
      const destination: CardLocation = {
        pile: targetLoc.pile,
        index: targetLoc.index,
      };
      const moved = onAttemptMove(selectedLocation, destination);
      if (moved) {
        return;
      }
    }

    // Otherwise, if targetLoc has movable cards, select it
    const movable = getMovableCardsFromLocation(gameState, targetLoc);
    if (movable && movable.length > 0) {
      onSelectLocation(targetLoc);
    } else {
      onSelectLocation(null);
    }
  };

  /**
   * Helper to check if a card is part of the currently dragged stack
   */
  const isCardBeingDragged = (cardId: string): boolean => {
    if (!dragState) return false;
    const movedDistance = Math.hypot(
      dragState.currentX - dragState.startX,
      dragState.currentY - dragState.startY
    );
    if (movedDistance <= 6) return false;
    return dragState.cards.some((c) => c.id === cardId);
  };

  /**
   * Helper to check if a card is part of the active hint source
   */
  const isCardHintSource = (cardId: string): boolean => {
    if (!activeHint) return false;
    return activeHint.move.cards.some((c) => c.id === cardId);
  };

  /**
   * Helper to check if a pile is the active hint destination
   */
  const isPileHintTarget = (pile: 'freecell' | 'foundation' | 'tableau', index: number): boolean => {
    if (!activeHint) return false;
    return activeHint.move.to.pile === pile && activeHint.move.to.index === index;
  };

  const isPileHoveredDropTarget = (
    pile: 'freecell' | 'foundation' | 'tableau',
    index: number
  ): boolean => {
    if (!hoveredDropTarget) return false;
    return hoveredDropTarget.pile === pile && hoveredDropTarget.index === index;
  };

  const maxSupermoveNonEmpty = getMaxMovableCards(gameState, false);

  return (
    <main
      className="relative flex-1 w-full overflow-y-auto overflow-x-hidden px-3 sm:px-6 py-4 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onSelectLocation(null);
        }
      }}
    >
      <div className="max-w-[1380px] mx-auto flex flex-col gap-5">
        {/* Top Row: 4 FreeCells (Left) + Status Pill (Center) + 4 Home Cells / Foundations (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* 4 Free Cells (Zwischenspeicher) */}
          <div className="lg:col-span-5 bg-white/55 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3 border border-slate-300/70 dark:border-white/10 shadow-sm">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Free Cells (Zwischenspeicher)
              </span>
              <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                Max. Sequenz: {maxSupermoveNonEmpty} Karten
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {gameState.freeCells.map((card, idx) => {
                const isHintDst = isPileHintTarget('freecell', idx);
                const isDropTarget = isPileHoveredDropTarget('freecell', idx);
                const isSelected =
                  selectedLocation?.pile === 'freecell' && selectedLocation.index === idx;

                return (
                  <div
                    key={`freecell-${idx}`}
                    data-drop-pile="freecell"
                    data-drop-index={idx}
                    onClick={() => handleLocationClick({ pile: 'freecell', index: idx })}
                    className={`
                      relative w-full aspect-[5/7] rounded-[11px] transition-all
                      flex items-center justify-center
                      ${
                        isDropTarget
                          ? 'ring-4 ring-sky-400 bg-sky-500/20 scale-[1.02]'
                          : isHintDst
                          ? 'ring-4 ring-emerald-400 bg-emerald-500/20 animate-pulse'
                          : 'bg-slate-200/65 dark:bg-black/30 border-2 border-dashed border-slate-400/60 dark:border-white/15 hover:border-sky-500/50'
                      }
                    `}
                  >
                    {!card && (
                      <span className="text-[11px] font-semibold text-slate-400/80 dark:text-white/20 uppercase tracking-widest pointer-events-none">
                        Frei
                      </span>
                    )}

                    {card && (
                      <div
                        className={`w-full h-full ${
                          isCardBeingDragged(card.id) ? 'opacity-30' : 'opacity-100'
                        }`}
                      >
                        <CardView
                          card={card}
                          isSelected={isSelected}
                          isHinted={isCardHintSource(card.id)}
                          isHintTarget={isHintDst}
                          onPointerDown={(e) =>
                            handleCardPointerDown(e, { pile: 'freecell', index: idx })
                          }
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            onQuickMove({ pile: 'freecell', index: idx });
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onQuickMove({ pile: 'freecell', index: idx });
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center Emblem / Active Hint Banner */}
          <div className="lg:col-span-2 hidden lg:flex flex-col items-center justify-center text-center px-2">
            {activeHint ? (
              <div className="w-full rounded-xl bg-amber-500/15 border border-amber-500/35 p-3 text-amber-900 dark:text-amber-200 shadow-sm animate-fade-in">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1">
                  <Lightbulb className="w-4 h-4" />
                  <span>Tipp</span>
                </div>
                <p className="text-xs leading-snug font-medium">{activeHint.reasonDe}</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 opacity-75">
                <div className="w-11 h-11 rounded-2xl bg-slate-200/80 dark:bg-white/5 border border-slate-300/70 dark:border-white/10 flex items-center justify-center text-lg font-bold text-sky-600 dark:text-sky-400">
                  {gameState.foundations.reduce((acc, p) => acc + p.length, 0)}/52
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Doppelklick = Schnellzug
                </span>
              </div>
            )}
          </div>

          {/* 4 Home Cells / Foundations (Ablagestapel) */}
          <div className="lg:col-span-5 bg-white/55 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3 border border-slate-300/70 dark:border-white/10 shadow-sm">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Home Cells (Ablagestapel A → K)
              </span>
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                {gameState.foundations.reduce((s, p) => s + p.length, 0)} / 52 abgelegt
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
              {SUITS_ORDER.map((suit) => {
                const idx = getFoundationIndexForSuit(suit);
                const pile = gameState.foundations[idx];
                const topCard = pile.length > 0 ? pile[pile.length - 1] : null;
                const isHintDst = isPileHintTarget('foundation', idx);
                const isDropTarget = isPileHoveredDropTarget('foundation', idx);

                return (
                  <div
                    key={`foundation-${suit}`}
                    data-drop-pile="foundation"
                    data-drop-index={idx}
                    onClick={() => handleLocationClick({ pile: 'foundation', index: idx })}
                    className={`
                      relative w-full aspect-[5/7] rounded-[11px] transition-all
                      flex flex-col items-center justify-center
                      ${
                        isDropTarget
                          ? 'ring-4 ring-emerald-400 bg-emerald-500/20 scale-[1.02]'
                          : isHintDst
                          ? 'ring-4 ring-emerald-400 bg-emerald-500/20 animate-pulse'
                          : 'bg-slate-200/65 dark:bg-black/30 border-2 border-slate-300/80 dark:border-white/15 hover:border-emerald-500/50'
                      }
                    `}
                  >
                    {!topCard && (
                      <div className="flex flex-col items-center gap-1 opacity-35 pointer-events-none">
                        <SuitSvgIcon suit={suit} className="w-7 h-7" />
                        <span className="text-[10px] font-bold uppercase tracking-wider">
                          {SUIT_METADATA[suit].nameDe}
                        </span>
                      </div>
                    )}

                    {topCard && (
                      <CardView
                        card={topCard}
                        isPlayable={false}
                        isHintTarget={isHintDst}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Hint Banner */}
        {activeHint && (
          <div className="lg:hidden rounded-xl bg-amber-500/15 border border-amber-500/35 px-4 py-2.5 flex items-center gap-2 text-amber-900 dark:text-amber-200">
            <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-xs font-medium">{activeHint.reasonDe}</span>
          </div>
        )}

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

        {/* 8 Tableau Columns */}
        <div className="grid grid-cols-8 gap-2 sm:gap-3.5 md:gap-4 pt-1 pb-24">
          {gameState.tableaus.map((column, colIdx) => {
            const isHintDst = isPileHintTarget('tableau', colIdx);
            const isDropTarget = isPileHoveredDropTarget('tableau', colIdx);

            // Dynamic vertical spacing so deep columns stay cleanly visible
            const verticalOffset = column.length > 11 ? 24 : column.length > 8 ? 28 : 32;
            const minColumnHeight =
              column.length === 0 ? 180 : 175 + (column.length - 1) * verticalOffset;

            return (
              <div
                key={`tableau-col-${colIdx}`}
                data-drop-pile="tableau"
                data-drop-index={colIdx}
                style={{ minHeight: `${minColumnHeight}px` }}
                onClick={() => {
                  if (column.length === 0) {
                    handleLocationClick({ pile: 'tableau', index: colIdx });
                  }
                }}
                className={`
                  relative w-full rounded-xl transition-colors
                  ${
                    isDropTarget
                      ? 'ring-4 ring-sky-400/80 bg-sky-500/10'
                      : isHintDst && column.length === 0
                      ? 'ring-4 ring-emerald-400 bg-emerald-500/15 animate-pulse'
                      : ''
                  }
                `}
              >
                {/* Empty Tableau Column Slot */}
                <div className="w-full aspect-[5/7] rounded-[11px] bg-slate-200/45 dark:bg-white/[0.03] border-2 border-dashed border-slate-300/70 dark:border-white/10 flex items-center justify-center pointer-events-none">
                  <span className="text-xs font-mono text-slate-400/70 dark:text-white/15">
                    {colIdx + 1}
                  </span>
                </div>

                {/* Stacked Cards in this Tableau Column */}
                {column.map((card, cardIdx) => {
                  const loc: CardLocation = {
                    pile: 'tableau',
                    index: colIdx,
                    cardIndex: cardIdx,
                  };
                  const movableSlice = getMovableCardsFromLocation(gameState, loc);
                  const isPlayable = Boolean(movableSlice && movableSlice.length > 0);

                  const isSelected =
                    selectedLocation?.pile === 'tableau' &&
                    selectedLocation.index === colIdx &&
                    selectedLocation.cardIndex !== undefined &&
                    cardIdx >= selectedLocation.cardIndex;

                  const isBottomCard = cardIdx === column.length - 1;
                  const showAsHintTarget = isHintDst && isBottomCard;

                  return (
                    <div
                      key={card.id}
                      style={{
                        top: `${cardIdx * verticalOffset}px`,
                        zIndex: cardIdx + 1,
                      }}
                      className={`absolute left-0 right-0 transition-transform duration-150 ${
                        isCardBeingDragged(card.id) ? 'opacity-25' : 'opacity-100'
                      }`}
                    >
                      <CardView
                        card={card}
                        isPlayable={isPlayable}
                        isSelected={isSelected}
                        isHinted={isCardHintSource(card.id)}
                        isHintTarget={showAsHintTarget}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          handleCardPointerDown(e, loc);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleLocationClick(loc);
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          onQuickMove(loc);
                        }}
                        onContextMenu={(e) => {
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

      {/* Floating Drag Layer for Multi-Card Supermove & Single Card Dragging */}
      {dragState &&
        Math.hypot(dragState.currentX - dragState.startX, dragState.currentY - dragState.startY) >
          6 && (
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
                key={`drag-${card.id}`}
                style={{
                  position: 'absolute',
                  top: `${i * 28}px`,
                  left: 0,
                  right: 0,
                }}
              >
                <CardView card={card} isDragging />
              </div>
            ))}
          </div>
        )}

      {/* Victory Overlay Modal */}
      {gameState.isWon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#242830] border border-slate-200 dark:border-white/15 shadow-win-flyout p-6 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Herzlichen Glückwunsch!
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
              Du hast Microsoft FreeCell Deal <strong>#{gameState.gameNumber}</strong> erfolgreich gelöst!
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
                <span className="text-lg font-mono font-bold text-sky-600 dark:text-sky-400">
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
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-md transition"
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

