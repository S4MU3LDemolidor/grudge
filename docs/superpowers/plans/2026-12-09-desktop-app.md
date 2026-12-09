# Grudge desktop app Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Grudge as a Mac and Windows app (Electron) from the same `index.html`, with a file save, native full screen, a pause menu, music/SFX volume, QUIT and the menu mouse fix.

**Architecture:** `index.html` stays the whole game and detects an optional `window.grudgeDesktop` bridge (exposed by `desktop/preload.js`) for saving, full screen and quitting. Without the bridge it behaves like the web version and uses `localStorage`. `desktop/main.js` owns the window and the save file (through `desktop/savefile.js`, plain Node). electron-builder packages it; GitHub Actions builds on real Mac and Windows runners.

**Tech Stack:** Electron, electron-builder, Node's built-in test runner (`node --test`), the existing headless harness (`tools/harness.mjs`), GitHub Actions.

Spec: `docs/superpowers/specs/2026-12-09-desktop-app-design.md`

---

## File map

| File | Status | Responsibility |
|---|---|---|
| `package.json`, `package-lock.json` | new | dependencies, scripts, electron-builder config |
| `.gitignore` | modify | add `node_modules/`, `dist/` |
| `desktop/savefile.js` | new | read / atomic write of `save.json` with a `save.bak` fallback (no Electron) |
| `desktop/main.js` | new | window, menu, IPC for save / full screen / quit, single instance |
| `desktop/preload.js` | new | `window.grudgeDesktop` bridge |
| `desktop/icon.png` | new (generated) | 1024 px app icon |
| `tools/icon.mjs` | new | draws `desktop/icon.png` from the hero sprite |
| `tools/harness.mjs` | modify | `loadGame({ globals })` to inject a fake bridge in tests |
| `tools/tests/savefile.test.mjs` | new | save file tests |
| `tools/tests/game.test.mjs` | new | in-game tests: bridge, migration, volume, pause, quit, hover |
| `index.html` | modify | bridge use, audio buses + sliders, pause, QUIT, hover fix, shared options |
| `tools/i18n/{pt,es,fr,de}.json` | modify | new lines |
| `.github/workflows/desktop.yml` | new | builds and releases |
| `README.md` | modify | desktop section |

---

### Task 1: Project setup

**Files:** create `package.json`; modify `.gitignore`.

- [ ] Write `package.json`: name `grudge`, productName `Grudge`, version `0.1.0`, `main: desktop/main.js`, private, author `S4MU3LDemolidor`, scripts `start: electron .`, `test: node --test "tools/tests/*.test.mjs"`, `dist:mac`, `dist:win`. Add the electron-builder `build` block:
  - files: `index.html`, icons, manifest, `desktop/*.js`, `desktop/icon.png`;
  - output `dist`;
  - mac: dmg + zip, universal, category games, ad-hoc signed;
  - win: nsis + zip, x64; nsis one-click, per-user, with shortcuts;
  - `artifactName: Grudge-${version}-${os}-${arch}.${ext}`.
- [ ] `npm install --save-dev electron electron-builder`.
- [ ] Add `node_modules/` and `dist/` to `.gitignore`.
- [ ] Check the installed electron-builder supports `mac.identity: "-"` (ad-hoc). If not, add an `afterPack` hook that runs `codesign --force --deep --sign -` on the `.app`.

### Task 2: Save file module (TDD)

**Files:** create `desktop/savefile.js`, `tools/tests/savefile.test.mjs`.

- [ ] Tests (temp dir per test):
  - `readSave` returns `null` when nothing exists;
  - `writeSave` then `readSave` round-trips;
  - a second write keeps the first one in `save.bak`;
  - a corrupt `save.json` falls back to `save.bak`;
  - `writeSave` throws on a non-JSON string and leaves the old save intact;
  - the directory is created if missing.
- [ ] Run `npm test`. Expected: FAIL (module missing).
- [ ] Implement:

```js
const fs = require('node:fs'), path = require('node:path');
const valid = s => { try { JSON.parse(s); return true; } catch (_) { return false; } };
function readSave(dir) {
  for (const name of ['save.json', 'save.bak']) {
    try { const s = fs.readFileSync(path.join(dir, name), 'utf8'); if (valid(s)) return s; } catch (_) {}
  }
  return null;
}
function writeSave(dir, json) {
  if (typeof json !== 'string' || !valid(json)) throw new Error('writeSave: not a JSON string');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'save.json'), tmp = file + '.tmp';
  try { const cur = fs.readFileSync(file, 'utf8'); if (valid(cur)) fs.writeFileSync(path.join(dir, 'save.bak'), cur); } catch (_) {}
  fs.writeFileSync(tmp, json);
  try { fs.renameSync(tmp, file); } catch (_) { fs.writeFileSync(file, json); try { fs.unlinkSync(tmp); } catch (_) {} }
}
module.exports = { readSave, writeSave };
```

- [ ] Run `npm test`. Expected: PASS.

### Task 3: Harness can inject a bridge

**Files:** modify `tools/harness.mjs` (`loadGame` signature and sandbox).

- [ ] `export function loadGame({ fx = false, canvas = false, globals = {}, storage = {} } = {})`:
  - copy `globals` onto the sandbox before running the game;
  - pre-fill the fake `localStorage` from `storage`.
- [ ] Run `node tools/solve.mjs 1-5`. Expected: all ok (nothing else changed).

### Task 4: Game uses the bridge for saves, and audio gets volume buses (TDD)

**Files:** create `tools/tests/game.test.mjs`; modify `index.html` (CONFIG, save functions, AUDIO, `start`).

- [ ] Tests:
  - With a fake bridge whose `loadSave` returns `{"cleared":[true],"deaths":7}`, the game starts with `deaths` 7; `writeSave()` calls the bridge with JSON and doesn't touch `localStorage`.
  - Without a bridge, an old `localStorage` save `{sound:1}` loads as `music 0, sfx 8` with no `sound` key; `{sound:0}` → 0 / 0; no `sound` → 8 / 8 and `mute false`.
  - `stepVolume('music', 1)` from 8 → 9; at 10 stays 10; `stepVolume('sfx', 0)` from 10 → 0 (wrap).
  - `toggleMute()` flips `save.mute`.
- [ ] Run. Expected: FAIL.
- [ ] Implement in `index.html`:
  - `const DESKTOP = window.grudgeDesktop || null;` after `SAVE_KEY`.
  - `loadSave` reads `DESKTOP ? DESKTOP.loadSave() : localStorage.getItem(SAVE_KEY)`.
  - `writeSave` writes `JSON.stringify(save)` to the bridge or `localStorage`.
  - The default save has `music: 8, sfx: 8, mute: false` instead of `sound: 2`. Migrate `sound` (and the older `muted`) in `loadSave`.
  - `resetProgress`, `startSpeedrun` and `endRun` carry `music`, `sfx`, `mute` and `fullscreen` instead of `sound`.
  - Audio:
    - `initAudio` creates `bus = { music, sfx }` GainNodes into the destination and calls `applyVolume()`;
    - `volGain = v => (v / 8) ** 2` (8 = today's loudness);
    - `tone()` and `noise()` take a trailing `out = 'sfx'` and connect to `bus[out]`, returning early when that bus is at 0 or muted;
    - `updateMusic` passes `'music'` and returns early if `save.mute || !save.music`;
    - `playMotif` drops its `save.sound` check.
  - `stepVolume(key, dir)`:
    - dir ±1 clamps 0..10, dir 0 wraps +1;
    - raising a volume clears `mute`;
    - then `applyVolume(); writeSave();`, plus `sfx.move()` when the key is `sfx`.
  - `toggleMute()`: flips `mute`, `applyVolume()`, `writeSave()`, toast `SOUND MUTED` / `SOUND ON`.
  - The M key calls `toggleMute`. Remove `cycleSound`, the `muted` variable, and `muted = ...` in `start`.
- [ ] Run. Expected: PASS. Also `node tools/solve.mjs 1-10`: ok.

### Task 5: Shared menu navigation, sliders, QUIT, hover fix (TDD)

**Files:** modify `tools/tests/game.test.mjs` and `index.html` (INPUT pointer handlers, MENUS).

- [ ] Tests:
  - With a bridge, the home list's last item id is `quit`; without one there's no `quit`.
  - Picking QUIT calls `bridge.writeSave`, then `bridge.quit`.
  - Hover fix: in `phases` after a `render()`, set `input.hover` to the centre of `ph:0` with `hoverMoved = false`, press `right`, then `update` → `phaseSel` is 1. With `hoverMoved = true` and no key, `update` → `phaseSel` is 0.
  - In home options, with MUSIC selected, a `right` press raises `save.music` and doesn't move `homeSel`.
- [ ] Run. Expected: FAIL.
- [ ] Implement:
  - `let hoverMoved = false`. `pointermove` (mouse) sets it. `update()` clears it at the end.
  - `updatePhases`, `updateLevels` and `updateSkins` use `const hov = hoverMoved && hitAt(input.hover)`.
  - `menuNav(items, sel, prefix)` → `{ sel, pick, dir }`:
    - hover only when moved;
    - left/right step a selected slider, otherwise act as up/down;
    - OK picks;
    - a tap picks, and on a slider gives dir −1 / 1 by which half of the screen it hit.
  - `optionItems(inPause)`:
    - MUSIC and SOUND EFFECTS (`slider: 'music' | 'sfx'`, icon `sound`), SHAKE, FULL SCREEN, LANGUAGE;
    - RESET PROGRESS unless in pause;
    - BACK.
  - `optionAct(it, dir)`: sliders, shake, full screen and language; returns `true` if handled.
  - `homeItems()`: options come from `optionItems(false)`; the main list adds `{ id: 'quit', label: tr('QUIT'), icon: 'back' }` last when `DESKTOP`.
  - `quitGame()`: `writeSave(); DESKTOP.quit();`.
  - `updateHome` uses `menuNav` and `optionAct`.
  - `drawMenuList(items, sel, y0, prefix)`, used by `drawHome` (and by pause in Task 6):
    - button widths include room for pips on slider rows;
    - size by count: `h = n > 6 ? 11 : n > 4 ? 13 : 14` and `step = n > 6 ? 12 : n > 5 ? 14 : n > 4 ? 16 : 18`;
    - slider rows: label left at x+16, 10 pips of 3×5 at the right;
    - the hero marker beside the selected row; hits `prefix + i`.
  - The help line becomes `ARROWS MOVE  SPACE JUMP  R RESTART  ESC PAUSE  M MUTE  F FULL SCREEN`.
- [ ] Run. Expected: PASS.

### Task 6: Pause menu (TDD)

**Files:** modify `tools/tests/game.test.mjs` and `index.html` (GAME STATES, HUD, render, blur).

- [ ] Tests:
  - In a level, a `back` press → state `pause`; `levelTime` doesn't change over 30 updates; `back` again → `play`.
  - RESTART from pause → state `dead`, deaths +1.
  - LEAVE LEVEL → fades to `levels`.
  - In a speedrun (`save.run` set): LEAVE RUN once → still `pause` and the label reads `SURE? PRESS AGAIN`; again → goes home and the run ends.
  - OPTIONS in pause has no `reset` item.
- [ ] Run. Expected: FAIL.
- [ ] Implement:
  - `pausedFrom`, `pauseSel`, `pauseOpts`.
  - `pauseGame()`: only from `play` / `dead`; sets state `pause`, `armed = null`, `sfx.back()`.
  - `resumeGame()`: `state = pausedFrom`.
  - `pauseItems()`: RESUME (play icon), RESTART (reset icon), OPTIONS, then LEAVE LEVEL, or in a speedrun LEAVE RUN with arm/confirm. In OPTIONS it's `optionItems(true)`.
  - `updatePause()`:
    - back / HUD tap: out of options, or resume;
    - `menuNav` with prefix `pause:`;
    - RESTART: `state = pausedFrom; state === 'play' ? kill('restart') : startAttempt()`;
    - LEAVE: the same as today's back (`goLevels`), or `goHome` for a speedrun after confirmation.
  - In `update()`, the in-level back action calls `pauseGame()`; add `case 'pause'`. Remove `leaveAsk` everywhere, including its HUD line.
  - `render()`: when `pause`, `drawGame()` then `drawPause()`: a darkened level, the title PAUSED / OPTIONS, and `drawMenuList` from y 48.
  - `blur` and `visibilitychange` (hidden) call `pauseGame()` when state is `play`. `beforeunload` calls `writeSave()`.
- [ ] Run tests, then `node tools/solve.mjs`. Expected: PASS and 105/105 ok.

### Task 7: Full screen through the bridge

**Files:** modify `index.html` (INPUT full screen, `start`).

- [ ] `canFullscreen` is true with `DESKTOP`. `isFullscreen()` uses `DESKTOP.isFullscreen()`. `toggleFullscreen()` with `DESKTOP` calls `DESKTOP.setFullscreen(!DESKTOP.isFullscreen())`.
- [ ] In `start()`: `if (DESKTOP) DESKTOP.onFullscreen(on => { save.fullscreen = on; writeSave(); })`.
- [ ] Tests: with a fake bridge, `toggleFullscreen()` calls `setFullscreen(true)`, and firing `onFullscreen(false)` sets `save.fullscreen === false`.

### Task 8: Translations

**Files:** modify `tools/i18n/{pt,es,fr,de}.json`, `tools/i18n/*.txt`, `index.html` (I18N block, via the tool).

- [ ] `node tools/i18n.mjs extract`, then `check`; it lists the new lines as missing.
- [ ] Add PAUSED, RESUME, RESTART, OPTIONS (exists), LEAVE LEVEL, LEAVE RUN, MUSIC, SOUND EFFECTS, QUIT, SOUND MUTED, SOUND ON and the new help line to each `.json`.
- [ ] `node tools/i18n.mjs build`. `check` must print `all languages complete and fitting`.

### Task 9: Electron main, preload and icon

**Files:** create `desktop/main.js`, `desktop/preload.js`, `tools/icon.mjs`, `desktop/icon.png`.

- [ ] `tools/icon.mjs`: 1024×1024 RGBA:
  - THE LOBBY sky `#e9a23b`, a ground band in `#3a2213` with a lit edge, the deco-coloured sun;
  - the hero `idle0` rows from `HERO` at 80 px per pixel with the scarf band, plus a 4-pixel scarf tail streaming left;
  - written with `encodePNG`.
  - Run `node tools/icon.mjs`, then look at the PNG.
- [ ] `desktop/preload.js`: `contextBridge.exposeInMainWorld('grudgeDesktop', …)`:
  - `platform`;
  - `loadSave` / `writeSave` (sendSync);
  - `isFullscreen` (cached, updated by the `window:fullscreen` event);
  - `setFullscreen`, `onFullscreen`, `quit`.
- [ ] `desktop/main.js`:
  - single-instance lock;
  - `BrowserWindow` at 1280×720 content, min 320×180, background `#e9a23b`, `show: false`, `contextIsolation`, `sandbox`, `devTools: !app.isPackaged`;
  - on ready-to-show: show, then `setFullScreen(pref)`, where the pref comes from `save.fullscreen !== false` in the save file;
  - IPC handlers; full-screen events forwarded;
  - navigation and new windows blocked;
  - Mac menu: appMenu + Edit-less View (toggle full screen, plus reload and devtools only when unpackaged) + windowMenu; Windows: `Menu.setApplicationMenu(null)`;
  - quit when all windows are closed.
- [ ] `npm start`, play: full screen, F, pause, sliders, QUIT; `save.json` exists in `~/Library/Application Support/Grudge`; relaunch keeps progress and the full-screen choice.

### Task 10: Packaging and CI

**Files:** create `.github/workflows/desktop.yml`; modify `README.md`.

- [ ] `npm run dist:mac`. Expected: `dist/Grudge-0.1.0-mac-universal.dmg` and `.zip`. `codesign -dv` on the `.app` shows an ad-hoc signature. Open the app, check it plays.
- [ ] Workflow:
  - on tags `v*` and `workflow_dispatch`, `permissions: contents: write`;
  - matrix: `macos-latest` (`--mac`) and `windows-latest` (`--win`);
  - steps: checkout, setup-node 22 with npm cache, `npm ci`, `npm test`, electron-builder `--publish never`;
  - signing env from secrets when present, otherwise `CSC_IDENTITY_AUTO_DISCOVERY=false`;
  - upload-artifact of `dist/*.{dmg,zip,exe}`;
  - on tags, `gh release create` (tolerant of the other job creating it first), then `gh release upload --clobber`.
- [ ] README: a "Desktop app" section covering `npm start`, `npm run dist:mac` / `dist:win`, tagging `v0.1.0` to build both, and how to open the unsigned app on Mac and Windows.
- [ ] Final: `npm test`, `node tools/solve.mjs` (105 ok), `node tools/i18n.mjs check`. Then the web version in a browser: pause, sliders, hover fix, no QUIT.
