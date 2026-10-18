const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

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

