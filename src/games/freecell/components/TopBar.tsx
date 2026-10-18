import React, { useState } from 'react';
import {
  CheckCircle2,
  Hash,
  Home,
  Layers,
  Lightbulb,
  Moon,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Sun,
  Trophy,
  Undo2,
} from 'lucide-react';
import { isKnownSolvableDeal } from '../deck';
import { KlondikeDrawMode } from '../../klondike/types';
import { SpiderSuitCount } from '../../spider/types';

export interface GameStatsSummary {
  solvedGameNumbers: number[];
}

interface TopBarProps {
  gameTitle?: string;
  gameSubtitle?: string;
  accentSymbol?: string;
  gameNumber: number;
  moveCount: number;
  elapsedSeconds: number;
  canUndo: boolean;
  canAutoComplete?: boolean;
  autoFoundationEnabled?: boolean;
  isCurrentGameAlreadySolved: boolean;
  darkMode: boolean;
  stats: GameStatsSummary;
  klondikeDrawMode?: KlondikeDrawMode;
  onToggleKlondikeDrawMode?: () => void;
  spiderSuitCount?: SpiderSuitCount;
  onChangeSpiderSuitCount?: (suits: SpiderSuitCount) => void;
  onNavigateHome: () => void;
  onUndo: () => void;
  onHint: () => void;
  onRestart: () => void;
  onNewRandomGame: () => void;
  onNextSequentialGame: () => void;
  onSelectGameNumber: (seed: number) => void;
  onAutoComplete?: () => void;
  onToggleAutoFoundation?: () => void;
  onToggleDarkMode: () => void;
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const TopBar: React.FC<TopBarProps> = ({
  gameTitle = 'FreeCell',
  gameSubtitle = 'Offizieller Microsoft-Deal-Generator',
  accentSymbol = '♠',
  gameNumber,
  moveCount,
  elapsedSeconds,
  canUndo,
  canAutoComplete = false,
  autoFoundationEnabled,
  isCurrentGameAlreadySolved,
  darkMode,
  stats,
  klondikeDrawMode,
  onToggleKlondikeDrawMode,
  spiderSuitCount,
  onChangeSpiderSuitCount,
  onNavigateHome,
  onUndo,
  onHint,
  onRestart,
  onNewRandomGame,
  onNextSequentialGame,
  onSelectGameNumber,
  onAutoComplete,
  onToggleAutoFoundation,
  onToggleDarkMode,
}) => {
  const [showSeedModal, setShowSeedModal] = useState(false);
  const [seedInput, setSeedInput] = useState(String(gameNumber));

  const handleOpenSeedModal = () => {
    setSeedInput(String(gameNumber));
    setShowSeedModal(true);
  };

  const handleSeedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(seedInput, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 9999999) {
      onSelectGameNumber(parsed);
      setShowSeedModal(false);
    }
  };

  const parsedPreview = parseInt(seedInput, 10);
  const isSolvablePreview =
    !Number.isNaN(parsedPreview) && isKnownSolvableDeal(parsedPreview);
  const isPreviewAlreadySolved =
    !Number.isNaN(parsedPreview) && stats.solvedGameNumbers.includes(parsedPreview);

  return (
    <>
      <header className="w-full px-4 py-2.5 border-b border-slate-300/70 dark:border-white/10 bg-white/75 dark:bg-[#20242a]/80 backdrop-blur-xl z-40 transition-colors">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Home Button, App Branding & Game Seed Selector */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onNavigateHome}
              title="Zurück zum Startbildschirm (Spielauswahl)"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-800 dark:text-white border border-slate-300/80 dark:border-white/10 shadow-sm transition"
            >
              <Home className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Startmenü</span>
            </button>

            <div className="h-6 w-px bg-slate-300/80 dark:bg-white/10 hidden sm:block" />

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-500 to-blue-700 flex items-center justify-center text-white shadow-sm">
                <span className="text-base font-bold leading-none">{accentSymbol}</span>
              </div>
              <div className="hidden sm:block">
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                    {gameTitle}
                  </h1>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {gameSubtitle}
                </p>
              </div>
            </div>

            {/* Game Number Badge / Picker Trigger */}
            <button
              type="button"
              onClick={handleOpenSeedModal}
              title="Spielnummer (Game-ID) auswählen & gelöste Spiele ansehen"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200/80 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-white/10 transition"
            >
              <Hash className="w-3.5 h-3.5 text-sky-500" />
              <span>Spiel #{gameNumber}</span>
              {isCurrentGameAlreadySolved && (
                <span
                  title="Dieses Spiel hast du bereits gelöst!"
                  className="ml-1 inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Gelöst</span>
                </span>
              )}
            </button>

            {/* Optional Klondike Draw-Mode Switcher (1 Card vs 3 Cards) */}
            {klondikeDrawMode && onToggleKlondikeDrawMode && (
              <button
                type="button"
                onClick={onToggleKlondikeDrawMode}
                title="Zwischen 1-Karte-Ziehen und 3-Karten-Ziehen wechseln"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 transition"
              >
                <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {klondikeDrawMode} {klondikeDrawMode === 1 ? 'Karte' : 'Karten'}
                </span>
              </button>
            )}

            {/* Optional Spider Suit Count Switcher (1, 2, or 4 Suits) */}
            {spiderSuitCount && onChangeSpiderSuitCount && (
              <div className="flex items-center rounded-lg bg-slate-100 dark:bg-white/5 p-0.5 border border-slate-300/80 dark:border-white/10">
                {([1, 2, 4] as SpiderSuitCount[]).map((sc) => {
                  const active = spiderSuitCount === sc;
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => onChangeSpiderSuitCount(sc)}
                      className={`px-2 py-1 rounded-md text-xs font-semibold transition ${
                        active
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                      }`}
                    >
                      {sc} {sc === 1 ? 'Farbe' : 'Farben'}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Center: Live Telemetry (Moves, Timer, Solved Games Count) */}
          <div className="flex items-center gap-2 sm:gap-4 px-3.5 py-1.5 rounded-xl bg-slate-100/90 dark:bg-black/25 border border-slate-200/90 dark:border-white/10">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400">Züge:</span>
              <span className="text-sm font-mono font-semibold text-slate-900 dark:text-white">
                {moveCount}
              </span>
            </div>

            <div className="h-4 w-px bg-slate-300 dark:bg-white/10" />

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400">Zeit:</span>
              <span className="text-sm font-mono font-semibold text-slate-900 dark:text-white">
                {formatDuration(elapsedSeconds)}
              </span>
            </div>

            <div className="h-4 w-px bg-slate-300 dark:bg-white/10 hidden md:block" />

            <button
              type="button"
              onClick={handleOpenSeedModal}
              className="hidden md:flex items-center gap-1.5 hover:opacity-80 transition"
              title="Klicken, um deine gelösten Spiele zu sehen"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {stats.solvedGameNumbers.length} gelöst
              </span>
            </button>
          </div>

          {/* Right: Command Bar Actions (Undo, Hint, Restart, New Game, Theme) */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {canAutoComplete && onAutoComplete && (
              <button
                type="button"
                onClick={onAutoComplete}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition animate-pulse"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Lösen</span>
              </button>
            )}

            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Letzten Zug rückgängig machen (Strg+Z)"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-40 disabled:pointer-events-none text-slate-800 dark:text-slate-100 border border-slate-300/80 dark:border-white/10 shadow-sm transition"
            >
              <Undo2 className="w-3.5 h-3.5 text-sky-500" />
              <span>Rückgängig</span>
            </button>

            <button
              type="button"
              onClick={onHint}
              title="Gültigen nächsten Zug anzeigen (Taste H)"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 transition"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
              <span>Hinweis</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              title="Aktuelles Spiel (#) neu starten"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-800 dark:text-slate-100 border border-slate-300/80 dark:border-white/10 shadow-sm transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Neustart</span>
            </button>

            <button
              type="button"
              onClick={onNewRandomGame}
              title="Neues, noch ungelöstes Spiel starten"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-sm transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Neues Spiel</span>
            </button>

            {onToggleAutoFoundation !== undefined &&
              autoFoundationEnabled !== undefined && (
                <button
                  type="button"
                  onClick={onToggleAutoFoundation}
                  title="Sichere Karten automatisch auf die Ablagestapel legen"
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition hidden xl:flex items-center gap-1.5 ${
                    autoFoundationEnabled
                      ? 'bg-sky-500/15 border-sky-500/30 text-sky-700 dark:text-sky-300'
                      : 'bg-slate-100 dark:bg-white/5 border-slate-300/70 dark:border-white/10 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span>Auto-Ablage: {autoFoundationEnabled ? 'An' : 'Aus'}</span>
                </button>
              )}

            <button
              type="button"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Hellen Modus aktivieren' : 'Dunklen Modus aktivieren'}
              className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-white/10 transition"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Windows 11 Fluent Dialog for Game Number (Seed) Selection & Solved History */}
      {showSeedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#282c34] border border-slate-200 dark:border-white/15 shadow-win-flyout p-6">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Hash className="w-5 h-5 text-sky-500" />
              <span>{gameTitle} — Spielnummer & Fortschritt</span>
            </h2>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Dein aktuelles Spiel wird automatisch gespeichert. Bereits gelöste Spiele werden bei „Neues Spiel“ übersprungen, damit sich kein Spiel wiederholt.
            </p>

            <form onSubmit={handleSeedSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Spielnummer eingeben (1 – 9.999.999)
                </label>
                <input
                  type="number"
                  min={1}
                  max={9999999}
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  autoFocus
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-black/30 border border-slate-300 dark:border-white/15 text-slate-900 dark:text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {!Number.isNaN(parsedPreview) && (
                  <div className="mt-1.5 space-y-1">
                    <p
                      className={`text-xs font-medium ${
                        isSolvablePreview
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isSolvablePreview
                        ? '✓ Gültiger Microsoft-Deal-Seed.'
                        : '⚠ Hinweis: Deal #' +
                          parsedPreview +
                          ' gehört zu den bekannten unlösbaren Seeds!'}
                    </p>
                    {isPreviewAlreadySolved && (
                      <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                        ★ Du hast Spiel #{parsedPreview} bereits gelöst!
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Solved Games List */}
              <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-black/25 border border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Bereits gelöste Spiele ({stats.solvedGameNumbers.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onNextSequentialGame();
                      setShowSeedModal(false);
                    }}
                    className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Nächstes ungelöstes (#{gameNumber + 1}+) →
                  </button>
                </div>

                {stats.solvedGameNumbers.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Noch keine Spiele in {gameTitle} abgeschlossen.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                    {stats.solvedGameNumbers.map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setSeedInput(String(num))}
                        className="px-2 py-0.5 rounded text-xs font-mono bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                      >
                        #{num} ✓
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSeedModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-sm"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Spiel starten</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
