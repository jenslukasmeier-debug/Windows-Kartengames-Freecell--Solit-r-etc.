import React from 'react';
import {
  CheckCircle2,
  Lock,
  Moon,
  Play,
  Sparkles,
  Sun,
  Trophy,
} from 'lucide-react';
import { CardView } from '../games/freecell/components/CardView';
import { FreeCellStats } from '../games/freecell/useFreeCell';
import { KlondikeStats } from '../games/klondike/useKlondike';
import { SpiderStats } from '../games/spider/useSpider';
import { CLASSIC_GAMES_CATALOG, ScreenView } from '../types/platform';

interface HomeLauncherProps {
  darkMode: boolean;
  freeCellStats: FreeCellStats;
  klondikeStats: KlondikeStats;
  spiderStats: SpiderStats;
  onSelectGame: (view: ScreenView) => void;
  onToggleDarkMode: () => void;
}

export const HomeLauncher: React.FC<HomeLauncherProps> = ({
  darkMode,
  freeCellStats,
  klondikeStats,
  spiderStats,
  onSelectGame,
  onToggleDarkMode,
}) => {
  const totalWins =
    freeCellStats.solvedGameNumbers.length +
    klondikeStats.solvedGameNumbers.length +
    spiderStats.solvedGameNumbers.length;

  return (
    <div className="flex-1 w-full overflow-y-auto px-4 sm:px-8 py-6">
      <div className="max-w-[1360px] mx-auto flex flex-col gap-7">
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 bg-white/75 dark:bg-[#20242b]/85 backdrop-blur-xl rounded-2xl p-5 border border-slate-300/70 dark:border-white/10 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-13 h-13 p-3 rounded-2xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 text-white shadow-md flex items-center justify-center">
              <Sparkles className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Windows 11 Kartenspiel-Suite
                </h1>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                  Solitaire Collection
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Wähle dein gewünschtes Spiel — dein Spielstand und alle gelösten Deals werden automatisch gespeichert.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-800 dark:text-amber-300">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-bold">
                Gesamt gelöst: {totalWins} Spiele
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Hellen Modus aktivieren' : 'Dunklen Modus aktivieren'}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-white/10 text-xs font-medium transition"
            >
              {darkMode ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span>Hell</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-slate-700" />
                  <span>Dunkel</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Main Playable Games Grid (3 Columns: FreeCell, Klondike, Spider) */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 px-1">
            Verfügbare Solitär-Klassiker (3 Spiele aktiv)
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Card 1: FreeCell */}
            <div
              onClick={() => onSelectGame('freecell')}
              className="group cursor-pointer rounded-3xl bg-white/85 dark:bg-[#222730]/90 backdrop-blur-xl border border-slate-300/80 dark:border-white/10 hover:border-sky-500/70 shadow-sm hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative h-40 bg-gradient-to-br from-sky-600 via-blue-700 to-indigo-900 p-5 overflow-hidden flex items-center justify-between">
                  <div className="relative z-10 max-w-[62%]">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/20 text-white backdrop-blur-sm mb-1.5">
                      ♠ Klassiker #1
                    </span>
                    <h3 className="text-xl font-extrabold text-white tracking-tight">
                      FreeCell
                    </h3>
                    <p className="text-xs text-sky-100/90 mt-1">
                      8 Spalten · 4 Free Cells · 100 % offen
                    </p>
                  </div>

                  <div className="relative w-28 h-28 flex items-center justify-center pointer-events-none">
                    <div className="w-16 -rotate-12 -translate-x-3 translate-y-2 transition-transform group-hover:-rotate-15 group-hover:-translate-x-4">
                      <CardView
                        card={{ id: 'preview-s-13', suit: 'spades', rank: 13, color: 'black' }}
                        isPlayable={false}
                      />
                    </div>
                    <div className="w-16 rotate-6 translate-x-3 translate-y-1 transition-transform group-hover:rotate-12 group-hover:translate-x-4">
                      <CardView
                        card={{ id: 'preview-h-12', suit: 'hearts', rank: 12, color: 'red' }}
                        isPlayable={false}
                      />
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed min-h-[54px]">
                    {CLASSIC_GAMES_CATALOG[0].description}
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-100/90 dark:bg-black/25 border border-slate-200/80 dark:border-white/10">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Aktuell
                      </span>
                      <span className="text-sm font-mono font-bold text-sky-600 dark:text-sky-400">
                        #{freeCellStats.lastGameNumber}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Gelöst
                      </span>
                      <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {freeCellStats.solvedGameNumbers.length}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Rekord
                      </span>
                      <span className="text-sm font-mono font-bold text-slate-800 dark:text-white">
                        {freeCellStats.bestMoveCount ?? '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 pt-1 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Deal #{freeCellStats.lastGameNumber}
                </span>
                <button
                  type="button"
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 group-hover:bg-sky-500 text-white shadow-sm transition"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>FreeCell starten</span>
                </button>
              </div>
            </div>

            {/* Card 2: Klondike Solitaire */}
            <div
              onClick={() => onSelectGame('klondike')}
              className="group cursor-pointer rounded-3xl bg-white/85 dark:bg-[#222730]/90 backdrop-blur-xl border border-slate-300/80 dark:border-white/10 hover:border-emerald-500/70 shadow-sm hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative h-40 bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-900 p-5 overflow-hidden flex items-center justify-between">
                  <div className="relative z-10 max-w-[62%]">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/20 text-white backdrop-blur-sm mb-1.5">
                      ♥ Klassiker #2
                    </span>
                    <h3 className="text-xl font-extrabold text-white tracking-tight">
                      Klondike Solitär
                    </h3>
                    <p className="text-xs text-emerald-100/90 mt-1">
                      7 Spalten · 1- oder 3-Karten-Ziehen
                    </p>
                  </div>

                  <div className="relative w-28 h-28 flex items-center justify-center pointer-events-none">
                    <div className="w-16 -rotate-12 -translate-x-3 translate-y-2 transition-transform group-hover:-rotate-15 group-hover:-translate-x-4">
                      <CardView
                        card={{ id: 'preview-d-11', suit: 'diamonds', rank: 11, color: 'red' }}
                        isPlayable={false}
                      />
                    </div>
                    <div className="w-16 rotate-6 translate-x-3 translate-y-1 transition-transform group-hover:rotate-12 group-hover:translate-x-4">
                      <CardView
                        card={{ id: 'preview-c-1', suit: 'clubs', rank: 1, color: 'black' }}
                        isPlayable={false}
                      />
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed min-h-[54px]">
                    {CLASSIC_GAMES_CATALOG[1].description}
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-100/90 dark:bg-black/25 border border-slate-200/80 dark:border-white/10">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Aktuell
                      </span>
                      <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        #{klondikeStats.lastGameNumber}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Gelöst
                      </span>
                      <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {klondikeStats.solvedGameNumbers.length}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Modus
                      </span>
                      <span className="text-sm font-mono font-bold text-slate-800 dark:text-white">
                        {klondikeStats.preferredDrawMode} {klondikeStats.preferredDrawMode === 1 ? 'Karte' : 'Karten'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 pt-1 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Deal #{klondikeStats.lastGameNumber}
                </span>
                <button
                  type="button"
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 group-hover:bg-emerald-500 text-white shadow-sm transition"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Klondike starten</span>
                </button>
              </div>
            </div>

            {/* Card 3: Spider Solitaire (NEW!) */}
            <div
              onClick={() => onSelectGame('spider')}
              className="group cursor-pointer rounded-3xl bg-white/85 dark:bg-[#222730]/90 backdrop-blur-xl border border-slate-300/80 dark:border-white/10 hover:border-purple-500/70 shadow-sm hover:shadow-xl transition-all duration-200 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative h-40 bg-gradient-to-br from-purple-600 via-indigo-700 to-slate-900 p-5 overflow-hidden flex items-center justify-between">
                  <div className="relative z-10 max-w-[62%]">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/20 text-white backdrop-blur-sm mb-1.5">
                      ♣ Neu hinzugefügt
                    </span>
                    <h3 className="text-xl font-extrabold text-white tracking-tight">
                      Spider Solitär
                    </h3>
                    <p className="text-xs text-purple-100/90 mt-1">
                      10 Spalten · 1, 2 oder 4 Farben
                    </p>
                  </div>

                  <div className="relative w-28 h-28 flex items-center justify-center pointer-events-none">
                    <div className="w-16 -rotate-12 -translate-x-3 translate-y-2 transition-transform group-hover:-rotate-15 group-hover:-translate-x-4">
                      <CardView
                        card={{ id: 'preview-sp-13', suit: 'spades', rank: 13, color: 'black' }}
                        isPlayable={false}
                      />
                    </div>
                    <div className="w-16 rotate-6 translate-x-3 translate-y-1 transition-transform group-hover:rotate-12 group-hover:translate-x-4">
                      <CardView
                        card={{ id: 'preview-cl-12', suit: 'clubs', rank: 12, color: 'black' }}
                        isPlayable={false}
                      />
                    </div>
                  </div>
                </div>

                <div className="p-5">
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed min-h-[54px]">
                    {CLASSIC_GAMES_CATALOG[2].description}
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-100/90 dark:bg-black/25 border border-slate-200/80 dark:border-white/10">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Aktuell
                      </span>
                      <span className="text-sm font-mono font-bold text-purple-600 dark:text-purple-400">
                        #{spiderStats.lastGameNumber}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Gelöst
                      </span>
                      <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {spiderStats.solvedGameNumbers.length}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Stufe
                      </span>
                      <span className="text-sm font-mono font-bold text-slate-800 dark:text-white">
                        {spiderStats.preferredSuitCount}{' '}
                        {spiderStats.preferredSuitCount === 1 ? 'Farbe' : 'Farben'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 pt-1 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Deal #{spiderStats.lastGameNumber}
                </span>
                <button
                  type="button"
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 group-hover:bg-purple-500 text-white shadow-sm transition"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Spider starten</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Upcoming Suite Modules */}
        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 px-1">
            Weitere vorbereitete Klassiker-Module
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CLASSIC_GAMES_CATALOG.slice(3).map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-white/55 dark:bg-white/[0.03] border border-slate-300/60 dark:border-white/10 p-4 flex items-center justify-between opacity-80"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-slate-200 dark:bg-white/10 flex items-center justify-center text-lg font-bold text-slate-700 dark:text-slate-200">
                    {item.suitSymbol}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                        {item.title}
                      </h3>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" />
                        {item.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
