// Coin economy report: plays all levels as three kinds of player and shows what they earn and what it buys.
// Use it when changing boosters.js or the levels.  Run from the project root:  node web-demo/tools/economy.js
// A player is modelled by how often they take the worse spin when the two spins are not equally good.
const FW = require('../logic.js');
const LEVELS = require('../levels.js');
const CFG = require('../boosters.js');
const B = require('./booster-rules.js');

const PLAYERS = [['skilled', 0.04], ['average', 0.10], ['struggling', 0.16]];
const GAMES = 120;                                             // simulated players of each kind
let seed = 2026;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const stars = (L, m) => m <= L.par ? 3 : m <= L.par + Math.ceil((L.limit - L.par) / 2) ? 2 : 1;

// fewest moves left from a position, remembered per level so the report runs in seconds
const memo = LEVELS.map(() => new Map());
function left(i, s) {
  if (FW.won(LEVELS[i], s)) return 0;
  const k = FW.key(s);
  let v = memo[i].get(k);
  if (v === undefined) { v = FW.solve(LEVELS[i], s); memo[i].set(k, v); }
  return v;
}
function attempt(i, err) {                                     // one try at a level
  const L = LEVELS[i], s = FW.init(L);
  while (!FW.won(L, s) && s.moves < L.limit) {
    const a = FW.clone(s), b = FW.clone(s);
    FW.move(L, a, 1); FW.move(L, b, -1);
    const va = left(i, a), vb = left(i, b);
    const good = va === vb ? (rnd() < .5 ? 1 : -1) : va < vb ? 1 : -1;
    FW.move(L, s, va !== vb && rnd() < err ? -good : good);
  }
  return { won: FW.won(L, s), moves: s.moves };
}

const unlock = {};
CFG.boosters.forEach(b => { unlock[b.id] = b.at; });
const pad = (v, n) => String(v).padStart(n);
console.log('Rewards: ' + CFG.coins.clear + ' coins for a first win + ' + CFG.coins.star + ' per star.  Prices: ' +
  CFG.boosters.map(b => b.name + ' ' + b.price + ' (level ' + (b.at + 1) + ')').join(', ') + '.  Free per tutorial: ' + CFG.free +
  '\nHard bonus: +' + CFG.coins.hard + ', Super Hard: +' + CFG.coins.superHard + '.  Continue: +' + CFG.cont.moves + ' moves for ' + CFG.cont.price + ', then +' + CFG.cont.step + ' more each time.\n');
console.log('player       wrong-spin  failed tries  failed tries   stars   coins    coins per     boosters the coins buy');
console.log('             rate        (all levels)  (worst level)  (of 90) earned   failed try    (all ' + CFG.boosters.map(b => b.name).join(' / all ') + ')');
PLAYERS.forEach(([name, err]) => {
  let fails = 0, starSum = 0, coins = 0, failsAfterUndo = 0;
  const perLevel = LEVELS.map(() => 0);
  for (let g = 0; g < GAMES; g++) {
    LEVELS.forEach((L, i) => {
      let a, f = 0;
      do { a = attempt(i, err); if (!a.won) f++; } while (!a.won && f < 200);
      const st = stars(L, a.moves);
      fails += f; perLevel[i] += f; starSum += st; coins += B.reward(CFG, st, L.hard);
      if (i >= CFG.boosters[0].at) failsAfterUndo += f;
    });
  }
  const worst = perLevel.indexOf(Math.max(...perLevel));
  const c = coins / GAMES, fa = failsAfterUndo / GAMES;
  console.log(name.padEnd(13) + pad(Math.round(err * 100) + '%', 6) + pad((fails / GAMES).toFixed(1), 15) + pad((perLevel[worst] / GAMES).toFixed(1) + ' (L' + (worst + 1) + ')', 15) +
    pad((starSum / GAMES).toFixed(0), 9) + pad(Math.round(c), 8) + pad(fa ? Math.round(c / fa) : '-', 11) + '      ' +
    CFG.boosters.map(b => Math.floor(c / b.price)).join(' / '));
});
const res = B.checkBoosters(CFG, LEVELS);
console.log('\nBooster rules: ' + (res.errors.length ? res.errors.join('; ') : 'all pass') + (res.warnings.length ? '\n  note: ' + res.warnings.join('\n  note: ') : ''));
