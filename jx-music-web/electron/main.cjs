const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { pathToFileURL } = require('node:url');

const logFile = path.join(os.tmpdir(), 'jx-music-electron.log');
const log = (msg) => {
  try {
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`);
  } catch {}
};

log('Starting JX Music Electron...');

let mainWindow = null;
let serverHandle = null;

// Single instance lock
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

async function createWindow() {
  const serverModuleUrl = pathToFileURL(path.join(__dirname, '..', 'server', 'index.js')).href;
  const { startServer } = await import(serverModuleUrl);

  const userDataDir = path.join(app.getPath('userData'), 'jx-music-data');
  const started = await startServer({ port: 4315, dataDir: userDataDir });
  serverHandle = started.server;

  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 420,
    minHeight: 620,
    title: 'JX Music — Neon Edition',
    backgroundColor: '#000000',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${started.port}`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow).catch((err) => {
  log('Failed to launch JX Music desktop: ' + (err?.stack || err));
  console.error('Failed to launch JX Music desktop:', err);
  app.quit();
});

app.on('window-all-closed', () => {
  if (serverHandle) {
    try {
      serverHandle.close();
    } catch {
      // ignore
    }
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
