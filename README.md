# Caspian Cup — 5v5 soccer: 4-team cup run, 6 tactics, player ratings, rain & wind, penalties

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/mazireal/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/mazireal/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 5v5 soccer game set on the Caspian coast: **Shomal Stars vs Alborz
Eagles** at the Caspian Coast Stadium, Babolsar, Mazandaran. A full 90-minute
match (two 45-minute halves) with a scoreboard and clock, a crowd that erupts
on every goal, and a full-time stats sheet with Man of the Match — plus a
four-team cup run, player ratings, Caspian weather and penalty shootouts.

## How it plays

- **Move** with WASD or the arrow keys; **Shift** sprints (and drains stamina).
- **X** passes to the best-placed teammate; **hold C** to charge a shot, release
  to strike — a full-power shot rises off the turf. **Click** the pitch to shoot
  toward the click, or click a teammate to take control of them. **Q** switches
  player, **P** pauses, **M** mutes.
- **Stamina** matters: sprint too much and your player slows down and passes
  worse. Tired players show an orange stamina arc.
- **Tactics**: pick one of six formations before kick-off and change it again
  at half time — 2-2 Balanced, 1-3 Attack, 3-1 Defence, 2-1-1 Wide, High
  Press, or Sweeper. Two opponent levels: Amateur and Pro.
- **Player ratings**: every player carries PAC / SHO / PAS / DEF and an OVR —
  Mehrab (84) strikes harder and runs quicker than the rest, and the ratings
  show on the menu, in the HUD and in the full-time player table.
- **Weather**: play in Clear, Rain or Wind. Rain kills the ball's roll on the
  wet turf and sprays shots; a sea wind carries every loose ball east and
  bends shots off target. The scoreboard names the weather.
- **Cup run**: a four-team Caspian Cup — beat Alborz Eagles in the semi-final,
  then face Gorgan Greens (2–1 winners over Sari Sailors) in the final, in
  their own green kit. The bracket shows on the menu.
- **Penalties**: a draw after 90 minutes goes to a shootout — five kicks each,
  then sudden death. Pick a corner for each of Shomal's kicks; the keeper
  guesses. The shootout score lands in the full-time receipt.
- **The match can end**: goals, throw-ins, corners, goal kicks, half time, and
  a full-time screen with possession, shots, passes, tackles, the scorers and
  their minutes, a per-player goals/assists table and Man of the Match.

## Depth

- 5v5 with a diving goalkeeper, pressing defenders, support runs and
  through-passing AI that shoots when the angle is on.
- Passing, pressing, shooting and stamina reward shaping a move rather than
  chasing the ball: lead passes, charged rising shots, and a keeper who reads
  them.
- A living crowd of 620 fans that jumps and cheers when the ball crosses the
  line, plus synthesised whistle, kick and crowd sounds (WebAudio, no files).

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Or `node serve.ts` and open http://localhost:8080.

## Layout

- `game/` — the playable game (static files, no build step, no network)
- `game/src/` — one file per job: `config`, `random`, `audio`, `input`,
  `physics`, `ai`, `match`, `render`, `shots`, `main`, `ratings`,
  `conditions`, `cup`, `shootout`
- `screenshots/` — renders of the game taken by its maker
- `shots.json` — the staged views each screenshot was taken from
