# Grudge desktop app (Mac + Windows): design

Date: 2026-12-09. Status: approved in conversation ("do all parts").

## Goal

Ship Grudge: Half a Scarf as a desktop app for macOS and Windows, built from the same `index.html` the web version uses, with the desktop basics a player expects: its own icon, starts full screen, a real save file, a pause menu, music and sound-effect volumes, and QUIT. No Steam code in this round.

Out of scope for now: Steam (achievements, cloud), controller button prompts, key rebinding, code signing (left ready to switch on), Linux.

## Decisions

| Question | Decision |
|---|---|
| Scope | Shell plus desktop basics (pause, volume, QUIT, mouse fix) |
| Wrapper | Electron, packaged by electron-builder |
| Builds | GitHub Actions on real Mac and Windows runners, attached to a GitHub Release on version tags; the Mac build can also be made locally |
| Signing | Unsigned for now; the workflow signs automatically once certificates are added as secrets |

## Part 1: the app shell

### Files
- `index.html` stays the single source of the game. The web version keeps working unchanged when opened in a browser.
- `package.json` (repo root): `electron` and `electron-builder` as dev dependencies, scripts `start` (run the app), `dist:mac`, `dist:win`, and the electron-builder config. App id `io.github.s4mu3ldemolidor.grudge`, product name `Grudge`, version `0.1.0`.
- `desktop/main.js`: the Electron main process. It creates the window, owns the save file, full screen and quit.
- `desktop/preload.js`: exposes `window.grudgeDesktop` through `contextBridge`. The game checks for it; in a browser it is undefined and the game behaves as before.
- `desktop/icon.png`: 1024×1024, drawn by `tools/icon.mjs` from the game's current hero sprite (scowl and red scarf; the web `icon-512.png` still shows the older hero) on THE LOBBY's colours. electron-builder makes the `.ico` from it; `desktop/icon-mac.png` is the same picture on macOS's rounded tile, for the `.icns`.
- `tools/dist.mjs`: what `dist:mac` and `dist:win` run. It builds in a temporary folder outside the project and copies the `.dmg`, `.exe` and `.zip` files into `dist/`, because a project kept in iCloud Drive gets Finder tags on every bundle, and codesign refuses those. Unsigned Mac builds are ad-hoc signed (`mac.identity: -`, hardened runtime off).
- `desktop/savefile.js`: reading and atomically writing `save.json`, with no Electron dependency, so it can be tested with plain Node.
- `.gitignore`: add `node_modules/` and `dist/`.

### The bridge (`window.grudgeDesktop`)
| Member | What it does |
|---|---|
| `platform` | `'darwin'` or `'win32'` |
| `loadSave()` | Synchronous; returns the save JSON string or `null`. Called once at startup. |
| `writeSave(json)` | Synchronous (a few KB, about a millisecond), so no save is lost when the app closes right after. |
| `setFullscreen(on)` | Sets native window full screen. |
| `onFullscreen(fn)` | Calls `fn(on)` whenever the window enters or leaves full screen, including through the OS (green button, Cmd+Ctrl+F). |
| `isFullscreen()` | Current window state, kept up to date by events (cheap to call every frame). |
| `quit()` | Closes the app (the game writes its save first). |

### Window
- Starts full screen. F, or FULL SCREEN in OPTIONS, toggles native full screen through the bridge, and the choice is kept in the save (`save.fullscreen`). The app applies it at the next launch, defaulting to full screen.
- Windowed size starts at 1280×720 (4× the game) and can't go below 320×180. Background colour `#e9a23b` before the page paints, so there's no white flash.
- Title "Grudge: Half a Scarf". The app and exe are named `Grudge`, because Windows file names can't contain ":".
- Windows: no menu bar. Mac: the standard app menu (Cmd+Q, Cmd+H, Cmd+M), and Cmd+Ctrl+F follows the same full-screen path.

### Saving
- The file is `save.json` in Electron's `userData` folder: `~/Library/Application Support/Grudge/` on Mac, `%APPDATA%\Grudge\` on Windows.
- Each write goes to `save.json.tmp`, the current file is copied to `save.bak`, and the temp file is renamed over `save.json`.
- Writes are synchronous in the main process, so they happen in order. The game also writes its save when the page is closing, so play time isn't lost.
- Load order: `save.json` → `save.bak` → nothing (fresh game). A file that isn't valid JSON counts as missing.
- In the game, `loadSave()` and `writeSave()` use the bridge when it exists and `localStorage` otherwise, with the same key and format.

### Safety
- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- Dev tools are only available when running unpackaged (`npm start`).
- Navigation away from the game and new windows are blocked. The page only loads local files.

## Part 2: changes inside the game (web and app)

### Pause menu
- New state `pause`. In `play` or `dead`, the back action (Esc, Backspace, gamepad B/Select, the touch "<" button, or a tap on the HUD "<") opens it instead of leaving the level.
- The level stays drawn but frozen: no physics, traps, level time or play time. Music keeps playing.
- Items:
  - **RESUME**: also on Esc / B again.
  - **RESTART**: counts as a death, the same as R.
  - **OPTIONS**: the shared options list (below).
  - **LEAVE LEVEL**: goes to the level select, as Esc does today.
- In a speedrun, LEAVE LEVEL becomes **LEAVE RUN**, with the arm-then-confirm pattern ("SURE? PRESS AGAIN") that RESET PROGRESS uses. This replaces "press Esc twice", and `leaveAsk` goes away.
- The speedrun clock keeps running while paused (it already runs in every state but the ending).
- The game pauses itself when the window loses focus (`blur`, or the page being hidden) during `play`.
- Mouse and touch: the items are clickable through the existing `hit()` system.

### Options list (shared)
- One list builder serves both the home screen's OPTIONS and the pause menu's OPTIONS. The pause version leaves out RESET PROGRESS. The app adds nothing here; the full-screen item works in both.
- **MUSIC** and **SOUND EFFECTS** sliders: 0–10, drawn as 10 pips. Left/right change the value when the slider is selected; OK adds 1 and wraps to 0; a click on the left or right half of the button steps down or up.
  - In the home options sub-menu, left/right stop moving the selection on slider rows only; up/down always move it.
- Audio routing: two `GainNode` buses, music and effects, into the destination. `tone()` and `noise()` take a bus. A slider's default value plays at exactly today's loudness.
- Save fields `music` (default 8) and `sfx` (default 8) replace `sound`. Migration: `sound: 0` → both 0; `sound: 1` → music 0, sfx 8; `sound: 2` or missing → defaults. `save.mute` (boolean) is new.
- M toggles mute, which silences both buses without touching the slider values, and shows a toast: `SOUND MUTED` or `SOUND ON`.

### QUIT
- App only: the last item on the home screen (main list, not options). It writes the save, then calls `grudgeDesktop.quit()`. It uses the existing `back` icon.

### Menu mouse fix
- `pointermove` sets a `hoverMoved` flag. The menu updates apply `input.hover` to the selection only on frames where the pointer moved, then clear the flag. Clicks behave as before.

### Text
- The home help line becomes: `ARROWS MOVE  SPACE JUMP  R RESTART  ESC PAUSE  M MUTE  F FULL SCREEN`.
- New lines are added to English, then translated into pt, es, fr and de: PAUSED, RESUME, RESTART, LEAVE LEVEL, LEAVE RUN, MUSIC, SOUND EFFECTS, QUIT, SOUND MUTED, SOUND ON, and the new help line.
- Workflow: `node tools/i18n.mjs extract`, add the lines to `tools/i18n/<lang>.json`, `node tools/i18n.mjs build`, then `check` must say every language is complete and fitting.

## Part 3: building and testing

### Packaging (electron-builder)
- Mac: `dmg` and `zip`, **universal** (Apple Silicon and Intel in one app). Unsigned: ad-hoc signature only, which Apple Silicon needs to launch at all.
- Windows: `nsis` installer (per-user, no admin prompt, desktop and Start-menu shortcuts) and a portable `zip`, x64.
- Output goes to `dist/`.
- Files packaged: `index.html`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`, `desktop/**`. Nothing from `tools/` or `docs/`.

### GitHub Actions (`.github/workflows/desktop.yml`)
- Triggers: pushing a tag `v*`, or running it by hand.
- Matrix: `macos-latest` and `windows-latest`. Steps: checkout, Node 22, `npm ci`, then `electron-builder --mac` or `--win` with `--publish never`.
- Uploads the installers and zips as workflow artifacts.
- On a tag, creates the GitHub Release for that tag, if missing, and attaches the files with `gh release upload`.
- Signing hooks: when the secrets `CSC_LINK` and `CSC_KEY_PASSWORD` (plus `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID` for Mac notarisation) exist, electron-builder uses them; otherwise `CSC_IDENTITY_AUTO_DISCOVERY=false` keeps the builds unsigned.

### Testing
- **Headless:** `tools/harness.mjs` must still load the game (no bridge there, so it takes the web path), and `node tools/solve.mjs` must still beat all 105 levels.
- **App on this Mac:** run with `npm start` and check that:
  - it starts full screen, and F toggles windowed / full screen, remembered across launches;
  - `save.json` appears and survives a relaunch;
  - QUIT closes the app;
  - pause, resume, restart and leave work by keyboard and mouse;
  - the sliders change loudness and M mutes;
  - the mouse-resting bug is gone;
  - a speedrun's LEAVE RUN asks for confirmation.
- **Web:** the same checks in the browser through a local server, minus QUIT and the file save, with `localStorage` still used.
- **Packaged Mac build:** `npm run dist:mac` produces a `.dmg` whose app opens and plays.
- **Windows:** verified by the Actions build succeeding. Running the `.exe` needs a Windows PC, which isn't available in this session.

## Risks
- Electron's HTML full-screen API and native window full screen can disagree; routing F through the bridge on desktop avoids that.
- An unsigned universal Mac app downloaded from a browser is quarantined. Players open it once from System Settings → Privacy & Security → Open Anyway. This is documented in the README.
- The download is about 100–150 MB because Chromium is bundled.
