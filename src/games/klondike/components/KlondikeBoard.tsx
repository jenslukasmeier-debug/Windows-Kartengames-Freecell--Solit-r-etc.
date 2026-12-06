import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  CheckCircle2,
  Lightbulb,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { CardBackView, CardView, SuitSvgIcon } from '../../freecell/components/CardView';
import { SolvabilityBanner } from '../../../components/SolvabilityBanner';
import { SolvabilityReport } from '../../../solvers/types';
import { getFoundationIndexForSuit } from '../../freecell/deck';
import { Card, SUIT_METADATA, SUITS_ORDER } from '../../freecell/types';
import { getKlondikeMovableCards, validateKlondikeMove } from '../engine';
import {
  KlondikeGameState,
  KlondikeHint,
  KlondikeLocation,
} from '../types';

interface KlondikeBoardProps {
  gameState: KlondikeGameState;
  totalMoveCount: number;
  hintsUsed: number;
  hintPenaltyMoves: number;
  solvabilityReport: SolvabilityReport | null;
  hintNoticeMessage: string | null;
  selectedLocation: KlondikeLocation | null;
  activeHint: KlondikeHint | null;
  onSelectLocation: (loc: KlondikeLocation | null) => void;
  onStockClick: () => void;
  onAttemptMove: (from: KlondikeLocation, to: KlondikeLocation) => boolean;
  onQuickMove: (from: KlondikeLocation) => boolean;
  onUndo: () => void;
  onRestart: () => void;
  onNewGame: () => void;
  onDismissSolvabilityReport: () => void;
}

interface KlondikeDragState {
  from: KlondikeLocation;
  cards: Card[];
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  cardWidth: number;
}

export const KlondikeBoard: React.FC<KlondikeBoardProps> = ({
  gameState,
  totalMoveCount,
  hintsUsed,
  hintPenaltyMoves,
  solvabilityReport,
  hintNoticeMessage,
  selectedLocation,
  activeHint,
  onSelectLocation,
  onStockClick,
  onAttemptMove,
  onQuickMove,
  onUndo,
  onRestart,
  onNewGame,
  onDismissSolvabilityReport,
}) => {
  const [dragState, setDragState] = useState<KlondikeDragState | null>(null);
  const [hoveredDropTarget, setHoveredDropTarget] =
    useState<KlondikeLocation | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  // Confetti on Win
  useEffect(() => {
    if (gameState.isWon) {
      confetti({
        particleCount: 120,
        spread: 85,
        origin: { y: 0.6 },
      });
    }
  }, [gameState.isWon]);

  // Global Pointer Tracking for Drag & Drop
  useEffect(() => {
    if (!dragState) return;

    const findDropTargetAtPoint = (
      clientX: number,
      clientY: number
    ): KlondikeLocation | null => {
      const elements = document.elementsFromPoint(clientX, clientY);
      for (const el of elements) {
        const dropZone = (el as HTMLElement).closest('[data-klondike-drop-pile]');
        if (dropZone) {
          const pile = dropZone.getAttribute('data-klondike-drop-pile') as
            | 'foundation'
            | 'tableau';
          const index = parseInt(
            dropZone.getAttribute('data-klondike-drop-index') || '0',
            10
          );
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
      if (candidate && validateKlondikeMove(gameState, dragState.from, candidate)) {
        setHoveredDropTarget(candidate);
      } else {
        setHoveredDropTarget(null);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(
        e.clientX - dragState.startX,
        e.clientY - dragState.startY
      );
      if (dist > 6) {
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
    location: KlondikeLocation
  ) => {
    if (e.button !== 0) return;
    const movable = getKlondikeMovableCards(gameState, location);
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

  const handleLocationClick = (targetLoc: KlondikeLocation) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }

    if (selectedLocation) {
      if (
        selectedLocation.pile === targetLoc.pile &&
        selectedLocation.index === targetLoc.index &&
        selectedLocation.faceUpIndex === targetLoc.faceUpIndex
      ) {
        onSelectLocation(null);
        return;
      }

      const dst: KlondikeLocation = {
        pile: targetLoc.pile,
        index: targetLoc.index,
      };
      if (onAttemptMove(selectedLocation, dst)) {
        return;
      }
    }

    const movable = getKlondikeMovableCards(gameState, targetLoc);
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

  const isPileHintTarget = (
    pile: 'foundation' | 'tableau',
    index: number
  ): boolean => {
    if (!activeHint?.move) return false;
    return activeHint.move.to.pile === pile && activeHint.move.to.index === index;
  };

  const isPileHoveredDropTarget = (
    pile: 'foundation' | 'tableau',
    index: number
  ): boolean => {
    if (!hoveredDropTarget) return false;
    return hoveredDropTarget.pile === pile && hoveredDropTarget.index === index;
  };

  // Visible Waste Cards (up to 3 fanned cards when drawMode === 3, or top 1 when drawMode === 1)
  const visibleWasteCount = gameState.drawMode === 3 ? 3 : 1;
  const visibleWasteCards = gameState.waste.slice(-visibleWasteCount);

  return (
    <main
      className="relative flex-1 w-full overflow-y-auto overflow-x-hidden px-3 sm:px-6 py-4 select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onSelectLocation(null);
        }
      }}
    >
      <div className="max-w-[1340px] mx-auto flex flex-col gap-5">
        {/* Top Section: Stock & Waste (Left) + Hint Status (Center) + 4 Foundations (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Stock & Waste Pile */}
          <div className="lg:col-span-5 bg-white/55 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3 border border-slate-300/70 dark:border-white/10 shadow-sm">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Nachziehstapel ({gameState.drawMode}-Karten-Modus)
              </span>
              <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                Reststapel: {gameState.stock.length} · Offen: {gameState.waste.length}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2.5 sm:gap-3 items-center">
              {/* Slot 1: Stock Pile (Click to draw or recycle) */}
              <div className="relative w-full aspect-[5/7]">
                {gameState.stock.length > 0 ? (
                  <div className="relative w-full h-full">
                    <CardBackView
                      isInteractive
                      isHinted={Boolean(activeHint?.drawFromStock)}
                      onClick={(e) => {
                        e.stopPropagation();
                        onStockClick();
                      }}
                    />
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/65 text-[10px] font-mono font-bold text-white pointer-events-none">
                      {gameState.stock.length}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onStockClick}
                    className={`w-full h-full rounded-[11px] border-2 border-dashed flex flex-col items-center justify-center gap-1 transition ${
                      activeHint?.drawFromStock
                        ? 'border-amber-400 bg-amber-500/20 animate-pulse'
                        : 'border-slate-400/70 dark:border-white/20 bg-slate-200/60 dark:bg-black/30 hover:border-sky-500'
                    }`}
                    title="Nachziehstapel neu umdrehen"
                  >
                    <RotateCcw className="w-6 h-6 text-sky-600 dark:text-sky-400" />
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Neu drehen
                    </span>
                  </button>
                )}
              </div>

              {/* Slots 2..3: Waste Pile (Fanned if 3-card mode) */}
              <div className="col-span-2 relative w-full flex items-center">
                <div className="relative w-1/2 aspect-[5/7]">
                  {visibleWasteCards.length === 0 && (
                    <div className="w-full h-full rounded-[11px] bg-slate-200/50 dark:bg-black/25 border-2 border-dashed border-slate-300/70 dark:border-white/10 flex items-center justify-center">
                      <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 dark:text-white/20">
                        Ablage
                      </span>
                    </div>
                  )}

                  {visibleWasteCards.map((card, idx) => {
                    const isTopPlayable = idx === visibleWasteCards.length - 1;
                    const loc: KlondikeLocation = { pile: 'waste', index: 0 };
                    const isSelected = selectedLocation?.pile === 'waste';

                    return (
                      <div
                        key={card.id}
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: `${idx * 22}px`,
                          width: '100%',
                          zIndex: idx + 1,
                        }}
                        className={
                          isCardBeingDragged(card.id) ? 'opacity-25' : 'opacity-100'
                        }
                      >
                        <CardView
                          card={card}
                          isPlayable={isTopPlayable}
                          isSelected={isTopPlayable && isSelected}
                          isHinted={isTopPlayable && isCardHintSource(card.id)}
                          onPointerDown={(e) => {
                            if (!isTopPlayable) return;
                            e.stopPropagation();
                            handleCardPointerDown(e, loc);
                          }}
                          onClick={(e) => {
                            if (!isTopPlayable) return;
                            e.stopPropagation();
                            handleLocationClick(loc);
                          }}
                          onDoubleClick={(e) => {
                            if (!isTopPlayable) return;
                            e.stopPropagation();
                            onQuickMove(loc);
                          }}
                          onContextMenu={(e) => {
                            if (!isTopPlayable) return;
                            e.preventDefault();
                            e.stopPropagation();
                            onQuickMove(loc);
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Slot 4: Helper Info */}
              <div className="hidden sm:flex flex-col items-center justify-center text-center px-1 opacity-75">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Leere Spalte
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  Nur für Könige (K)
                </span>
              </div>
            </div>
          </div>

          {/* Center Hint / Progress Pill */}
          <div className="lg:col-span-2 hidden lg:flex flex-col items-center justify-center text-center px-2">
            {activeHint ? (
              <div className="w-full rounded-xl bg-amber-500/15 border border-amber-500/35 p-3 text-amber-900 dark:text-amber-200 shadow-sm">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1">
                  <Lightbulb className="w-4 h-4" />
                  <span>Tipp</span>
                </div>
                <p className="text-xs leading-snug font-medium">
                  {activeHint.reasonDe}
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 opacity-75">
                <div className="w-11 h-11 rounded-2xl bg-slate-200/80 dark:bg-white/5 border border-slate-300/70 dark:border-white/10 flex items-center justify-center text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {gameState.foundations.reduce((acc, p) => acc + p.length, 0)}/52
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Doppelklick = Schnellzug
                </span>
              </div>
            )}
          </div>

          {/* 4 Foundations (Ablagestapel A -> K) */}
          <div className="lg:col-span-5 bg-white/55 dark:bg-white/[0.04] backdrop-blur-md rounded-2xl p-3 border border-slate-300/70 dark:border-white/10 shadow-sm">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ablagestapel (Ass → König)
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
                    key={`klondike-foundation-${suit}`}
                    data-klondike-drop-pile="foundation"
                    data-klondike-drop-index={idx}
                    onClick={() =>
                      handleLocationClick({ pile: 'foundation', index: idx })
                    }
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
                        isPlayable
                        isHintTarget={isHintDst}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          handleCardPointerDown(e, {
                            pile: 'foundation',
                            index: idx,
                          });
                        }}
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

        {/* 7 Klondike Tableau Columns */}
        <div className="grid grid-cols-7 gap-2.5 sm:gap-4 pt-1 pb-24">
          {gameState.tableaus.map((column, colIdx) => {
            const isHintDst = isPileHintTarget('tableau', colIdx);
            const isDropTarget = isPileHoveredDropTarget('tableau', colIdx);

            const faceDownOffset = 14;
            const faceUpOffset = column.faceUp.length > 9 ? 25 : 30;
            const totalHeight =
              185 +
              column.faceDown.length * faceDownOffset +
              Math.max(0, column.faceUp.length - 1) * faceUpOffset;

            return (
              <div
                key={`klondike-col-${colIdx}`}
                data-klondike-drop-pile="tableau"
                data-klondike-drop-index={colIdx}
                style={{ minHeight: `${totalHeight}px` }}
                onClick={() => {
                  if (column.faceDown.length === 0 && column.faceUp.length === 0) {
                    handleLocationClick({ pile: 'tableau', index: colIdx });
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
                {/* Empty Column Base Slot (Accepts Kings) */}
                <div className="w-full aspect-[5/7] rounded-[11px] bg-slate-200/45 dark:bg-white/[0.03] border-2 border-dashed border-slate-300/70 dark:border-white/10 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xs font-bold text-slate-400/70 dark:text-white/20">
                    K
                  </span>
                </div>

                {/* Face-Down Cards */}
                {column.faceDown.map((card, fdIdx) => (
                  <div
                    key={`fd-${card.id}`}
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
                  const loc: KlondikeLocation = {
                    pile: 'tableau',
                    index: colIdx,
                    faceUpIndex: fuIdx,
                  };
                  const isSelected =
                    selectedLocation?.pile === 'tableau' &&
                    selectedLocation.index === colIdx &&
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
                        isCardBeingDragged(card.id) ? 'opacity-25' : 'opacity-100'
                      }`}
                    >
                      <CardView
                        card={card}
                        isPlayable
                        isSelected={isSelected}
                        isHinted={isCardHintSource(card.id)}
                        isHintTarget={isHintDst && isBottom}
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
                key={`klondike-drag-${card.id}`}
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

      {/* Victory Modal */}
      {gameState.isWon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-md p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#242830] border border-slate-200 dark:border-white/15 shadow-win-flyout p-6 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Klondike Solitär gewonnen!
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
              Du hast Klondike Deal <strong>#{gameState.gameNumber}</strong> erfolgreich gelöst!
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
                <span className="text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400">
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
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md transition"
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
