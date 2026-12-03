# Ferris Wheel Sort: master booster and economy rules

Every booster, its tutorial and the coin economy must pass these rules. The numbers live in one place,
`boosters.js`. The rules are enforced in code:

- `tools/booster-rules.js` checks `boosters.js` (sections B, D and F), and `tools/test.js` proves the checker rejects bad setups.
- `tools/test.js` checks the Ticket and Rainbow rules in `logic.js` (section A).
- `tools/browser-checks.js` plays the real page: forced tutorials, coins, shop, Continue, saved data (sections A, C, D, E, F).

If you change a rule here, change it there too. Level rules are in `LEVEL_RULES.md`.

## How to check

```
node web-demo/tools/test.js          # includes the "booster rules" section
node web-demo/tools/economy.js       # who earns what, and what it buys (run after changing prices, rewards or levels)
```

For the page itself, open the game and run `tools/browser-checks.js` from the browser console.

## The four boosters

| Booster | Unlocks at | Price | What it does |
|---------|-----------|-------|--------------|
| Hint | Level 5 | 20 | Lights up the best spin, for one spin. |
| Undo | Level 9 | 30 | Takes back the last spin, Ticket or Rainbow and returns the move. Also offered on "Out of moves". |
| Ticket | Level 12 | 85 | The front rider of a queue you pick boards at once: no matching cabin, no move. |
| Rainbow | Level 15 | 150 | The cabin at the bottom becomes a Rainbow cabin: riders of any color board it until it is full, then it gets its own color back. No move. |

Every reference game sells a helper that adds room (an extra slot, tile or tray). Rainbow is ours: one cabin-full of any color.
Hint is the cheapest and comes first because it only shows a spin; it does not change the level.

## A. A booster never breaks a level

| # | Rule | Why |
|---|------|-----|
| A1 | No booster can create a dead end. A Ticket leaves every cabin as it is, so every color still waiting keeps its cabin. A Rainbow cabin takes every color while it waits and gets its own color back when it is full, without using a NEXT cabin, so the colors on the wheel end up as they were. Undo returns to a position the player was already in. Hint changes nothing. | Level rule A2 (no dead ends) must hold with boosters too. |
| A2 | A booster never costs a move. Undo returns the move it takes back. | Boosters help; they never punish. |
| A3 | A booster is only spent when it does something: Undo with nothing to undo, a second Hint while one is showing, a Ticket that was cancelled, and a Rainbow on a cabin that already is one cost nothing. | No wasted purchases. |
| A4 | Boosters are optional. Every level can be won in par moves without one, and stars are counted on moves used. | Level rules are checked without boosters. |
| A5 | No booster works after the level is won, behind a card, or on the home screen. The only things offered after losing are Undo and Continue (section F) on "Out of moves". | One clear state at a time. |

## B. Unlocking

| # | Rule | Why |
|---|------|-----|
| B1 | There are exactly 4 boosters, and each is one the game knows how to play (Hint, Undo, Ticket, Rainbow). | |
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
| C5 | A tutorial never costs a spare move: the Undo tutorial returns its spin, the Hint tutorial's forced spin is a best spin, the Ticket and the Rainbow are free. | A forced step must not hurt the result. |
| C6 | Hint: Hint, then the spin it shows. Undo: any one spin, then Undo. Ticket: Ticket, then a rider; it cannot be cancelled. Rainbow: Rainbow. | |

## D. Coin economy

| # | Rule | Why |
|---|------|-----|
| D1 | There is one currency, coins, earned only by winning levels: once for the first win of a level, plus once for each star not earned on that level before. Replaying pays nothing new. | No farming. |
| D10 | The first win of a Hard level pays a bonus on top, and a Super Hard level a bigger one (20 and 40). Both are whole numbers above 0. | Hard levels must feel worth it. |
| D2 | Prices are whole numbers in steps of 5; rewards are whole numbers above 0. | Easy to read. |
| D3 | The cheapest booster costs no more than a 1-star first win pays. | Every win buys something. |
| D4 | The dearest booster costs no more than 3 best (3-star) first wins of a normal level. | Nothing feels out of reach. |
| D5 | When a booster unlocks, a player who only ever got 1 star has already earned its price. | The shop is useful the moment it opens. |
| D6 | Clearing a level with Tickets alone, or with Rainbows alone, costs at least 5 best wins. | Boosters cannot be used to skip the game. |
| D7 | All the coins in the game, hard bonuses included, buy at most one Ticket per level after it unlocks. | Same reason, over the whole game. |
| D8 | A 1-star player earns enough for one of the first booster per level after it unlocks. | The weakest player is not locked out of help. |
| D9 | A purchase needs enough coins, and coins never go below 0. | |

Balance target (from `tools/economy.js`): an average player earns roughly one cheap booster per failed try;
a skilled player builds a surplus; a struggling player gets about one booster for every few failed tries
and is never blocked, because retrying is free.

## F. Continue

"Out of moves" offers extra moves for coins. This is the main thing to spend coins on, as in the reference games.

| # | Rule | Why |
|---|------|-----|
| F1 | Continue is offered only on "Out of moves", from level 3 on. It adds 5 moves (the rule allows 3 to 10) and play goes on from where it stopped. | The level is never a dead end, so more moves can always finish it. |
| F2 | The first Continue of a try costs 100 coins: at least 2 best wins. | Failing is not cheap to buy off; a booster used in time costs less. |
| F3 | Each further Continue in the same try costs 100 more (200, 300, ...). A restart resets the price and drops the bought moves. | Retrying stays the better deal. |
| F4 | Prices are whole numbers in steps of 5, and the button is switched off when coins are short. | |
| F5 | Stars are still counted on moves used, so a win after Continue earns 1 star. | Continue finishes a level; it does not buy stars. |

## E. On screen and in the save

| # | Rule |
|---|------|
| E1 | The coin balance is always visible: on the home screen and during a level. It updates as soon as coins are earned or spent. Tapping it during a level opens the booster shop, so nobody has to leave a level to buy. |
| E2 | Every booster button shows how many are left. An empty one shows "+" and opens a buy card that states the price and the balance. |
| E3 | Saved coins, stars and boosters are checked on load: broken or hostile values never stop the game from starting. |
| E4 | Play-test stats (Settings) record for every level: starts, wins, times out of moves, fails before the first win, Continues bought, best moves, time to the first win and the average win time. | 

## What these rules do not cover

They keep boosters safe, taught, and affordable. They cannot tell whether a price feels right to real
players: watch how many boosters testers buy, and whether coins pile up unused.
