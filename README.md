# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/xantuyz/when-the-mountain-calls-01/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/xantuyz/when-the-mountain-calls-01/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

One adventurer, shown as `@`, crosses a seeded mountain pass of nine
connected regions, one keyboard turn at a time. Each seed sets a single
quest — recover a relic, break a curse, or drive out a beast. A true clue
points the way, the gear you find gets you past the danger, and the pass is
changed when you turn back through it. Death ends the run.

## Play

Serve the game locally (Node 22, no build step):

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. The game runs fully
offline: no network request, no external assets, system monospace font only.

`?seed=N` fixes the mountain; without it, each visit climbs a new one.

## The pass

Nine regions in a 3×3 grid — Low Meadow, Pine Stair, Ashen Hollow, Wolf
Crag, Still Tarn, Cursewood, Old Shrine, Howling Gap, The Summit — joined by
one-tile gates. The gates are tiered: regions 4–6 sit behind rockfall
(Climbing Picks, found in region 3) and regions 7–9 behind a chasm (Rope,
found in region 5). Curse-mist guards the final approach (Ward Charm, found
in region 6). Cursewood is dark without a Torch.

The standing stone in Pine Stair (region 2) tells the truth: examine it (E)
and the HUD keeps the true clue — the target region and its landmark.

## Encounters

Ordinary fights are the game. Three foes, three minds:

- **Crag Wolf** (`w`, HP 3, dmg 1) — fast, flanks, and fears your torch
  within 2 tiles.
- **Stone Mite** (`m`, HP 1, dmg 1) — swarms in groups of 3–4.
- **Gale Crow** (`c`, HP 2, dmg 1) — shoots from 3 tiles away and flees
  when you close in.

Bump into a foe to attack (2 dmg). When a foe stands beside you, the
TACTICS panel offers real choices: **[A]ttack**, **[D]efend** (next hit
halved, riposte 1), **[F] Torch flare** (drives wolves back), **[H] eat a
ration** (+4 HP), **[.] Wait** (lure them into a one-tile gate, one at a
time). Water slows foes; gates stop flanking.

## The way back

Finish the quest and the mountain stirs: rockfall seals the gate you came
through, a shortcut gap opens elsewhere in the wall, a storm darkens the
pass, and wolves descend. Climb back down to the Trailhead Cairn in Low
Meadow (region 1) to win.

## Controls

| Key | Action |
| --- | --- |
| Arrows / JKL + YUB / WASD | Move (one keypress = one turn; bump a foe to attack) |
| Y / U / B | Move diagonally |
| E | Examine (standing stone, landmark, shrine) |
| G | Take what lies underfoot |
| H | Eat a ration (+4 HP) |
| F | Torch flare (drives wolves back) |
| D | Defend — in a fight; move right otherwise |
| . | Wait a turn |
| R | Restart (after the end) |
| N | New mountain (new seed) |

## Credits

Original ASCII art — no external assets · Built by Muse for make.fun
