[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ArulAdiSanjaya/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ArulAdiSanjaya/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Cinder Coast Courier — Dawn Patrol

An original flight game for the [make.fun best flight game
bounty](https://make.fun/bounty/best-flight-game-20261219-1200)
($100, top 50 share).

Dawn over a coastal archipelago: sea and lighthouse to the west, a waking
town beside the strip, pine slopes and a pale ridge to the east. You are the
courier pilot with one tank of fuel and three jobs before breakfast:

1. **Ring course** — thread six lit gates over the airfield, the ridge foot
   and the bay. Centre hits pay a bonus; flying outside the hoop means
   circling back.
2. **Cargo drop** — lead the fishing-village beacon on the west coast and
   release the crate with SPACE. Accuracy pays; a splash costs 200 and the
   spare crate is loaded for another pass.
3. **Land her** — gear down, gentle sink, aligned with the strip. A greased
   touchdown, fuel left, hull intact and a quick sortie all add score.

Throttle discipline is the game: full power climbs and hurries but drinks
fuel, boost is thirstier still, and below stall speed the wing lets go —
nose down, throttle up. Gear and air brake trade drag for a controlled
approach, rough fields and belly landings dent the hull, and a slow roll on
the strip refuels you if the tank runs low. Run dry and you glide; arrive
too hard and the coast keeps the wreck.

Chase and cockpit cameras, a lit HUD (compass tape with heading, airspeed
with stall marker, altitude with AGL and vertical speed, throttle / fuel /
hull bars, gear and cargo state), off-screen objective arrows, synthesized
engine, chimes and a dawn arpeggio (M mutes). Static files, no network, no
libraries: canvas pseudo-3D over a seeded heightfield (`?seed=` repeats a
coast, `?shot=` poses the screenshots).

## How to play

Open `game/index.html` in desktop Chrome, or serve the entry with
`node serve.ts` and visit http://localhost:8080. Click or press Enter to fly.

| Input | Action |
| --- | --- |
| Mouse | Steer — offset from centre banks and pitches |
| ← → / A D | Bank left / right |
| ↑ ↓ | Nose up / nose down |
| W / S | Throttle up / down |
| Shift | Boost (fast, thirsty) |
| B | Air brake |
| G | Landing gear up / down |
| Space | Drop the cargo crate |
| C | Chase ⇄ cockpit camera |
| P / H / M | Pause / help / mute |
| R | Restart the sortie |

## Layout

- `game/` — the static game (`index.html` + `src/` modules split by job:
  `world` terrain and scenery, `flight` model and missions, `render`
  pseudo-3D camera, `hud` instruments and screens, `input`, `audio`,
  `shots`, `main`)
- `main.ts` / `serve.ts` — dossier builder and local static server
- `screenshots/` — cover, title, delivery and landing frames
