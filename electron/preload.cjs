const { contextBridge, ipcRenderer } = require('electron');

// Synchronously load the persisted JSON database from disk BEFORE React initializes!
const initialDiskData = ipcRenderer.sendSync('storage:load-sync') || {};

contextBridge.exposeInMainWorld('win11Persist', {
  initialData: initialDiskData,
  saveKey: (key, value) => {
    ipcRenderer.send('storage:save-key', { key, value });
  },
});

