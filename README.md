<div align="center">

<img src="./public/banner.svg" alt="Windows 11 Kartenspiel-Suite Banner" width="100%" />

<br />

# ♠️ Windows 11 Kartenspiel-Suite ♥️
### **FreeCell · Klondike Solitär · Spider Solitär (1, 2 & 4 Farben)**

*Eine hochmoderne Desktop- und Web-Anwendung im nativen **Windows 11 Fluent Design (Mica/Acrylic)** mit maßgeschneiderten Vektor-Spielkarten, originalem Microsoft-Seed-Generator und intelligenter Zug-Analyse.*

[![Live Spielen (GitHub Pages)](https://img.shields.io/badge/%F0%9F%8E%AE_Direkt_im_Browser_spielen-GitHub_Pages-0284c7?style=for-the-badge)](https://jenslukasmeier-debug.github.io/Windows-Kartengames-Freecell--Solit-r-etc./)
[![Windows 11 Desktop](https://img.shields.io/badge/Windows_11-Native_Desktop_App-0067C0?style=for-the-badge&logo=windows11&logoColor=white)](#-windows-11-desktop-installation-setupexe)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 18](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)

</div>

---

## ✨ Projekt-Highlights

| Feature | Beschreibung |
| :--- | :--- |
| 🎴 **100 % Vektor-Hofkarten** | Doppelseitig gespiegelte, klassische Spielkarten-Illustrationen für **König (K)**, **Dame (Q)**, **Bube (J)** und **Ass (A)** sowie originale französische Pip-Raster (`2`–`10`) – gestochen scharf auf jedem 4K/HiDPI-Display ohne externe Bildabhängigkeiten. |
| 🔢 **Original Microsoft-Deals** | Implementiert den historischen Linearen Kongruenzgenerator (`state = (state * 214013 + 2531011) & 0x7FFFFFFF`). Spiel `#1` bis `#32000+` entsprechen exakt den weltbekannten Microsoft-FreeCell-Deals. |
| 💾 **Nahtloses Auto-Save & Kein-Duplikat-Garantie** | Speichert automatisch den exakten Spielzustand nach jedem Zug sowie alle bereits gelösten Spielnummern (`solvedGameNumbers`). Bei *„Neues Spiel“* werden bereits gelöste Deals automatisch übersprungen. |
| 💡 **Intelligentes Hinweis-System & Sackgassen-Erkennung** | Heuristische Zugbewertung (Taste `H`), die Quell- und Zielkarten visuell hervorhebt und den Zug auf Deutsch erklärt, sowie automatische Erkennung blockierter Spielstände. |
| 🌗 **Windows 11 Light & Dark Mode** | Startet standardmäßig im freundlichen **Hellen Modus (Light Mode)** und lässt sich jederzeit per Klick in den **Dark Mode** umschalten. |

---

## 🎮 Enthaltene Spiele der Suite

### 1. ♠️ FreeCell
- **8 Tableau-Spalten**, **4 Free Cells** (Zwischenspeicher) und **4 Home Cells** (Ablagestapel `Ass` → `König`).
- **Supermove-Engine:** Automatisches Berechnen und Ziehen kompletter Kartensequenzen anhand der Formel $(1 + \text{freie FreeCells}) \times 2^{\text{leere Spalten}}$.
- **Sichere Auto-Ablage & Auto-Lösen:** Automatische Beförderung sicherer Karten auf die Home Cells und Ein-Klick-Abschluss, sobald alle Spalten absteigend geordnet sind.

### 2. ♥️ Klondike Solitär (Das originale Windows-Solitär)
- **7 Tableau-Spalten** mit verdeckten und offenen Karten sowie automatischem Aufdecken freiwerdender Karten.
- **Umschaltbarer Zieh-Modus:** Wahlweise **1 Karte ziehen** (Einsteigerfreundlich) oder **3 Karten ziehen** (Klassischer Profi-Modus mit gefächerter Ablage).
- Freie Spalten akzeptieren regelkonform ausschließlich Könige (`K`) oder König-Sequenzen.

### 3. ♣️ Spider Solitär (1, 2 oder 4 Farben)
- **2 Kartendecks (104 Karten)** auf **10 Tableau-Spalten** plus **5 × 10 Nachziehkarten**.
- **3 Schwierigkeitsstufen direkt umschaltbar:**
  - **1 Farbe (Leicht):** Nur Pik (`♠`)
  - **2 Farben (Mittel):** Pik (`♠`) & Herz (`♥`)
  - **4 Farben (Schwer):** Pik (`♠`), Herz (`♥`), Kreuz (`♣`) & Karo (`♦`)
- **Automatisches Reihen-Abräumen:** Vollständige 13er-Sequenzen einer Farbe (`König` bis `Ass`) werden automatisch in die 8 Zielfelder abgelegt.

---

## 🕹️ Steuerung & Tastenkürzel

| Aktion | Maus / Touch | Tastatur |
| :--- | :--- | :--- |
| **Karte / Sequenz bewegen** | **Drag & Drop** oder **Klick auf Quelle → Klick auf Ziel** | — |
| **Intelligenter Schnellzug** | **Doppelklick** oder **Rechtsklick** auf eine Karte | — |
| **Zug rückgängig machen (Undo)** | Button *„Rückgängig“* in der Kopfleiste | `Strg + Z` |
| **Nächsten Tipp anzeigen** | Button *„Hinweis“* in der Kopfleiste | `H` |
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
│   ├── main.cjs                  # Native Windows-11-Fenstersteuerung (Electron Main Process)
│   └── freecell.ico              # Generiertes Multi-Resolution App-Icon
├── public/
│   └── banner.svg                # Hochauflösendes SVG-Projektbanner
├── src/
│   ├── App.tsx                   # Zentrale App-Shell, Routing & globale Shortcuts
│   ├── components/
│   │   └── HomeLauncher.tsx      # Windows-11-Startbildschirm mit Spielauswahl & Gesamtstatistik
│   ├── types/
│   │   └── platform.ts           # Katalog- & Plattform-Typen der Kartenspiel-Suite
│   └── games/
│       ├── freecell/             # FreeCell Modul (SVG-Kartendeck, MS-Deal-Generator, Engine, Board)
│       ├── klondike/             # Klondike Solitär Modul (1/3-Draw-Engine, Auto-Flip, Board)
│       └── spider/               # Spider Solitär Modul (1/2/4-Farben-Engine, 104-Karten-Board)
└── .github/workflows/            # CI/CD: Automatischer GitHub Pages Deploy & Windows-Installer-Build
```

---

<div align="center">
  <sub>Entwickelt mit ❤️ für Windows 11 · TypeScript · React · Tailwind CSS</sub>
</div>

