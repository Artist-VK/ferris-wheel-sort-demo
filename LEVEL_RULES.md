# Ferris Wheel Sort: master level rules

Every level must pass these rules. They are enforced in code by `tools/level-rules.js`:
the generator (`tools/gen-levels.js`) refuses a level that breaks one, and the self-test
(`tools/test.js`) re-checks every shipped level. If you change a rule here, change it there too.

## How to check

```
node web-demo/tools/gen-levels.js    # rebuild levels.js (fails loudly if a rule cannot be met)
node web-demo/tools/test.js          # rules, solver, rule checker, all 30 levels, page script, booster rules
```

The generator keeps every shipped level that still fits its spec and passes every rule, so tightening
a rule only replaces the levels that break it. `--fresh` rebuilds all of them.

Boosters, their tutorials and the coin economy have their own rules in `BOOSTER_RULES.md`.

For the page itself (buttons, cards, restarts, saved data, a full 30-level playthrough), open the
game and run `tools/browser-checks.js` from the browser console; the file's first lines show how.

## A. Always winnable

| # | Rule | Why |
|---|------|-----|
| A1 | The level can be won, and `par` is the true fewest moves (found by the solver). | Stars and the move limit are built on par. |
| A2 | No dead ends: from every position the player can reach, the level can still be won. Proven by walking every reachable position. | A level that silently becomes impossible feels unfair. |
| A3 | A full cabin never changes color if riders still need that color and no other cabin has it. | This is what guarantees A2. |
| A4 | Every rider's color has a cabin on the wheel at the start. | Otherwise the first rider of that color can never board. |
| A5 | Nothing boards before the first tap. | The player must cause the first boarding. |

## B. Fair move limit

| # | Rule | Why |
|---|------|-----|
| B1 | Spare moves (`limit - par`) are at least 2, and at least 10% of par. | Room for one or two mistakes. |
| B2 | Spare moves are at most 5. | Past that the limit stops mattering. |
| B3 | Par is at most 26. | About a minute per level. |
| B4 | Running out of moves is the only way to lose. | One clear fail state. |

Levels 4, 5 and 8 to 10 are given 4 spare moves (set per level in `tools/gen-levels.js`), so the first 12 levels stay gentle: in simulation an
average player wins each of them on the first try at least 7 times in 10. The first real wall is level 15, the first Hard level.

## C. Fits a phone

| # | Rule |
|---|------|
| C1 | The wheel has 6, 8 or 10 cabins; a cabin seats 2, 3 or 4. |
| C2 | 1 to 4 platforms. One is always at the bottom of the wheel. |
| C3 | Platforms sit at least 2 cabin positions apart, so queues never touch. |
| C4 | At most 8 riders in the bottom queue and 5 in any other. |
| C5 | At most 5 colors (each color also has its own shape), and at most 8 NEXT cabins. |

## D. Worth playing

| # | Rule | Why |
|---|------|-----|
| D1 | If a level has NEXT cabins, the best solution uses at least one. | Otherwise they are decoration. |
| D2 | First level of a pack: careless play (always the nearest boarding) wastes at most 3 moves. | A new idea is introduced gently. |
| D3 | Every other level: careless play wastes at least 2 moves. | The level must reward thinking. |
| D4 | Careless play can still finish (it is never stuck forever). | Follows from A2; checked anyway. |
| D5 | Every NEXT cabin arrives in the best solution: a level has no more of them than it uses. | A cabin shown in the NEXT row that never comes is noise. |
| D6 | When a NEXT cabin arrives in the best solution, at least one rider of its color is still waiting. | A new color nobody needs only confuses. |

D5 and D6 are judged on one best-move playthrough. The generator draws NEXT colors at random and then mends them: it recolors a cabin
nobody waits for and drops the ones that never arrive, so the `next` number in its SPECS is the most a level may have.

"Careless play" is checked with both habits: a player who goes clockwise when two boardings are equally
near, and one who goes counter-clockwise. D2 must hold for the worse of the two, D3 for the better, so a
level cannot pass just because one habit happens to play it well.

## E. Difficulty curve

Levels are grouped into packs, one idea each:

| Levels | Pack | New idea |
|--------|------|----------|
| 1-2 | Tutorial | Spin, match a color, limited moves (hand-made, guided) |
| 3-5 | Two platforms | One spin can board two riders |
| 6 | Next cabins | A full cabin comes back in a new color |
| 7 | Three platforms | |
| 8-10 | Eight cabins | Bigger wheel |
| 11-15 | Four platforms | |
| 16-20 | Two-seat cabins | Colors change fast |
| 21-25 | Ten cabins | |
| 26-30 | Finale | Four-seat cabins, then everything mixed |

| # | Rule |
|---|------|
| E1 | There are exactly 30 levels and no two are the same. A level that is another one with its colors renamed counts as the same. |
| E0 | Every shipped level stores its par and its move limit, both whole numbers. |
| E2 | Inside a pack, par never drops by more than 2 from one level to the next. |
| E3 | The last level of a pack has the highest par in that pack. |
| E4 | The first level of a pack has par 12 or less, unless the level before it was longer anyway. |
| E5 | Every pack after the tutorial opens with a one-line hint on screen. |

## G. Hard and Super Hard levels

The tags live in `HARD` in `tools/level-rules.js`; the generator writes them into each level (`hard: 1` or `hard: 2`).

| # | Rule | Why |
|---|------|-----|
| G1 | Levels 15, 20 and 25 are Hard and level 30 is Super Hard. Each stores its tag; no other level has one. | The page shows the tag and pays the bonus from it. |
| G2 | A tagged level is the last level of its pack, and none comes before level 13. | It is the longest of its pack (E3), and the early game stays gentle. |
| G3 | A tagged level has at most 3 spare moves. | Hard means little room for mistakes. |
| G4 | Only the last level is Super Hard, and at most a quarter of all levels are tagged. | A tag must stay special. |
| G5 | The first win of a tagged level pays bonus coins (see `BOOSTER_RULES.md`, D10). | |

## F. The checker itself

| # | Rule |
|---|------|
| F1 | Broken level data (a missing list, a platform without a queue, half a seat) is reported as a rule error. The checker never crashes on it. |
| F2 | Every rule has a test that feeds the checker a level breaking exactly that rule and expects it to be rejected. |

## What these rules do not cover

They guarantee a level is fair, finishable and not trivial. They cannot tell whether it is fun.
That still needs people playing it: watch where testers quit, and which levels they replay.
