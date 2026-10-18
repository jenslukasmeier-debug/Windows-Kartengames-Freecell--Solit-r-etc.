const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// Lock a permanent, unchanging userData path so package.json or version updates NEVER reset localStorage!
const PERMANENT_APP_DATA_DIR = path.join(
  app.getPath('appData'),
  'Win11-Kartenspiel-Suite-SaveData'
);
const LEGACY_DIRS = [
  path.join(app.getPath('appData'), 'win11-classics-freecell'),
  path.join(app.getPath('appData'), 'win11-solitaire-suite'),
];

// Ensure permanent directory exists and migrate Chromium Local Storage if permanent dir is fresh
try {
  if (!fs.existsSync(PERMANENT_APP_DATA_DIR)) {
    fs.mkdirSync(PERMANENT_APP_DATA_DIR, { recursive: true });
  }

  const targetLocalStorage = path.join(PERMANENT_APP_DATA_DIR, 'Local Storage');
  if (!fs.existsSync(targetLocalStorage)) {
    for (const legacyDir of LEGACY_DIRS) {
      const legacyLS = path.join(legacyDir, 'Local Storage');
      if (fs.existsSync(legacyLS)) {
        fs.cpSync(legacyLS, targetLocalStorage, { recursive: true });
        break;
      }
    }
  }
} catch (err) {
  console.error('Migration check error:', err);
}

app.setPath('userData', PERMANENT_APP_DATA_DIR);

// Dedicated, human-readable JSON save file on disk that survives ANY cache/storage reset
const SAVE_FILE_PATH = path.join(PERMANENT_APP_DATA_DIR, 'spielstand-datenbank.json');

function readSaveDatabase() {
  try {
    if (fs.existsSync(SAVE_FILE_PATH)) {
      const raw = fs.readFileSync(SAVE_FILE_PATH, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to read save file:', err);
  }
  return {};
}

function writeSaveDatabase(data) {
  try {
    fs.mkdirSync(path.dirname(SAVE_FILE_PATH), { recursive: true });
    fs.writeFileSync(SAVE_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to write save file:', err);
  }
}

let cachedDatabase = readSaveDatabase();

ipcMain.on('storage:load-sync', (event) => {
  cachedDatabase = readSaveDatabase();
  event.returnValue = cachedDatabase;
});

ipcMain.on('storage:save-key', (_event, { key, value }) => {
  if (typeof key === 'string') {
    cachedDatabase[key] = value;
    writeSaveDatabase(cachedDatabase);
  }
});

function createWindow() {
  const isDevServer =
    Boolean(process.env.VITE_DEV_SERVER_URL) || process.argv.includes('--dev');
  const distIndex = path.join(__dirname, '../dist/index.html');

  const win = new BrowserWindow({
    width: 1360,
    height: 900,
    minWidth: 1024,
    minHeight: 720,
    title: 'Windows 11 Kartenspiel-Suite — Solitär & FreeCell',
    icon: path.join(__dirname, 'freecell.ico'),
    backgroundColor: '#eef2f6',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  if (isDevServer) {
    const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
    win.loadURL(devUrl).catch(() => {
      win.loadFile(distIndex);
    });
  } else {
    win.loadFile(distIndex);
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
