// The game's own code, run headless (tools/harness.mjs): saves, sound settings, menus, pause, the desktop bridge.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { loadGame } from "../harness.mjs";

const KEY = "grudge-save-v2";

/** A fake window.grudgeDesktop that records what the game asks of it. */
function fakeBridge(initial = null) {
  const b = {
    platform: "darwin", saved: [], quits: 0, full: false, fullCalls: [], fullCbs: [],
    loadSave: () => initial,
    writeSave: (json) => { b.saved.push(json); return true; },
    isFullscreen: () => b.full,
    setFullscreen: (on) => { b.fullCalls.push(!!on); },
    onFullscreen: (fn) => { b.fullCbs.push(fn); },
    quit: () => { b.quits++; },
  };
  return b;
}
/** Load the game; run(code) evaluates code inside it (it sees the game's own variables). */
function game(opts = {}) {
  const { g, ctx } = loadGame(opts);
  const run = (code) => vm.runInContext(code, ctx);
  return { g, run };
}
/** One frame through the whole loop, with one-shot presses (menu keys) and optional held keys. */
function step(run, presses = [], frames = 1) {
  for (let i = 0; i < frames; i++) {
    run(`for (const p of ${JSON.stringify(i === 0 ? presses : [])}) input.presses.add(p); update(DT); render();`);
  }
}
/** Run frames until any fade has finished. */
function settle(run, max = 120) { for (let i = 0; i < max && run("fade.dir !== 0"); i++) step(run); }

// ---- saves ----

test("with the desktop bridge, the save is read from it", () => {
  const b = fakeBridge(JSON.stringify({ cleared: [true], deaths: 7 }));
  const { run } = game({ globals: { grudgeDesktop: b } });
  assert.equal(run("deaths"), 7);
  assert.equal(run("isCleared(0)"), true);
});

test("with the desktop bridge, saves go to it and not to localStorage", () => {
  const b = fakeBridge(null);
  const { run } = game({ globals: { grudgeDesktop: b } });
  run("save.deaths = 12; writeSave()");
  assert.equal(JSON.parse(b.saved.at(-1)).deaths, 12);
  assert.equal(run(`localStorage.getItem("${KEY}")`), null);
});

test("without the bridge, saves still use localStorage", () => {
  const { run } = game();
  run("save.deaths = 4; writeSave()");
  assert.equal(JSON.parse(run(`localStorage.getItem("${KEY}")`)).deaths, 4);
});

// ---- sound settings ----

test("old saves move from the 3-step sound setting to two volumes", () => {
  const cases = [[{ sound: 0 }, 0, 0], [{ sound: 1 }, 0, 8], [{ sound: 2 }, 8, 8], [{ muted: true }, 0, 0], [{}, 8, 8]];
  for (const [old, music, sfx] of cases) {
    const { run } = game({ storage: { [KEY]: JSON.stringify({ cleared: [], ...old }) } });
    assert.equal(run("save.music"), music, JSON.stringify(old));
    assert.equal(run("save.sfx"), sfx, JSON.stringify(old));
    assert.equal(run("'sound' in save || 'muted' in save"), false);
    assert.equal(run("save.mute"), false);
  }
});

test("a new game starts at the default volumes, not muted", () => {
  const { run } = game();
  assert.deepEqual([run("save.music"), run("save.sfx"), run("save.mute")], [8, 8, false]);
});

test("volume steps up and down within 0-10, and OK wraps round", () => {
  const { run } = game();
  run("stepVolume('music', 1)"); assert.equal(run("save.music"), 9);
  run("stepVolume('music', 1); stepVolume('music', 1)"); assert.equal(run("save.music"), 10);
  run("stepVolume('music', -1)"); assert.equal(run("save.music"), 9);
  run("save.sfx = 10; stepVolume('sfx', 0)"); assert.equal(run("save.sfx"), 0);
  run("stepVolume('sfx', 0)"); assert.equal(run("save.sfx"), 1);
  run("save.music = 0; stepVolume('music', -1)"); assert.equal(run("save.music"), 0);
});

test("M mutes and unmutes; turning a volume up unmutes", () => {
  const { run } = game();
  run("toggleMute()"); assert.equal(run("save.mute"), true);
  run("toggleMute()"); assert.equal(run("save.mute"), false);
  run("toggleMute(); stepVolume('music', 1)"); assert.equal(run("save.mute"), false);
});

test("resetting progress keeps the sound settings", () => {
  const { run } = game();
  run("save.music = 3; save.sfx = 5; save.mute = true; resetProgress()");
  assert.deepEqual([run("save.music"), run("save.sfx"), run("save.mute")], [3, 5, true]);
});

// ---- menus ----

test("the home screen has QUIT in the desktop app only", () => {
  assert.equal(game({ globals: { grudgeDesktop: fakeBridge() } }).run("homeItems().at(-1).id"), "quit");
  assert.equal(game().run("homeItems().some(it => it.id === 'quit')"), false);
});

test("QUIT saves, then asks the app to close", () => {
  const b = fakeBridge();
  const { run } = game({ globals: { grudgeDesktop: b } });
  run("homeSel = homeItems().length - 1");
  const before = b.saved.length;
  step(run, ["ok"]);
  assert.equal(b.quits, 1);
  assert.ok(b.saved.length > before);
});

test("a mouse resting on a menu doesn't take the selection back from the keyboard", () => {
  const { run } = game();
  run("goPhases(0)"); step(run);
  run("{ const h = hits.find(h => h.id === 'ph:0'); input.hover = { x: h.x + h.w / 2, y: h.y + h.h / 2 }; hoverMoved = false; }");
  step(run, ["right"], 3);
  assert.equal(run("phaseSel"), 1);
  run("hoverMoved = true"); step(run);              // but moving the mouse over it does select it
  assert.equal(run("phaseSel"), 0);
});

test("the same goes for the home, levels and skins menus", () => {
  const { run } = game();
  for (const [go, prefix, sel] of [["goHome()", "home:", "homeSel"], ["goLevels(0)", "lv:", "levelSel"], ["goSkins()", "sk:", "skinSel"]]) {
    run(go); step(run);
    run(`{ const h = hits.find(h => h.id === '${prefix}0'); input.hover = { x: h.x + h.w / 2, y: h.y + h.h / 2 }; hoverMoved = false; ${sel} = 0; }`);
    step(run, ["right"], 3);
    assert.equal(run(sel), 1, go);
  }
});

test("in OPTIONS, left/right turn a volume instead of moving the selection", () => {
  const { run } = game();
  run("homeOpts = true; homeSel = homeItems().findIndex(it => it.id === 'music')");
  const sel = run("homeSel");
  step(run, ["right"]);
  assert.equal(run("save.music"), 9);
  assert.equal(run("homeSel"), sel);
  step(run, ["left"]); step(run, ["left"]);
  assert.equal(run("save.music"), 7);
  step(run, ["down"]);
  assert.equal(run("homeItems()[homeSel].id"), "sfx");
});

test("clicking the left or right half of a volume turns it down or up", () => {
  const { run } = game();
  run("homeOpts = true; homeSel = 0"); step(run);
  const idx = run("homeItems().findIndex(it => it.id === 'music')");
  run(`{ const h = hits.find(h => h.id === 'home:${idx}'); input.tap = { x: h.x + 3, y: h.y + 4 }; }`); step(run);
  assert.equal(run("save.music"), 7);
  run(`{ const h = hits.find(h => h.id === 'home:${idx}'); input.tap = { x: h.x + h.w - 3, y: h.y + 4 }; }`); step(run);
  assert.equal(run("save.music"), 8);
});

test("outside sliders, left and right still move through the main menu", () => {
  const { run } = game();
  run("homeSel = 0"); step(run, ["right"]);
  assert.equal(run("homeSel"), 1);
  step(run, ["left"]);
  assert.equal(run("homeSel"), 0);
});

test("the home OPTIONS list has both volumes and RESET PROGRESS", () => {
  const { run } = game();
  run("homeOpts = true");
  assert.deepEqual([...run("homeItems().map(it => it.id)")], ["music", "sfx", "shake", "full", "lang", "reset", "back"]);
});

// ---- pause ----

/** Into level i (0-based), past its title banner. */
function inLevel(run, i = 0) { run(`loadLevel(${i}); introT = 0`); step(run, [], 3); }
/** Pick the pause menu's item with this id. */
function pausePick(run, id) {
  run(`pauseSel = pauseItems().findIndex(it => it.id === '${id}')`);
  step(run, ["ok"]);
}

test("Esc in a level pauses it; the level stands still until Esc again", () => {
  const { run } = game();
  inLevel(run);
  step(run, ["back"]);
  assert.equal(run("state"), "pause");
  const t = run("levelTime"), x = run("player.x");
  run("input.right = true"); step(run, [], 30); run("input.right = false");
  assert.equal(run("levelTime"), t);
  assert.equal(run("player.x"), x);
  step(run, ["back"]);
  assert.equal(run("state"), "play");
});

test("RESUME goes back to the level", () => {
  const { run } = game();
  inLevel(run); step(run, ["back"]);
  pausePick(run, "resume");
  assert.equal(run("state"), "play");
});

test("RESTART from the pause menu counts as a death, like R", () => {
  const { run } = game();
  inLevel(run);
  const d = run("deaths");
  step(run, ["back"]);
  pausePick(run, "restart");
  assert.equal(run("state"), "dead");
  assert.equal(run("deaths"), d + 1);
});

test("LEAVE LEVEL goes to the level select", () => {
  const { run } = game();
  inLevel(run, 2); step(run, ["back"]);
  pausePick(run, "leave");
  settle(run);
  assert.equal(run("state"), "levels");
  assert.equal(run("levelSel"), 2);
});

test("in a speedrun, LEAVE RUN asks once more, then brings your own game back", () => {
  const { run } = game();
  run("save.beaten = true; save.deaths = deaths = 33; startSpeedrun()");
  inLevel(run); step(run, ["back"]);
  assert.equal(run("pauseItems().at(-1).label"), "LEAVE RUN");
  pausePick(run, "leave");
  assert.equal(run("state"), "pause");
  assert.equal(run("pauseItems().at(-1).label"), "SURE? PRESS AGAIN");
  pausePick(run, "leave");
  settle(run);
  assert.equal(run("state"), "title");
  assert.equal(run("!!save.run"), false);
  assert.equal(run("deaths"), 33);
});

test("the speedrun clock keeps running while paused", () => {
  const { run } = game();
  run("save.beaten = true; startSpeedrun()");
  inLevel(run); step(run, ["back"]);
  const t = run("save.run.t");
  step(run, [], 60);
  assert.ok(run("save.run.t") > t + 0.9);
});

test("OPTIONS in the pause menu has no RESET PROGRESS, and Esc comes back out of it", () => {
  const { run } = game();
  inLevel(run); step(run, ["back"]);
  pausePick(run, "options");
  assert.deepEqual([...run("pauseItems().map(it => it.id)")], ["music", "sfx", "shake", "full", "lang", "back"]);
  step(run, ["back"]);
  assert.equal(run("state"), "pause");
  assert.equal(run("pauseItems()[0].id"), "resume");
});

test("leaving the window pauses a level, and nothing else", () => {
  const { run } = game();
  run("autoPause()");
  assert.equal(run("state"), "title");
  inLevel(run);
  run("autoPause()");
  assert.equal(run("state"), "pause");
});

// ---- full screen in the desktop app ----

test("in the app, F asks the window to go full screen (or back)", () => {
  const b = fakeBridge();
  const { run } = game({ globals: { grudgeDesktop: b } });
  run("toggleFullscreen()");
  assert.deepEqual(b.fullCalls, [true]);
  b.full = true;
  run("toggleFullscreen()");
  assert.deepEqual(b.fullCalls, [true, false]);
});

test("in the app, the window's full screen state is remembered in the save", () => {
  const b = fakeBridge();
  const { run } = game({ globals: { grudgeDesktop: b } });
  assert.equal(b.fullCbs.length, 1);
  b.fullCbs[0](false);
  assert.equal(run("save.fullscreen"), false);
  assert.equal(JSON.parse(b.saved.at(-1)).fullscreen, false);
  b.fullCbs[0](true);
  assert.equal(run("save.fullscreen"), true);
});

test("the OPTIONS full screen label follows the app's window", () => {
  const b = fakeBridge();
  const { run } = game({ globals: { grudgeDesktop: b } });
  run("homeOpts = true");
  assert.equal(run("homeItems().find(it => it.id === 'full').label"), "FULL SCREEN  OFF");
  b.full = true;
  assert.equal(run("homeItems().find(it => it.id === 'full').label"), "FULL SCREEN  ON");
});

export { fakeBridge, game, step, settle };
