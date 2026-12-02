# Ferris Wheel Sort: master booster and economy rules

Every booster, its tutorial and the coin economy must pass these rules. The numbers live in one place,
`boosters.js`. The rules are enforced in code:

- `tools/booster-rules.js` checks `boosters.js` (sections B and D), and `tools/test.js` proves the checker rejects bad setups.
- `tools/test.js` checks the Ticket rule in `logic.js` (section A).
- `tools/browser-checks.js` plays the real page: forced tutorials, coins, shop, saved data (sections A, C, D, E).

If you change a rule here, change it there too. Level rules are in `LEVEL_RULES.md`.

## How to check

```
node web-demo/tools/test.js          # includes the "booster rules" section
node web-demo/tools/economy.js       # who earns what, and what it buys (run after changing prices, rewards or levels)
```

For the page itself, open the game and run `tools/browser-checks.js` from the browser console.

## The three boosters

| Booster | Unlocks at | Price | What it does |
|---------|-----------|-------|--------------|
| Undo | Level 5 | 30 | Takes back the last spin or Ticket and returns the move. Also offered on "Out of moves". |
| Hint | Level 8 | 40 | Lights up the best spin, for one spin. |
| Ticket | Level 12 | 80 | The front rider of a queue you pick boards at once: no matching cabin, no move. |

## A. A booster never breaks a level

| # | Rule | Why |
|---|------|-----|
| A1 | No booster can create a dead end. A Ticket leaves every cabin as it is, so every color still waiting keeps its cabin. Undo returns to a position the player was already in. Hint changes nothing. | Level rule A2 (no dead ends) must hold with boosters too. |
| A2 | A booster never costs a move. Undo returns the move it takes back. | Boosters help; they never punish. |
| A3 | A booster is only spent when it does something: Undo with nothing to undo, a second Hint while one is showing, and a Ticket that was cancelled cost nothing. | No wasted purchases. |
| A4 | Boosters are optional. Every level can be won in par moves without one, and stars are counted on moves used. | Level rules are checked without boosters. |
| A5 | No booster works after the level is won, behind a card, or on the home screen. The only booster offered after losing is Undo on "Out of moves". | One clear state at a time. |

## B. Unlocking

| # | Rule | Why |
|---|------|-----|
| B1 | There are exactly 3 boosters, and each is one the game knows how to play (Undo, Hint, Ticket). | |
| B2 | No booster unlocks during the tutorial (levels 1-2). | The basics come first. |
| B3 | Boosters unlock one at a time, at least 3 levels apart. | One new thing at a time. |
| B4 | The later a booster unlocks, the more it costs. | Stronger help comes later and costs more. |
| B5 | At least 10 levels remain after the last booster unlocks. | It must get used. |
| B6 | The Ticket unlocks on a level with at least 2 queues. | There must be a rider to choose. |
| B7 | A booster stays locked until its tutorial has been shown, in the level and in the shop. A locked booster shows the level that opens it. | No booster is ever used unexplained. |

Warning, not an error: a booster that unlocks on the first level of a pack puts two new ideas on one level.
The checker prints a note when this happens.

## C. Tutorials

| # | Rule | Why |
|---|------|-----|
| C1 | Each booster has its own tutorial, shown once, on the level that unlocks it. | |
| C2 | Tutorials are forced: while a step is waiting, only that step is accepted (spin buttons, wheel taps, keys and other boosters do nothing and the instruction shakes). Home and Restart still work, and Restart starts the tutorial again. | The player must do the thing to learn it. |
| C3 | Levels 1-2 are forced the same way: only the glowing spin button works until the hint says "Your turn". | |
| C4 | A tutorial hands out 2-3 free boosters and uses exactly one, so at least one is kept. | The player owns one to use by choice. |
| C5 | A tutorial never costs a spare move: the Undo tutorial returns its spin, the Hint tutorial's forced spin is a best spin, the Ticket is free. | A forced step must not hurt the result. |
| C6 | Undo: any one spin, then Undo. Hint: Hint, then the spin it shows. Ticket: Ticket, then a rider; it cannot be cancelled. | |

## D. Coin economy

| # | Rule | Why |
|---|------|-----|
| D1 | There is one currency, coins, earned only by winning levels: once for the first win of a level, plus once for each star not earned on that level before. Replaying pays nothing new. | No farming. |
| D2 | Prices are whole numbers in steps of 5; rewards are whole numbers above 0. | Easy to read. |
| D3 | The cheapest booster costs no more than a 1-star first win pays. | Every win buys something. |
| D4 | The dearest booster costs no more than 2 best (3-star) first wins. | Nothing feels out of reach. |
| D5 | When a booster unlocks, a player who only ever got 1 star has already earned its price. | The shop is useful the moment it opens. |
| D6 | Clearing a level with Tickets alone costs at least 5 best wins. | Tickets cannot be used to skip the game. |
| D7 | All the coins in the game buy at most one Ticket per level after it unlocks. | Same reason, over the whole game. |
| D8 | A 1-star player earns enough for one of the first booster per level after it unlocks. | The weakest player is not locked out of help. |
| D9 | A purchase needs enough coins, and coins never go below 0. | |

Balance target (from `tools/economy.js`): an average player earns roughly one cheap booster per failed try;
a skilled player builds a surplus; a struggling player gets about one booster for every few failed tries
and is never blocked, because retrying is free.

## E. On screen and in the save

| # | Rule |
|---|------|
| E1 | The coin balance is always visible: on the home screen and during a level. It updates as soon as coins are earned or spent. Tapping it during a level opens the booster shop, so nobody has to leave a level to buy. |
| E2 | Every booster button shows how many are left. An empty one shows "+" and opens a buy card that states the price and the balance. |
| E3 | Saved coins, stars and boosters are checked on load: broken or hostile values never stop the game from starting. |

## What these rules do not cover

They keep boosters safe, taught, and affordable. They cannot tell whether a price feels right to real
players: watch how many boosters testers buy, and whether coins pile up unused.
