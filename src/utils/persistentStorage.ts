interface Win11PersistBridge {
  initialData?: Record<string, string>;
  saveKey?: (key: string, value: string) => void;
}

declare global {
  interface Window {
    win11Persist?: Win11PersistBridge;
  }
}

/**
 * Reads a persisted value from BOTH the native disk file (`spielstand-datenbank.json`)
 * and browser `localStorage`, ensuring updates or origin changes never lose progress.
 */
export function getPersistedItem(key: string): string | null {
  try {
    const diskValue = window.win11Persist?.initialData?.[key];
    if (typeof diskValue === 'string' && diskValue.length > 0) {
      // Keep localStorage in sync with disk
      try {
        localStorage.setItem(key, diskValue);
      } catch {
        // ignore
      }
      return diskValue;
    }
  } catch {
    // ignore
  }

  try {
    const localValue = localStorage.getItem(key);
    if (localValue !== null) {
      // Mirror existing localStorage value into the permanent disk file immediately!
      window.win11Persist?.saveKey?.(key, localValue);
      return localValue;
    }
  } catch {
    // ignore
  }

  return null;
}

/**
 * Writes a persisted value simultaneously to `localStorage` AND the permanent
 * disk file `%APPDATA%/Win11-Kartenspiel-Suite-SaveData/spielstand-datenbank.json`.
 */
export function setPersistedItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }

  try {
    if (window.win11Persist) {
      if (window.win11Persist.initialData) {
        window.win11Persist.initialData[key] = value;
      }
      window.win11Persist.saveKey?.(key, value);
    }
  } catch {
    // ignore
  }
}

