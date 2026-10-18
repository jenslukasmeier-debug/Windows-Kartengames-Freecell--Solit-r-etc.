export type ScreenView = 'home' | 'freecell' | 'klondike' | 'spider';

export interface ClassicGameMetadata {
  id: 'freecell' | 'klondike' | 'spider' | 'minesweeper';
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  available: boolean;
  accentFrom: string;
  accentTo: string;
  suitSymbol: string;
}

export const CLASSIC_GAMES_CATALOG: ClassicGameMetadata[] = [
  {
    id: 'freecell',
    title: 'FreeCell',
    subtitle: 'Strategisches Solitär mit 100 % offenen Karten',
    description:
      'Alle 52 Karten liegen von Beginn an offen. Nutze die 4 freien Zellen geschickt als Zwischenspeicher, um alle Karten von Ass bis König abzulegen.',
    badge: 'Spielbereit',
    available: true,
    accentFrom: '#0284c7',
    accentTo: '#1d4ed8',
    suitSymbol: '♠',
  },
  {
    id: 'klondike',
    title: 'Klondike Solitär',
    subtitle: 'Das originale Windows-Solitär (1- oder 3-Karten-Ziehen)',
    description:
      '7 Tableau-Spalten mit verdeckten Karten und ein Nachziehstapel. Decke verdeckte Karten auf, baue abwechselnd rot/schwarz abwärts und fülle die 4 Ablagestapel.',
    badge: 'Spielbereit',
    available: true,
    accentFrom: '#059669',
    accentTo: '#0f766e',
    suitSymbol: '♥',
  },
  {
    id: 'spider',
    title: 'Spider Solitär',
    subtitle: '10 Spalten · 2 Kartendecks (1, 2 oder 4 Farben)',
    description:
      'Spiele mit 104 Karten auf 10 Spalten in 3 Schwierigkeitsstufen (1 Farbe, 2 Farben oder alle 4 Farben). Komplette Reihen von König bis Ass einer Farbe werden abgelegt.',
    badge: 'Neu & Spielbereit',
    available: true,
    accentFrom: '#7c3aed',
    accentTo: '#4338ca',
    suitSymbol: '♣',
  },
  {
    id: 'minesweeper',
    title: 'Minesweeper',
    subtitle: 'Der Windows-Logik-Klassiker',
    description:
      'Entschärfe das Minenfeld durch logisches Kombinieren der Nachbarschaftszahlen ohne eine Mine auszulösen.',
    badge: 'In Vorbereitung',
    available: false,
    accentFrom: '#d97706',
    accentTo: '#b45309',
    suitSymbol: '♦',
  },
];
