# saltreach-tactics-01

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ardimakefun/saltreach-tactics-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ardimakefun/saltreach-tactics-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

SALTREACH — low-tide tactics, where the map floods on schedule. Four tide-walkers (Gullrunner, Harpooner, Tidecaller, Breaker) cross three maps — Saltreach Flats, Cinder Terraces, the Drowned Archive — against raiders, crossbows, brutes and spitters. The forecast is the weapon: hatched tiles flood (or erupt) at the end of every round, so you shove, drag, net and swap enemies into the water instead of trading damage. Individual initiative ribbon, telegraphed enemy intents, exact damage/hit previews that say why a shot might miss, terrain cover and high ground, poison/root/slow, shrines, and a relic draft between maps. Keyboard and mouse, fully offline, no assets — every unit, wave and vent is drawn in code, every sound synthesized.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand in / grade locally (Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: click a blue tile to move, click a red-ringed foe to strike, 1/2 choose ability, WASD/arrows + Enter cursor, Space wait/end turn, R restart map, M mute.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0vh6bwht&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
