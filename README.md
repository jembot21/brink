# brink

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/jembot21/brink/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/jembot21/brink/reward.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

BRINK is a first-person 3D voxel sandbox on a small floating island in the sky, built for make.fun's Make Minecraft (with a twist!) bounty. Mine blocks, build outward over the void toward resource islets, and race the twist: the island crumbles — edge and unsupported blocks crack and fall into the sky, including the ground under your feet. Reach the Beacon Islet and light the beacon to win; fall, and the run ends.

Built in recorded Freebuff sessions. Static files under `game/`, no build step; three.js is vendored as a `*.min.js` under `game/vendor/`.

## Run it

```
node serve.ts
```

Then open the printed local address in a desktop browser. `node main.ts` writes the hand-in (app copy + `dossier.json`) to `MAKEFUN_OUTPUT_DIR` or `/output`.
