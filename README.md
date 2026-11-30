# brink

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/jembot21/brink/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/jembot21/brink/reward.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

BRINK is a first-person voxel sandbox on a floating island at dusk. You mine turf, wood, stone, plank and crystal blocks; you build outward over open sky; and you do it while the island you are standing on is quietly coming apart. Far to the east, across a gap, a crystal pillar stands on a small islet. Light it and the run is yours. Miss a step, or stand still too long, and the void takes you.

It is a remix, not a copy: its own world, block set, textures, sounds and rules, written from scratch with Three.js vendored under `game/vendor/`. No build step, no network requests — `game/index.html` and its ES modules are the whole game.

## The twist

Every block on the island's surface layer — the turf and everything grown or built on it — is **loose**. A loose block with open sky directly beneath it starts a countdown. It waits a few seconds, then cracks in five visible stages over about 1.7 seconds, then lets go and tumbles into the void, leaving a puff of dust behind. Once it is gone, whatever stood on top of it is exposed too, so the edge eats inward one block at a time and can hollow out a stretch of ground under your feet.

Only loose blocks fall. The soil and stone core is permanent, which is what keeps the island a place rather than a pile of gravel — and why a placed plank under an exposed block counts: **support cancels a countdown**. Anything you place is loose as well, so a bridge over the void is safe only as long as its own footing holds.

The HUD's **ISLAND** meter is the honest scoreboard of the twist: the percentage of the island's original loose surface still standing. It starts at 100%, drains as blocks fall or are mined away, and turns amber then red. When it reaches the bottom there is not much island left to stand on.

## The goal and the economy

- **Win** by reaching the Beacon Islet and touching the crystal pillar. The beacon ignites with a one-shot flare: a glow pulse and a ring racing out from the pillar, a ring of rising sparks, and the beam brightening and thickening as it catches over about a second. Then it beams steady, the WIN screen comes up, and the run time, score, blocks placed and crystals banked are tallied.
- **Lose** by dropping into the void below the island.
- **Crystals are the twist's currency.** A crystal block scores **+50** when mined. Banking one also **shores up the rim**: every crack countdown within eight blocks of the player is reset, and the HUD flashes **RIM SHORED UP**. The crack overlays vanish, the timers start over, and the edge buys you another few seconds. Crystals are scattered as shards on the island's turf, stand in a cluster beside the islet's pillar, and can be mined, carried and placed like any other block.
- **The clock** runs from the first click until win or fall. Pausing stops the clock, the player and the crumble together, so looking away is not a way to cheat the timer.
- **Best runs** are kept in `localStorage`: the fastest WIN time, and the highest score if you have not won yet. The title screen shows it as your BEST line.

Reaching the islet normally means mining planks and building a bridge across the gap at surface height, block by block, while the rim behind you gives way. A run is a negotiation between how far out you build and how much island you leave standing.

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | move |
| mouse | look (click the canvas to lock the pointer) |
| hold left mouse | mine the targeted block (each kind has its own hardness) |
| right mouse | place the selected block against the targeted face |
| `1`–`5` / mouse wheel | pick a block kind |
| space | jump |
| `Shift` | sprint |
| `M` | mute the synth |
| `Esc` | pause (Resume / Restart) |

The five hotbar kinds are grass/dirt, wood, stone, plank and crystal. A placed block may never overlap your own standing box, and everything you place is loose.

## Screenshots and staging

`screenshots/` holds the three hand-in shots: the title screen with the twist briefing, a late run with the rim eaten in and a block mid-fall, and the WIN screen. `shots.json` records the scene each one came from. Opening the game with `?shot=start`, `?shot=play` or `?shot=end` (optionally `&seed=N`) stages that exact scene, paints it and sets `window.__shotReady`; `?debug=1` exposes `window.__brink` for headless checks.

## Run it

```
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. To produce the hand-in (a copy of `game/`, `screenshots/` and `dossier.json`), run:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source map

Everything lives under `game/`, as static files with no build step.

| File | What it does |
| --- | --- |
| `index.html` | The page, all HUD styling, the title briefing (twist, controls, counts, best), the integrity meter, the pause and end screens. |
| `src/main.js` | Boot and the one frame loop: builds the world from the seed, wires every system together, runs fixed-step physics, crumble, run and HUD, owns pause and the `?shot` / `?debug` hooks. |
| `src/config.js` | Every tuning number: island size, player body and speed, crumble waits and crack time, shore radius, islet geometry, sky colours. |
| `src/blocks.js` | The block palette: five kinds, hardness, crystal score, hotbar order. |
| `src/island.js` | The island grid grown from the seed: ragged disc, tapered underside, mounds, wood stumps, a plank deck, crystal shards, and the loose/solid queries. |
| `src/islet.js` | The Beacon Islet grid and its beacon visual (pillar, beam, glow, light, and the one-shot ignition flare). |
| `src/world.js` | One continuous world over both grids: block lookup, bounds, placement, loose test. |
| `src/islandMesh.js` | Turns a block grid into face-culled geometry; rebuilds only when the world changes. |
| `src/textures.js` | Paints every block face, the crack atlas and the hotbar icons at runtime. |
| `src/player.js` | The first-person body: standing box, gravity, walking, jumping, looking, camera placement. |
| `src/input.js` | Pointer lock, keys, mouse buttons, wheel, mute. |
| `src/interaction.js` | The mining ray (grid DDA), the block outline and mining cracks, and the two world edits: mine and place. |
| `src/inventory.js` | Per-kind counts, score, selected slot, change notifications. |
| `src/crumble.js` | The twist: the loose-block scan, countdowns, crack overlays, falling blocks, fall dust, integrity baseline, and crystal shore-up. |
| `src/run.js` | The run: clock, blocks placed, FALL and WIN detection, restart, best-run recording. |
| `src/hud.js` | The HUD: tally, integrity meter, shore-up flash, hotbar, pause/end screens, BEST line in `localStorage`. |
| `src/scene.js` | Renderer, camera, dusk lights, fog and the gradient sky dome. |
| `src/skyDressing.js` | Sky-only decoration: sun glow, clouds, distant islets, rim motes and the shared dot texture the fall dust reuses. |
| `src/sound.js` | The WebAudio synth: mine, break, place, crack, fall, chime, win and lose. |
| `src/shots.js` | The three staged screenshot scenes and their HUD states. |
| `src/random.js` | Small seeded PRNG, so a seed always grows the same island. |
| `src/three.js` | Re-exports the vendored Three.js build. |
| `vendor/three.min.js` | Three.js, vendored so the game runs offline. |
