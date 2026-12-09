# Grudge: Half a Scarf — analysis and Steam roadmap

*Written 2026-12-09 after reading all of `index.html`, running `tools/solve.mjs` on every level, rendering every phase with `tools/snap.mjs`, and playing 1-1 to 1-3 by hand in a browser (plus spot checks of 15-1 LIGHTS OUT and 16-1 ECHO).*

---

## Part 1 — What the game is today

### Core feel (section 7 of the code)
- **Fixed 60 Hz simulation** with an accumulator (`DT = 1/60`), so physics is the same at 60, 120 or 144 Hz. It held a steady 8.3 ms median / 9.3 ms worst frame at 120 Hz in my test.
- **A modern platformer controller:** run 90 px/s, separate ground/air acceleration and friction, **coyote time** (0.09 s), **jump buffering** (0.12 s), **variable jump height** (release cuts velocity by 0.45), capped fall speed, squash-and-stretch on jump and land.
- **320×180 native canvas**, 8 px tiles, 40×22 grid, scaled to fit. That's a perfect integer scale at 1080p (6×), 1440p (8×) and 4K (12×). On Steam Deck (1280×800) it's 4× with small letterbox bars.

### The troll rules (section 8)
Every level is a short single screen with a door. The level then lies to you through **trap groups** (letters in the map) fired by **trap conditions**:

| Kind | What it does |
|---|---|
| `fall` (optionally with a wobble first) | floors and ceilings drop |
| `pop` / `hide` | spikes that rise from the floor |
| `move`, `patrol` | walls that shove, presses, ferries, lifts |
| `chase` | spikes that rise and hunt you |
| `ghost` / `phantom` | invisible-but-solid / visible-but-not |
| `blink` | spikes that breathe in and out on a rhythm |
| `airMove` | platforms that only move while you're airborne |
| `door` (hop / blink), `flee` | the exit runs, leaps over you, teleports |
| `F` fake doors | a door that kills you |
| `reverse` | controls flip for a moment |

Conditions: x / xl position, height above spawn, touching or standing on a group, having jumped, deaths ≥ n, time, after another trap, a zone, being near a point.

### The memory mechanics (what makes Grudge different)
1. **Grudge stones.** Die on a spike and a solid tombstone stays there (max 3, the oldest crumbles). Your corpse becomes a platform, and phase 5 BONEYARD and phase 21 are built around it.
2. **The grudge spot** (`grudge: true`). The level remembers the last place you jumped from and grows a hidden spike there next attempt.
3. **The echo** (phase 16). Your own shadow replays your path a second behind you and kills on contact.
4. **All-attempts replay.** After 3+ attempts, every try plays back at once: dead ones pop into skulls and the winner walks out. This is the game's best shareable moment.

### Level-wide tricks, phases 11–20
Wrap-around edges, ice, telegraphed wind gusts you can brace against, rising floods, darkness with a light radius and lightning flashes, echo, springs, conveyors that reverse, low gravity, and all of them together in phase 20.

### Structure and meta
- **21 phases × 5 = 105 levels.** Each phase has its own 5-colour palette, backdrop motif, pixelfx weather, procedural chiptune loop and story line.
- **Fake ending** after phase 10, the real ending after phase 20, and a bonus phase 21 (GRUDGE MATCH).
- **12 skins** unlocked by milestones (clears, deaths, deathless runs).
- **Speedrun mode** after beating the game, with its own save slot and best time.
- **Per-level bests** (fewest deaths, fastest time), total deaths and play time.
- **5 languages** (EN/PT/ES/FR/DE), all complete and fitting (`i18n.mjs check` passes).
- Keyboard, gamepad, touch controls, PWA install, reduced-motion support.

### Tooling (rare for an indie game, and a real asset)
- `solve.mjs` searches for a way through every level on the real game code. **Result: all 105 levels solved** (about 2 minutes on this Mac).
- `snap.mjs` renders contact sheets of every level being beaten.
- `i18n.mjs` handles extraction, packing and fit checks for translations.

### Measured content length
The solver beats the whole game in **166 seconds of perfect play** (median about 3 s per level). A real player's time is mostly deaths and discovery. Expect roughly **1.5–3 hours** for a first clear. For comparison, [Level Devil](https://store.steampowered.com/app/3242750/Level_Devil/), the closest well-known troll platformer on Steam, has about 240 levels at $6.99 and is rated Very Positive.

---

## Part 2 — Problems I found

### Bugs
1. **A resting mouse cursor locks the keyboard and gamepad in menus.** `updateHome`, `updatePhases`, `updateLevels` and `updateSkins` copy `input.hover` into the selection *every frame*, so if the cursor is sitting over a button, arrow keys and the d-pad can't move off it. (Reproduced: hover on phase 1, press Right, selection stays at phase 1.) Fix: only apply hover when the pointer actually moved that frame.
2. **The fake ending is spoiled.** The phase card says "PHASE 01 OF 21" from the very first level, and the phase grid shows all 21 tiles from the start. That undercuts "...OR NOT. TEN MORE PHASES." Show "OF 10" and a 10-tile grid until `fakeoutSeen`.

### Missing for a desktop / Steam release
3. **No pause menu.** Esc in a level drops you straight to the level select. Desktop players expect Esc / Start to pause (resume, restart, options, quit to menu). The game should also auto-pause on focus loss and when the Steam overlay opens.
4. **No QUIT** item on the home screen. A desktop app needs one, especially on Steam Deck.
5. **Keyboard-only prompts.** The home screen always says "ARROWS MOVE SPACE JUMP…". It needs controller glyphs (Xbox / PlayStation / Steam Deck) that switch to the last device used.
6. **No rebinding**, and only the first connected gamepad is read.
7. **Audio is a 3-state toggle.** Players expect separate music and SFX volume sliders.
8. **Save lives in `localStorage`.** It needs a real save file for Steam Cloud, and preferably 2–3 slots.
9. **Motion and flash settings follow the OS only.** Add in-game toggles for screen flash (death flash, lightning in LIGHTS OUT) and reduced effects.
10. **`window.grudge.beat()`** must never fire achievements. Keep it behind a dev flag in the shipped build.

### Content and value
11. **Short raw content** for a paid game (see the 166 s measurement above). You either add content or price low.
12. **The narrator is muted.** Every level carries a hint, a "pity" line and trap quips that the game no longer shows. That's a ready-made *assist / hint* feature and a personality layer that Level Devil doesn't have.
13. **Music is 8-bar square-wave loops.** They're charming and consistent, but thin for a paid game. Consider a longer soundtrack, which could also be sold as soundtrack DLC.
14. **Visuals are cohesive but sparse.** Lots of empty sky (see the contact sheets), and the same hero and door everywhere. Store screenshots need more density: foreground detail, phase-specific props and a few more hero animations (death, door entry, landing).
15. **The pixel font has no CJK or Cyrillic glyphs.** Simplified Chinese and Russian are among Steam's biggest language audiences, and the 3×5 font can't render them. That needs a second font for those languages, for example an open-licensed pixel CJK font; check its licence before shipping.

### Business
16. **The full game is free on GitHub Pages.** Selling the same game on Steam while it's free on the web is the biggest strategic issue (see decision D2 below).
17. **The name.** "Grudge" collides with the well-known horror film franchise *The Grudge* and may collide with existing Steam titles. Search Steam and a trademark database before you spend money on capsule art. "Half a Scarf" is distinctive and helps.

### Engineering
18. **One 355 KB / 3,900-line HTML file.** It's fine today, but it gets painful at 200+ levels, with a level editor and Workshop. Move levels into JSON files, split the code into modules, and add a small build step (for example esbuild). The solver and snap tools keep working if the harness loads the bundle.

---

## Part 3 — Every step to Steam

### Phase 0 — Decisions (week 1)
- **D1 Scope:** ship around 105 levels at a low price, or expand to around 160–200 levels plus a level editor. *Recommendation:* expand to about 150 levels (10 more phases or remixes), bring the editor back, and use it for Workshop later.
- **D2 Web version:** turn GitHub Pages into a **free demo** (phases 1–3 plus a wishlist button) when the Steam page goes up. Keep the PWA for phones or a future mobile release.
- **D3 Price:** $4.99 at about 105 levels, or $6.99 at 150+ with an editor. Launch with a 10–20% discount.
- **D4 Name:** check the name on Steam and in trademark databases. If needed, lead with *Half a Scarf*.
- **D5 Platforms:** Windows first, plus Steam Deck tested through Proton. Add Linux and macOS later. macOS needs a paid Apple Developer account for signing and notarisation.

### Phase 1 — Steamworks setup (start now, it has waiting periods)
1. Create a Steamworks partner account and complete the identity, bank and tax forms.
2. Pay the **$100 Steam Direct fee** per game. Valve recoups it after $1,000 in gross sales. ([Steam Direct](https://partner.steamgames.com/steamdirect), [app fee docs](https://partner.steamgames.com/doc/gettingstarted/appfee))
3. Note the waiting periods. The store page must be public as **Coming Soon for at least two weeks**, and new accounts have a wait between paying the fee and releasing. Third-party guides say about 30 days, so check the Steamworks docs when you sign up.
4. You get an **App ID** and a demo App ID when you need one.

### Phase 2 — Make it a desktop app (about 2–4 weeks)
5. **Wrapper:** use **Electron** with **[steamworks.js](https://www.npmjs.com/package/steamworks.js)** (MIT; covers achievements, cloud, Workshop and an overlay helper). Electron bundles its own Chromium, so Windows, Linux and Proton on Steam Deck all run the same engine the game runs on today. Avoid Tauri here, because its Linux and Proton web engines are a WebAudio and performance risk.
6. **Window:** borderless fullscreen by default, a windowed option, integer-scale and "fill" options, and VSync on. Disable devtools and the context menu in release builds.
7. **Save system:** a JSON file in the user-data folder, written atomically. Migrate old `localStorage` saves once. Turn on **Steam Cloud** (Auto-Cloud on the save folder is the easiest route).
8. **Pause menu:** Resume, Restart, Options, Controls, Quit to menu. Auto-pause on blur and when the overlay opens.
9. **Options:** Music and SFX volume, screen shake, flash, effects, language, display mode, controls and rebinding, plus the existing reset.
10. **Quit** on the home screen.
11. **Input:** controller glyphs that follow the last device, rebinding, any connected pad, and a Steam Input default configuration.
12. **Fix bugs 1 and 2** from Part 2.

### Phase 3 — Steam features (about 1–2 weeks)
13. **Achievements.** The 12 skins map one-to-one, plus clear each phase, the fake ending, the real ending, phase 21, stand on your own grave stone, die on the grudge spot, deathless phase, sub-X speedrun and 1,000 deaths. Aim for 25–40, with icons drawn in the game's own palette.
14. **Leaderboards:** speedrun time (global and friends), and optionally fewest total deaths for a full clear.
15. **Rich Presence**, for example "Phase 12 FROSTBITE — 214 deaths".
16. **Steam Cloud** (step 7) and **Trading Cards** (after launch; Valve enables them once a game qualifies).
17. **Later: Workshop** for levels from the editor. This is the strongest long-term content source.

### Phase 4 — Content and polish to justify the price (about 4–8 weeks)
18. **More levels** (see D1), built and verified with `solve.mjs`. Add the solver to a pre-commit hook or CI so no unbeatable level ever ships.
19. **Bring the narrator back as an option:** "Narrator: ON / OFF", plus an **assist hint** that shows the `pity` line after N deaths. That improves accessibility and adds personality.
20. **Hide phases 11–21** until the fake ending (bug 2).
21. **Art pass:** foreground props per phase, more hero animation frames, a scarf moment at each phase clear, and a set-piece for the real ending.
22. **Music:** longer compositions per phase (still chip-style), plus a title theme and an ending theme. Make sure you own the rights.
23. **Accessibility:** flash toggle, colour-contrast check on every palette, and the assist mode above.
24. **Localisation:** keep the 5 current languages, add Russian (extend the font with Cyrillic), Simplified Chinese and Japanese (a second pixel font), and probably Korean. Store page translations matter as much as in-game text.
25. **Steam Deck pass:** test at 1280×800, controller-only, and readable text. Aim for **Deck Verified**.

### Phase 5 — Store page and marketing (start in parallel with phase 2)
26. **Capsule art** (header 920×430, small 462×174, main, vertical, library 600×900, library hero and logo). Sizes are in the [Steamworks asset docs](https://partner.steamgames.com/doc/store/assets/standard) and [library asset docs](https://partner.steamgames.com/doc/store/assets/libraryassets). Capsule art is the most-seen asset, so pay for a strong one: the hero, the half scarf and a field of grave stones.
27. **Trailer** (30–60 s): open on a lie (the floor falls on 1-1), show the tombstone trick, and end on the **all-attempts replay** shot. Use the real game capture at integer scale.
28. **Screenshots:** 6–10 of the densest, most colourful levels. The phase palettes are the selling point here.
29. **Description and tags:** Platformer, Precision Platformer, Difficult, Pixel Graphics, 2D, Funny, Puzzle Platformer, Cute, Singleplayer, Short. Lead with the hook: *"Your corpse is a platform. The level remembers where you jumped."*
30. **Put the Coming Soon page up as early as possible** to collect wishlists, and link it from the web demo, the README and your socials.
31. **Steam demo** (phases 1–3) and **Steam Next Fest** (three times a year; register before the deadline). Next Fest is the biggest free visibility you will get.
32. **Content:** short clips of the replay moment and troll fakes for TikTok, Shorts and Reels, plus outreach to streamers and YouTubers who play rage and troll games. Send keys through Steamworks.

### Phase 6 — Quality and launch (about 2–3 weeks)
33. **Playtests:** use Steam Playtest for a closed beta. Log death positions locally (opt-in) to find unfair spikes in the difficulty curve.
34. **Test matrix:** Windows 10 and 11, Steam Deck, a low-end laptop, multiple controllers, 60/144 Hz, ultrawide and 16:10.
35. **Submit the build and the store page for review.** Valve plays the game and checks the page. Allow about a week.
36. **Launch:** pick a date that avoids big sales and big releases, with a launch discount. Post a dev-log event on the Steam page.
37. **Post-launch:** a patch in the first week, then content updates (Workshop, new phases), seasonal sales, and a soundtrack DLC if the music gets its upgrade.

### Rough timeline (part-time, solo)
| Month | Work |
|---|---|
| 1 | Decisions, Steamworks account and fee, Electron port, save and pause, store page draft |
| 2 | Coming Soon page live, achievements and cloud, input and options, capsule art, demo |
| 3–4 | New levels, art and music pass, localisation, Deck pass, Next Fest |
| 5 | Playtest, fixes, trailer, review, launch |

### Money (excluding your time)
- $100 Steam Direct fee (recouped after $1,000 in gross sales).
- Valve's standard revenue share is 30%.
- Optional: Apple Developer Program for macOS, capsule artist, trailer editing, music, and translations for CJK and Russian.

---

## Part 4 — Do first (highest value for the effort)
1. Fix the hover-locks-keyboard bug and the "OF 21" spoiler.
2. Add the pause menu, quit, and volume sliders.
3. Port to Electron with a file save, then add steamworks.js for achievements and cloud.
4. Pay the fee and get the Coming Soon page live. Wishlists start counting from there.
5. Turn the web version into a demo with a wishlist link.

### Sources
- [Steam Direct](https://partner.steamgames.com/steamdirect) · [App fee docs](https://partner.steamgames.com/doc/gettingstarted/appfee)
- [Store asset sizes](https://partner.steamgames.com/doc/store/assets/standard) · [Library assets](https://partner.steamgames.com/doc/store/assets/libraryassets)
- [steamworks.js on npm](https://www.npmjs.com/package/steamworks.js) · [Adding Steam achievements to an Electron game](https://smjn.itch.io/hivepvs/devlog/364303/adding-steam-achievements-to-an-electron-game) · [Releasing an HTML5 game on Steam](https://www.drawize.com/blog/tech-how-to-release-html5-game-on-steam)
- [Level Devil on Steam](https://store.steampowered.com/app/3242750/Level_Devil/) · [Level Devil on SteamDB](https://steamdb.info/app/3242750)
- [How to publish on Steam (2026 guide)](https://www.summerengine.com/blog/how-to-publish-game-on-steam)
