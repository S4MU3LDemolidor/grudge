// Grudge: Half a Scarf, the desktop app (macOS and Windows). It opens index.html, the same game as the web version,
// in a window of its own and gives it a bridge (desktop/preload.js) for the three things a browser can't do well:
// a save file, the window's real full screen, and quitting.
'use strict';
const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('node:path');
const { readSave, writeSave } = require('./savefile');

const W = 320, H = 180, SCALE = 4;                  // the game's own size, and the window's at first
const BG = '#e9a23b';                               // THE LOBBY's sky, until the page paints

if (!app.requestSingleInstanceLock()) app.quit();   // two copies would fight over one save file

const saveDir = () => app.getPath('userData');      // ~/Library/Application Support/Grudge, %APPDATA%\Grudge

// The last full screen choice, from the save (full screen unless the player turned it off)
function wantsFullscreen() {
  try { const s = JSON.parse(readSave(saveDir()) || 'null'); return !s || s.fullscreen !== false; } catch (_) { return true; }
}

function createWindow() {
  const full = wantsFullscreen();
  const win = new BrowserWindow({
    width: W * SCALE, height: H * SCALE, useContentSize: true, minWidth: W, minHeight: H,
    fullscreen: full,                                 // (asking after show() is ignored on macOS while the window opens)
    backgroundColor: BG, title: 'Grudge: Half a Scarf', show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      devTools: !app.isPackaged, spellcheck: false,
      backgroundThrottling: false,                    // the music is scheduled on a timer; keep it steady
    },
  });
  win.once('ready-to-show', () => { win.show(); win.focus(); });
  // macOS can skip the constructor's full screen (a window that opened on another Space, say): ask once it's up
  win.once('show', () => setTimeout(() => { if (full && !win.isDestroyed() && !win.isFullScreen()) win.setFullScreen(true); }, 250));
  win.on('enter-full-screen', () => win.webContents.send('window:fullscreen', true));
  win.on('leave-full-screen', () => win.webContents.send('window:fullscreen', false));
  // The game is the only page this window will ever show
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadFile(path.join(__dirname, '..', 'index.html'));
  return win;
}

const sender = e => BrowserWindow.fromWebContents(e.sender);
ipcMain.on('save:load', e => { e.returnValue = readSave(saveDir()); });
ipcMain.on('save:write', (e, json) => {
  try {
    if (typeof json !== 'string' || json.length > 4e6) throw new Error('save:write: bad save');
    writeSave(saveDir(), json); e.returnValue = true;
  } catch (err) { console.error(err); e.returnValue = false; }
});
ipcMain.on('window:isFullscreen', e => { const w = sender(e); e.returnValue = !!(w && w.isFullScreen()); });
ipcMain.on('window:setFullscreen', (e, on) => { const w = sender(e); if (w) w.setFullScreen(!!on); });
ipcMain.on('app:quit', () => app.quit());

// The menu: on a Mac, the usual app menu (Cmd+Q, Cmd+H, full screen, minimise); on Windows, none.
// Reload and the developer tools only when running from source (npm start).
function setMenu() {
  if (process.platform !== 'darwin') return Menu.setApplicationMenu(app.isPackaged ? null : Menu.buildFromTemplate([
    { label: 'Developer', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }] },
  ]));
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, ...(app.isPackaged ? [] : [{ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' }])] },
    { role: 'windowMenu' },
  ]));
}

app.on('second-instance', () => {                    // opened again: bring the one that's running to the front
  const [w] = BrowserWindow.getAllWindows();
  if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
});
app.whenReady().then(() => { setMenu(); createWindow(); });
app.on('window-all-closed', () => app.quit());        // closing the game's window quits it, on a Mac too
