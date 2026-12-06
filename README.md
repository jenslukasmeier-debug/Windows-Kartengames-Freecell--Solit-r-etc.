<div align="center">

<img src="./public/banner.svg" alt="Windows 11 Kartenspiel-Suite Banner" width="100%" />

<br />

# ♠️ Windows 11 Kartenspiel-Suite ♥️
### **FreeCell · Klondike Solitär · Spider Solitär (1, 2 & 4 Farben)**

*Eine moderne Desktop- und Web-Anwendung im nativen **Windows 11 Fluent Design (Light & Dark Mode)** mit maßgeschneiderten Vektor-Spielkarten, originalem Microsoft-Seed-Generator, mehrzügigen Web-Worker-Solvern und fairem Hinweis-System.*

[![Live Spielen (GitHub Pages)](https://img.shields.io/badge/%F0%9F%8E%AE_Direkt_im_Browser_spielen-GitHub_Pages-0284c7?style=for-the-badge)](https://jenslukasmeier-debug.github.io/Windows-Kartengames-Freecell--Solit-r-etc./)
[![Windows 11 Desktop](https://img.shields.io/badge/Windows_11-Native_Desktop_App-0067C0?style=for-the-badge&logo=windows11&logoColor=white)](#-windows-11-desktop-installation-setupexe)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 18](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-22c55e?style=for-the-badge)](./LICENSE)

</div>

---

## ✨ Projekt-Highlights

| Feature | Beschreibung |
| :--- | :--- |
| 🎴 **100 % Vektor-Hofkarten** | Doppelseitig gespiegelte, klassische Spielkarten-Illustrationen für **König (K)**, **Dame (Q)**, **Bube (J)** und **Ass (A)** sowie originale französische Pip-Raster (`2`–`10`) und gemusterte Kartenrückseiten – gestochen scharf auf jedem 4K/HiDPI-Display ohne externe Bildabhängigkeiten. |
| 🧠 **Mehrzügige Solver mit Zyklus-Erkennung** | Alle Spielanalysen laufen flüssig im Hintergrund (**Web Worker**): Ein echter Weighted-A\*-Lösungs-Solver für **FreeCell** sowie faire, mehrzügige Planer (ohne Einblick in verdeckte Karten) für **Klondike** und **Spider**. Sinnlose Hin-und-Her-Züge und Ablage-Ping-Pong werden konsequent ausgeschlossen. |
| ⚖️ **Faires Hinweis-Kontingent & Strafzüge** | Maximal **5 Hinweise pro Spiel** mit steigenden Zug-Kosten (**+2 / +4 / +6 / +8 / +10 Strafzüge**). Verbrauchte Hinweise und Strafzüge bleiben auch bei *„Rückgängig“* erhalten, sodass die Herausforderung fair und anspruchsvoll bleibt. |
| 🛡️ **Lösbarkeitsprüfung auf Knopfdruck** | Über den Button **„Lösbarkeit“** (Taste `P`) lässt sich jederzeit ohne Hinweis-Kosten und ohne Zug-Spoiler prüfen, ob das Spiel noch lösbar ist oder eine echte Sackgasse vorliegt. |
| 🔢 **Original Microsoft-Deals** | Implementiert den historischen Linearen Kongruenzgenerator (`state = (state * 214013 + 2531011) & 0x7FFFFFFF`). Spiel `#1` bis `#32000+` entsprechen exakt den bekannten Microsoft-FreeCell-Deals. |
| 💾 **Update-sichere Speicherung & Kein-Duplikat** | Sichert aktive Spielstände, gelöste Spielnummern (`solvedGameNumbers`) und Hinweis-Kontingente dauerhaft in einem festen Speicherverzeichnis (`%APPDATA%\Win11-Kartenspiel-Suite-SaveData\spielstand-datenbank.json`). Gelöste Deals werden bei *„Neu“* automatisch übersprungen. |
| 🌗 **Windows 11 Light & Dark Mode** | Startet standardmäßig im **Hellen Modus (Light Mode)** und lässt sich jederzeit per Klick in den **Dark Mode** umschalten. |

---

## 🎮 Enthaltene Spiele der Suite

### 1. ♠️ FreeCell
- **8 Tableau-Spalten**, **4 Free Cells** (Zwischenspeicher) und **4 Home Cells** (Ablagestapel `Ass` → `König`).
- **Supermove-Engine:** Automatisches Berechnen und Ziehen kompletter Kartensequenzen anhand der Formel $(1 + \text{freie FreeCells}) \times 2^{\text{leere Spalten}}$.
- **Echter Lösungs-Solver:** Findet vollständige Lösungswege mit kanonischer Symmetrie-Erkennung und beweist echte Sackgassen auch dann, wenn noch freie Zellen für Hin-und-Her-Züge existieren.
- **Sichere Auto-Ablage & Auto-Lösen:** Automatische Beförderung sicherer Karten auf die Home Cells und Ein-Klick-Abschluss, sobald alle Spalten absteigend geordnet sind.

### 2. ♥️ Klondike Solitär (Das originale Windows-Solitär)
- **7 Tableau-Spalten** mit verdeckten und offenen Karten sowie automatischem Aufdecken freiwerdender Karten.
- **Umschaltbarer Zieh-Modus:** Wahlweise **1 Karte ziehen** oder **3 Karten ziehen** (mit gefächerter Ablage).
- **Fairer mehrzügiger Planer:** Prüft echte Fortschrittspfade (verdeckte Karte aufdecken, Netto-Fortschritt auf dem Ablagestapel, sinnvolle Ziehungen aus dem Nachziehstapel) ohne verdeckte Karten auszuspähen und erkennt endlose Stock-/Ablage-Zyklen als Sackgasse.

### 3. ♣️ Spider Solitär (1, 2 oder 4 Farben)
- **2 Kartendecks (104 Karten)** auf **10 Tableau-Spalten** plus **5 × 10 Nachziehkarten**.
- **3 Schwierigkeitsstufen direkt umschaltbar:**
  - **1 Farbe (Leicht):** Nur Pik (`♠`)
  - **2 Farben (Mittel):** Pik (`♠`) & Herz (`♥`)
  - **4 Farben (Schwer):** Pik (`♠`), Herz (`♥`), Kreuz (`♣`) & Karo (`♦`)
- **Automatisches Reihen-Abräumen & fairer Beam-Search-Solver:** Vollständige 13er-Sequenzen einer Farbe (`König` bis `Ass`) werden automatisch abgelegt; der mehrzügige Solver ignoriert sinnlose Fremdfarben-Tauschzüge und zeigt echte Fortschritts- oder Nachzieh-Empfehlungen an.

---

## 💡 Hinweis-System & Lösbarkeitsprüfung im Detail

- **Begrenztes Kontingent:** Pro Spiel stehen maximal **5 Hinweise** zur Verfügung (`Hinweis 5/5 · +2`).
- **Steigende Kosten:** Jeder genutzte Hinweis erhöht den Gesamtzugzähler progressiv:
  - 1. Hinweis: **+2 Züge** · 2. Hinweis: **+4 Züge** · 3. Hinweis: **+6 Züge** · 4. Hinweis: **+8 Züge** · 5. Hinweis: **+10 Züge**
- **Fairness-Regeln:**
  - **Kein Undo-Exploit:** Verbrauchte Hinweise und Strafzüge werden durch *„Rückgängig“* nicht zurückerstattet.
  - **Kein Doppel-Abzug:** Erneutes Klicken im unveränderten Spielzustand zeigt denselben Hinweis kostenlos noch einmal an.
  - **Ehrliche Sackgassen:** Ist das Spiel bereits unlösbar, wird kein Hinweis abgezogen – stattdessen erscheint direkt die Sackgassen-Meldung.
- **Lösbarkeit prüfen (Taste `P`):** Bewahrt die Spannung im normalen Spiel und prüft ausschließlich auf Knopfdruck ohne Zug-Spoiler und ohne Hinweis-Kosten, ob noch ein Lösungs- bzw. Fortschrittspfad existiert.

---

## 🕹️ Steuerung & Tastenkürzel

| Aktion | Maus / Touch | Tastatur |
| :--- | :--- | :--- |
| **Karte / Sequenz bewegen** | **Drag & Drop** oder **Klick auf Quelle → Klick auf Ziel** | — |
| **Intelligenter Schnellzug** | **Doppelklick** oder **Rechtsklick** auf eine Karte | — |
| **Zug rückgängig machen (Undo)** | Button *„Rückgängig“* in der Kopfleiste | `Strg + Z` |
| **Mehrzügigen Hinweis anfordern** | Button *„Hinweis (X/5)“* in der Kopfleiste | `H` |
| **Lösbarkeit prüfen (kostenlos)** | Button *„Lösbarkeit“* in der Kopfleiste | `P` |
| **Aktuelles Spiel neu starten** | Button *„Neustart“* in der Kopfleiste | `R` |

---

## 💿 Windows 11 Desktop-Installation (`Setup.exe`) & Lokaler Start

### Schnellstart für Entwickler
```bash
# 1. Abhängigkeiten installieren
npm install

# 2. Im Browser (Vite Dev-Server) starten
npm run dev

# 3. Als native Windows 11 Desktop-App (Electron) starten
npm run electron:start
```

### Windows-Installationsprogramm (`Setup.exe`) erstellen
Über das integrierte `electron-builder`-Profil (NSIS) lässt sich ein eigenständiges Windows-Installationsprogramm erzeugen, das Desktop- und Startmenü-Verknüpfungen anlegt:
```bash
npm run installer
```
Die fertige Installationsdatei liegt anschließend unter `release/Windows 11 Kartenspiel-Suite Setup 1.0.0.exe` (oder wird bei jedem Push automatisch über **GitHub Actions** gebaut).

---

## 🏗️ Projektarchitektur

```text
├── electron/
│   ├── main.cjs                  # Native Windows-11-Fenstersteuerung & permanenter SaveData-Pfad
│   ├── preload.cjs               # Synchroner Disk-Bridge-Preload für spielstand-datenbank.json
│   └── freecell.ico              # Generiertes 256×256 App-Icon
├── public/
│   └── banner.svg                # Hochauflösendes SVG-Projektbanner
├── src/
│   ├── App.tsx                   # Zentrale App-Shell, Routing & globale Shortcuts
│   ├── components/
│   │   ├── HomeLauncher.tsx      # Windows-11-Startbildschirm mit Spielauswahl & Gesamtstatistik
│   │   └── SolvabilityBanner.tsx # Windows-11-Statusbanner für Lösbarkeitsprüfung & Sackgassen
│   ├── solvers/
│   │   ├── types.ts              # Hinweis-Ökonomie (5 Hinweise, +2..+10) & Solver-Typen
│   │   ├── freecellSolver.ts     # Echter Weighted-A*-Lösungs-Solver mit kanonischem Hashing
│   │   ├── klondikeSolver.ts     # Fairer mehrzügiger BFS-Solver mit Zyklus-Erkennung
│   │   ├── spiderSolver.ts       # Fairer mehrzügiger Beam-Search-Solver für 1/2/4 Farben
│   │   ├── solverWorker.ts       # Inline Web Worker für flüssige Hintergrund-Analyse
│   │   └── solverClient.ts       # Asynchroner Client mit Race-Condition-Schutz
│   ├── utils/
│   │   └── persistentStorage.ts  # Dual-Layer-Speicherung (localStorage + Festplatten-JSON)
│   ├── types/
│   │   └── platform.ts           # Katalog- & Plattform-Typen der Kartenspiel-Suite
│   └── games/
│       ├── freecell/             # FreeCell Modul (SVG-Kartendeck, MS-Deal-Generator, Engine, Board)
│       ├── klondike/             # Klondike Solitär Modul (1/3-Draw-Engine, Auto-Flip, Board)
│       └── spider/               # Spider Solitär Modul (1/2/4-Farben-Engine, 104-Karten-Board)
└── .github/workflows/            # CI/CD: Automatischer GitHub Pages Deploy & Windows-Installer-Build
```

---

## 📄 Lizenz

Dieses Projekt steht unter der **MIT-Lizenz** – Details findest du in der Datei [LICENSE](./LICENSE).

---

<div align="center">
  <sub>Entwickelt für Windows 11 · TypeScript · React · Tailwind CSS · Electron</sub>
</div>
