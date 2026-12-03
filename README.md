# SENJA GP — Rani races the last ferry off Pulau Senja: 6 island circuits, 8 drivers, 3 laps, drift boost, nitro, 18 medals, grand prix + time trial

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/oxrhein/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/oxrhein/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

An original top-down racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

Rani the courier has one sunset to win the Senja Grand Prix — six island
circuits around Pulau Senja, eight drivers, three laps each — and catch the
last ferry home before it leaves the dock at Pelabuhan Senja.

## What is in the game

- **6 island circuits**, each with its own shape, dusk palette and medal par
  times: Senja Oval, Pasar Chicane, Tanjung Hairpin, Kuala Serpent, Gunung
  Switchback, Pelabuhan Loop.
- **8 drivers** with different cars, colours and skill: Rani (you, in the
  yellow Kancil), Bimo, Sari, Agus, Dewi, Joko, Lestari and Fajar.
- **3 modes**: Grand Prix (all 6 circuits, 10-8-6-5-4-3-2-1 points, one
  champion), Time Trial (chase the gold/silver/bronze par time on one
  circuit) and Quick Race (one circuit, 3 laps against 7 rivals).
- **Drift boost**: hold Space through a corner to charge the boost meter,
  then spend it with Shift for a nitro burst. Corners reward braking early —
  carry too much speed into a hairpin and you will scrape the wall.
- **Nitro pickups**: 4 N2O cans per lap, +50 boost each, respawning every 8 s.
- **A field that stays close**: rivals rubber-band to your progress, brake
  for corners, drift the hairpins and boost on the straights.
- **Full race HUD**: lap counter, live position (1st–8th), speed in km/h,
  boost meter, race time, best lap, minimap, countdown lights and a
  3-2-1-GO start.
- **Procedural sound**: engine hum that follows your speed, drift hiss,
  pickup blips and a finish fanfare — no audio files, all WebAudio.

## How to play

- **↑ / W** accelerate · **↓ / S** brake and reverse · **← → / A D** steer
- **Space** drift (charges boost) · **Shift** nitro boost · **Esc** pause
- **1 / 2 / 3** pick a mode on the title screen · **1–6** pick a circuit
- **M** mute · **R** restart the race · **Enter** continue after a result

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files and `main.ts`
(Node 22, standard library only) hands the game in with the vendored
make.fun dossier library.
