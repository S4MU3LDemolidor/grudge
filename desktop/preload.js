// The game's bridge to the desktop app: window.grudgeDesktop. index.html looks for it; in a browser it isn't there.
// Runs sandboxed: it only passes messages to desktop/main.js, which does the actual work.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

let fullscreen = ipcRenderer.sendSync('window:isFullscreen');
const listeners = [];
ipcRenderer.on('window:fullscreen', (_e, on) => {
  fullscreen = !!on;
  for (const fn of listeners) try { fn(fullscreen); } catch (_) {}
});

contextBridge.exposeInMainWorld('grudgeDesktop', {
  platform: process.platform,
  // The save, as the JSON text the game wrote (or null for a new game). Read once, at startup.
  loadSave: () => ipcRenderer.sendSync('save:load'),
  // Synchronous on purpose: a save is a few KB, and this way none is lost when the app closes right after.
  writeSave: json => ipcRenderer.sendSync('save:write', String(json)),
  isFullscreen: () => fullscreen,
  setFullscreen: on => ipcRenderer.send('window:setFullscreen', !!on),
  // fn(on) whenever the window goes in or out of full screen, however it happened (F, the menu, the system)
  onFullscreen: fn => { if (typeof fn === 'function') listeners.push(fn); },
  quit: () => ipcRenderer.send('app:quit'),
});
