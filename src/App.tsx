import React, { useEffect, useState } from 'react';
import { Home, Info } from 'lucide-react';
import { HomeLauncher } from './components/HomeLauncher';
import { FreeCellBoard } from './games/freecell/components/FreeCellBoard';
import { TopBar } from './games/freecell/components/TopBar';
import { useFreeCell } from './games/freecell/useFreeCell';
import { KlondikeBoard } from './games/klondike/components/KlondikeBoard';
import { useKlondike } from './games/klondike/useKlondike';
import { SpiderBoard } from './games/spider/components/SpiderBoard';
import { useSpider } from './games/spider/useSpider';
import { ScreenView } from './types/platform';
import { getPersistedItem, setPersistedItem } from './utils/persistentStorage';

const THEME_STORAGE_KEY = 'win11_freecell_dark_mode_v1';

function loadInitialDarkMode(): boolean {
  const saved = getPersistedItem(THEME_STORAGE_KEY);
  if (saved !== null) {
    return saved === 'true';
  }
  // Default to Light Mode (Heller Modus)
  return false;
}

export const App: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(loadInitialDarkMode);
  const [currentScreen, setCurrentScreen] = useState<ScreenView>('home');

  const freeCell = useFreeCell();
  const klondike = useKlondike();
  const spider = useSpider();

  // Sync Dark/Light mode class with root HTML element & persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    setPersistedItem(THEME_STORAGE_KEY, String(darkMode));
  }, [darkMode]);

  // Global Keyboard Shortcuts (Ctrl+Z = Undo, H = Hint, P = Check Solvability, R = Restart)
  useEffect(() => {
    if (currentScreen === 'home') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)
      ) {
        return;
      }

      const activeController =
        currentScreen === 'freecell'
          ? freeCell
          : currentScreen === 'klondike'
          ? klondike
          : spider;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        activeController.undoMove();
      } else if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        activeController.requestHint();
      } else if (e.key.toLowerCase() === 'p' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        activeController.checkSolvability();
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        activeController.restartCurrentGame();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentScreen, freeCell, klondike, spider]);

  return (
    <div className="min-h-screen h-screen w-screen flex flex-col overflow-hidden bg-gradient-to-br from-[#eef2f6] via-[#e2e8f0] to-[#cbd5e1] dark:from-[#14181f] dark:via-[#19202a] dark:to-[#11151c] text-slate-900 dark:text-slate-100 transition-colors duration-300">
      {/* 1. START SCREEN (HOME LAUNCHER) */}
      {currentScreen === 'home' && (
        <HomeLauncher
          darkMode={darkMode}
          freeCellStats={freeCell.stats}
          klondikeStats={klondike.stats}
          spiderStats={spider.stats}
          onSelectGame={(screen) => setCurrentScreen(screen)}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        />
      )}

      {/* 2. FREECELL VIEW */}
      {currentScreen === 'freecell' && (
        <>
          <TopBar
            gameTitle="FreeCell"
            gameSubtitle="Offizieller Microsoft-Deal-Generator"
            accentSymbol="♠"
            gameNumber={freeCell.gameState.gameNumber}
            moveCount={freeCell.totalMoveCount}
            rawMoveCount={freeCell.gameState.moveCount}
            hintPenaltyMoves={freeCell.hintPenaltyMoves}
            hintsUsed={freeCell.hintsUsed}
            hintsRemaining={freeCell.hintsRemaining}
            maxHints={freeCell.maxHints}
            nextHintPenalty={freeCell.nextHintPenalty}
            isAnalyzingHint={freeCell.isAnalyzingHint}
            isCheckingSolvability={freeCell.isCheckingSolvability}
            elapsedSeconds={freeCell.elapsedSeconds}
            canUndo={freeCell.gameState.history.length > 0}
            canAutoComplete={freeCell.canAutoComplete}
            autoFoundationEnabled={freeCell.autoFoundationEnabled}
            isCurrentGameAlreadySolved={freeCell.isCurrentGameAlreadySolved}
            darkMode={darkMode}
            stats={freeCell.stats}
            onNavigateHome={() => setCurrentScreen('home')}
            onUndo={freeCell.undoMove}
            onHint={freeCell.requestHint}
            onCheckSolvability={freeCell.checkSolvability}
            onRestart={freeCell.restartCurrentGame}
            onNewRandomGame={freeCell.startNewRandomGame}
            onNextSequentialGame={freeCell.startNextSequentialGame}
            onSelectGameNumber={freeCell.startGameByNumber}
            onAutoComplete={freeCell.triggerAutoComplete}
            onToggleAutoFoundation={() =>
              freeCell.setAutoFoundationEnabled((prev) => !prev)
            }
            onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          />

          <FreeCellBoard
            gameState={freeCell.gameState}
            totalMoveCount={freeCell.totalMoveCount}
            hintsUsed={freeCell.hintsUsed}
            hintPenaltyMoves={freeCell.hintPenaltyMoves}
            solvabilityReport={freeCell.solvabilityReport}
            hintNoticeMessage={freeCell.hintNoticeMessage}
            selectedLocation={freeCell.selectedLocation}
            activeHint={freeCell.activeHint}
            onSelectLocation={freeCell.setSelectedLocation}
            onAttemptMove={freeCell.attemptMove}
            onQuickMove={freeCell.attemptQuickMove}
            onUndo={freeCell.undoMove}
            onRestart={freeCell.restartCurrentGame}
            onNewGame={freeCell.startNewRandomGame}
            onDismissSolvabilityReport={freeCell.dismissSolvabilityReport}
          />
        </>
      )}

      {/* 3. KLONDIKE SOLITAIRE VIEW */}
      {currentScreen === 'klondike' && (
        <>
          <TopBar
            gameTitle="Klondike Solitär"
            gameSubtitle="7 Spalten · Nachziehstapel"
            accentSymbol="♥"
            gameNumber={klondike.gameState.gameNumber}
            moveCount={klondike.totalMoveCount}
            rawMoveCount={klondike.gameState.moveCount}
            hintPenaltyMoves={klondike.hintPenaltyMoves}
            hintsUsed={klondike.hintsUsed}
            hintsRemaining={klondike.hintsRemaining}
            maxHints={klondike.maxHints}
            nextHintPenalty={klondike.nextHintPenalty}
            isAnalyzingHint={klondike.isAnalyzingHint}
            isCheckingSolvability={klondike.isCheckingSolvability}
            elapsedSeconds={klondike.elapsedSeconds}
            canUndo={klondike.gameState.history.length > 0}
            canAutoComplete={klondike.canAutoComplete}
            autoFoundationEnabled={klondike.autoFoundationEnabled}
            isCurrentGameAlreadySolved={klondike.isCurrentGameAlreadySolved}
            darkMode={darkMode}
            stats={klondike.stats}
            klondikeDrawMode={klondike.gameState.drawMode}
            onToggleKlondikeDrawMode={klondike.toggleDrawMode}
            onNavigateHome={() => setCurrentScreen('home')}
            onUndo={klondike.undoMove}
            onHint={klondike.requestHint}
            onCheckSolvability={klondike.checkSolvability}
            onRestart={klondike.restartCurrentGame}
            onNewRandomGame={klondike.startNewRandomGame}
            onNextSequentialGame={klondike.startNextSequentialGame}
            onSelectGameNumber={(seed) =>
              klondike.startGameByNumber(seed, klondike.gameState.drawMode)
            }
            onAutoComplete={klondike.triggerAutoComplete}
            onToggleAutoFoundation={() =>
              klondike.setAutoFoundationEnabled((prev) => !prev)
            }
            onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          />

          <KlondikeBoard
            gameState={klondike.gameState}
            totalMoveCount={klondike.totalMoveCount}
            hintsUsed={klondike.hintsUsed}
            hintPenaltyMoves={klondike.hintPenaltyMoves}
            solvabilityReport={klondike.solvabilityReport}
            hintNoticeMessage={klondike.hintNoticeMessage}
            selectedLocation={klondike.selectedLocation}
            activeHint={klondike.activeHint}
            onSelectLocation={klondike.setSelectedLocation}
            onStockClick={klondike.handleStockClick}
            onAttemptMove={klondike.attemptMove}
            onQuickMove={klondike.attemptQuickMove}
            onUndo={klondike.undoMove}
            onRestart={klondike.restartCurrentGame}
            onNewGame={klondike.startNewRandomGame}
            onDismissSolvabilityReport={klondike.dismissSolvabilityReport}
          />
        </>
      )}

      {/* 4. SPIDER SOLITAIRE VIEW */}
      {currentScreen === 'spider' && (
        <>
          <TopBar
            gameTitle="Spider Solitär"
            gameSubtitle="10 Spalten · 104 Karten"
            accentSymbol="♣"
            gameNumber={spider.gameState.gameNumber}
            moveCount={spider.totalMoveCount}
            rawMoveCount={spider.gameState.moveCount}
            hintPenaltyMoves={spider.hintPenaltyMoves}
            hintsUsed={spider.hintsUsed}
            hintsRemaining={spider.hintsRemaining}
            maxHints={spider.maxHints}
            nextHintPenalty={spider.nextHintPenalty}
            isAnalyzingHint={spider.isAnalyzingHint}
            isCheckingSolvability={spider.isCheckingSolvability}
            elapsedSeconds={spider.elapsedSeconds}
            canUndo={spider.gameState.history.length > 0}
            isCurrentGameAlreadySolved={spider.isCurrentGameAlreadySolved}
            darkMode={darkMode}
            stats={spider.stats}
            spiderSuitCount={spider.gameState.suitCount}
            onChangeSpiderSuitCount={spider.changeSuitCount}
            onNavigateHome={() => setCurrentScreen('home')}
            onUndo={spider.undoMove}
            onHint={spider.requestHint}
            onCheckSolvability={spider.checkSolvability}
            onRestart={spider.restartCurrentGame}
            onNewRandomGame={spider.startNewRandomGame}
            onNextSequentialGame={spider.startNextSequentialGame}
            onSelectGameNumber={(seed) =>
              spider.startGameByNumber(seed, spider.gameState.suitCount)
            }
            onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          />

          <SpiderBoard
            gameState={spider.gameState}
            totalMoveCount={spider.totalMoveCount}
            hintsUsed={spider.hintsUsed}
            hintPenaltyMoves={spider.hintPenaltyMoves}
            solvabilityReport={spider.solvabilityReport}
            hintNoticeMessage={spider.hintNoticeMessage}
            selectedLocation={spider.selectedLocation}
            activeHint={spider.activeHint}
            stockWarningMessage={spider.stockWarningMessage}
            onSelectLocation={spider.setSelectedLocation}
            onDealStockRow={spider.handleDealStockRow}
            onAttemptMove={spider.attemptMove}
            onQuickMove={spider.attemptQuickMove}
            onUndo={spider.undoMove}
            onRestart={spider.restartCurrentGame}
            onNewGame={spider.startNewRandomGame}
            onDismissSolvabilityReport={spider.dismissSolvabilityReport}
          />
        </>
      )}

      {/* Windows 11 Status Footer */}
      <footer className="w-full px-4 py-1.5 border-t border-slate-300/70 dark:border-white/10 bg-white/65 dark:bg-[#1b1f26]/80 backdrop-blur-md text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between z-30">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-sky-500" />
            <span>
              {currentScreen === 'home'
                ? 'Wähle ein Spiel aus der Sammlung zum Starten oder Fortsetzen.'
                : 'Steuerung: Drag & Drop, Klick-zu-Klick oder Doppelklick/Rechtsklick für Schnellzug'}
            </span>
          </span>
          {currentScreen !== 'home' && (
            <span className="hidden md:inline text-slate-400 dark:text-slate-500">
              Shortcuts: [Strg+Z] Rückgängig · [H] Hinweis · [P] Lösbarkeit prüfen · [R] Neustart
            </span>
          )}
        </div>

        {currentScreen !== 'home' && (
          <button
            type="button"
            onClick={() => setCurrentScreen('home')}
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 font-medium transition"
          >
            <Home className="w-3.5 h-3.5 text-sky-500" />
            <span>Zur Spielauswahl</span>
          </button>
        )}
      </footer>
    </div>
  );
};

export default App;
