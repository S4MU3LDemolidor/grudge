# Grudge: Half a Scarf

*The level never forgets. Neither do you.*

A tiny troll platformer in a single HTML file. 20 phases of 5 levels, plus a bonus phase that remembers where you jumped. When you die on spikes you leave a solid grave stone behind, and you can stand on it next time.

Your little brother walked through a door that wasn't there the day before, and it tore the red scarf you shared in two. Behind it is the Level: it's alive, it never forgets, and it holds a grudge against anyone who gets through. So do you. Each phase's title card picks up his trail; the first time you press PLAY, a short story sets it up.

The first ten phases end at THE LAST DOOR, which promises it is the last door. It lies. Ten more phases follow, each with a new trick:

| Phase | Trick |
|---|---|
| 11 THE LOOP | No side walls: walk off one edge, come in at the other. |
| 12 FROSTBITE | Ice. You can't stop. |
| 13 THE GALE | Gusts that push you around, announced a moment before they hit. Push against one with your feet on the ground and you stand firm. |
| 14 THE FLOOD | The water rises. Climb. |
| 15 LIGHTS OUT | You only see a circle around you, and the odd flash of lightning. |
| 16 THE ECHO | Your own shadow walks your path a second or so behind you. Don't be where you were. |
| 17 BOUNCE HOUSE | Springs that launch you whether you like it or not. |
| 18 THE FACTORY | Conveyor belts, which sometimes change their minds. |
| 19 THE MOON | Low gravity, low ceilings. |
| 20 THE END | All of it at once. |

Every phase also has its own weather, drawn with [pixelfx](https://github.com/patch-gg/pixelfx) in the phase's own colors: light through the windows, petals, rain, fog, fireflies, snow, leaves, shooting stars, storms. Deaths throw debris that lands on the platforms, grave stones land with a puff of dust, and an iris closes on the door when you get out. With reduced motion turned on in your system, the game plays without them.

**Play:** https://s4mu3ldemolidor.github.io/grudge/

## Controls

| Action  | Keyboard            | Gamepad      |
|---------|---------------------|--------------|
| Move    | Arrows / WASD       | D-pad, stick |
| Jump    | Space / Up / W / Z  | A            |
| Restart | R                   | X / Y        |
| Pause / back | Esc            | B / Select   |
| Mute    | M                   |              |
| Full screen | F (or OPTIONS)  |              |

The game scales up to fill the whole window. Press F for full screen, where your browser allows it.

Esc in a level pauses it: **RESUME**, **RESTART** (counts as a death, like R), **OPTIONS** or **LEAVE LEVEL**. Switching to another window pauses it too. Music and sound effects each have their own volume under **OPTIONS**.

## Languages

English, Português, Español, Français and Deutsch. The game starts in your browser's language (English if it isn't one of these); change it under **OPTIONS > LANGUAGE**, and it remembers your choice.

The level editor is taking a break and will come back in a later version. Until then, level links made with it open the home screen with a note saying so.

## Speedruns

Once you've beaten the game (seen the ending), the home screen gets a **SPEEDRUN** button. A speedrun is a game of its own: it starts a fresh run at level 1-1 with a clock in the top corner that runs the whole way to the ending, title cards and replays included. Your own game is set aside meanwhile, untouched.

To leave the run, pause (Esc or the back arrow) and pick **LEAVE RUN** twice; the first press only asks. The clock keeps running while you're paused. Leaving, finishing, or reloading the page brings your own game back exactly where you left it. Your best time shows on the home screen.

## On phones

On-screen controls appear automatically. Hold the phone sideways for the biggest view. The arrows are one strip, so you can slide your thumb between them without lifting it. Back and restart are in the top corners, away from JUMP.

For a full-screen, app-like version, use **Add to Home Screen** from the browser's share or menu button.

## Run it locally

Open `index.html` in a browser. There's nothing to install or build.

## Desktop app (macOS and Windows)

The same game in a window of its own: it starts full screen (F or OPTIONS switches), keeps its save in a file, and has a **QUIT** button. The save lives in `~/Library/Application Support/Grudge` on a Mac and `%APPDATA%\Grudge` on Windows, as `save.json` with the previous one kept as `save.bak`.

To run it from the source (needs [Node.js](https://nodejs.org) 22 or newer):

```bash
npm install
npm start
```

To build it: `npm run dist:mac` makes a universal (Apple silicon and Intel) `.dmg` and `.zip` in `dist/`, and `npm run dist:win` makes a Windows installer and `.zip` (best run on Windows). `npm test` runs the save file and menu tests, and `npm run icon` redraws the app icons from the hero sprite.

**Releases.** Bump `version` in `package.json`, then push a tag of the same version:

```bash
git tag v0.1.0
git push origin v0.1.0
```

GitHub Actions (`.github/workflows/desktop.yml`) tests the game, builds it on a Mac and on Windows, and makes a draft release with the files attached for you to check and publish. You can also run the workflow by hand from the Actions tab; its builds are kept with the run.

The builds aren't signed yet. On a Mac, open the app the first time with right-click > **Open**; on Windows, SmartScreen asks once (**More info > Run anyway**). Signing switches on by itself once the certificates are added as repository secrets; the workflow file lists which.

## For level makers and tinkerers

The `tools` folder runs the game's own code in Node, with no browser:

- `node tools/solve.mjs` searches for a way through every level and says which ones it beat (`node tools/solve.mjs 51-100` for a range, `--show` for the winning inputs). A level that needs the solver to take a particular route can list waypoints in `solve: { via: [[x, row], ...] }`; one that needs you to die first can start with `solve: { stones, deaths }`.
- `node tools/snap.mjs 11-20 --out snaps` takes pictures of each phase's levels being beaten, one sheet per phase.
- `node tools/i18n.mjs check` says which lines each language is missing, and which ones don't fit on screen in the pixel font. After changing any text in the game: `node tools/i18n.mjs extract` lists every English line in `tools/i18n/en.txt`, add the new lines to `tools/i18n/<lang>.json` (English on the left, translation on the right), then `node tools/i18n.mjs build` packs them into `index.html`. A line nobody has translated yet shows in English.
- `node tools/build-fx.mjs path/to/pixelfx` repacks the pixelfx effects into `index.html` (needs [Deno](https://deno.com)). Only needed if you change which effects the game uses.

Saves from before phases 11-20 carry over: anything you won in the bonus phase moves with it, and if you had already seen the ending, the bonus phase stays open.

## Credits

Effects by [pixelfx](https://github.com/patch-gg/pixelfx) (MIT, Patch and Hugo Duprez); see `third_party/pixelfx`.
