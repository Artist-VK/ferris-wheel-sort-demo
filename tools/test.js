// Master self-test: game rules and their edge cases, the solver, the level-design rules
// (including proof that the checker catches bad levels), every shipped level, and the page script.
// Run from the project root:  node web-demo/tools/test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const FW = require('../logic.js');
const LEVELS = require('../levels.js');
const R = require('./level-rules.js');

let passed = 0, section = '';
const failures = [], counts = {};
function check(name, ok, detail) {
  counts[section] = counts[section] || [0, 0];
  if (ok) { passed++; counts[section][0]++; } else { counts[section][1]++; failures.push('[' + section + '] ' + name + (detail ? ' -> ' + detail : '')); }
}
function eq(name, got, want) { check(name, JSON.stringify(got) === JSON.stringify(want), 'got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); }
function lvl(o) { return Object.assign({ n: 4, cap: 3, next: [] }, o); }
function spin(L, s, dirs) { let ev = []; for (const d of dirs) ev = FW.move(L, s, d); return ev; }
function kinds(ev) { return ev.map(e => e.t); }

// =====================================================================================
section = 'rules';
{
  const L = lvl({ cabins: [1, 1, 1, 0], platforms: [{ slot: 0, queue: [0] }] });
  const s = FW.init(L), ev0 = [];
  FW.resolve(L, s, ev0);
  eq('nothing boards before a tap when the bottom cabin is the wrong color', ev0, []);
  eq('clockwise brings the last cabin to the bottom; the rider boards', FW.move(L, s, 1).map(e => e.t + e.c), ['board3']);
  check('the level is won when every queue is empty', FW.won(L, s));
  eq('one spin costs one move', s.moves, 1);
}
{
  const L = lvl({ cabins: [1, 0, 1, 1], platforms: [{ slot: 0, queue: [0] }] });
  const s = FW.init(L);
  eq('counter-clockwise brings cabin 1 to the bottom', FW.move(L, s, -1).map(e => e.t + e.c), ['board1']);
}
{
  const L = lvl({ cabins: [1, 2, 2, 2], platforms: [{ slot: 0, queue: [0] }] });
  const s = FW.init(L);
  spin(L, s, [1, 1, 1, 1, -1, -1, -1, -1]);
  eq('a wrong-color cabin never takes a rider', s.q, [0]);
  eq('four spins one way and four back end where they started', s.off, 0);
  const t = FW.init(L);
  spin(L, t, [-1, -1, -1, -1, -1]);
  eq('spinning backwards past the start wraps round correctly', t.off, 3);
  for (let n = 0; n < 40; n++) FW.move(L, t, 1);
  eq('40 clockwise spins on a 4-cabin wheel is 10 full turns', t.off, 3);
}
{
  const L = lvl({ cabins: [1, 1, 1, 0], platforms: [{ slot: 0, queue: [0, 0, 0, 0, 1] }] });
  const s = FW.init(L);
  eq('same-color riders at the front board in one go; the cabin fills once', kinds(FW.move(L, s, 1)), ['board', 'board', 'board', 'full', 'board']);
  eq('the refilled cabin holds the one extra rider', s.cnt[3], 1);
  eq('the blue rider behind them is still waiting', s.q, [4]);
}
{
  const L = lvl({ cabins: [1, 1, 1, 0], platforms: [{ slot: 0, queue: [0, 0, 0, 0, 0, 0] }] });
  const s = FW.init(L);
  eq('six riders fill a 3-seat cabin twice in one spin', kinds(FW.move(L, s, 1)).filter(k => k === 'full').length, 2);
  eq('and it ends empty', s.cnt[3], 0);
  check('which wins the level', FW.won(L, s));
}
{
  const two = lvl({ cap: 2, cabins: [1, 1, 1, 0], platforms: [{ slot: 0, queue: [0, 0, 0] }] });
  const s2 = FW.init(two);
  eq('a 2-seat cabin fills after two riders', kinds(FW.move(two, s2, 1)), ['board', 'board', 'full', 'board']);
  const four = lvl({ cap: 4, cabins: [1, 1, 1, 0], platforms: [{ slot: 0, queue: [0, 0, 0] }] });
  const s4 = FW.init(four);
  eq('a 4-seat cabin is not full after three riders', kinds(FW.move(four, s4, 1)), ['board', 'board', 'board']);
  eq('it holds all three', s4.cnt[3], 3);
}
{
  const L = lvl({ cabins: [2, 1, 2, 0], platforms: [{ slot: 0, queue: [0] }, { slot: 2, queue: [1] }] });
  const s = FW.init(L);
  eq('one spin can board riders on two platforms', FW.move(L, s, 1).filter(e => e.t === 'board').length, 2);
  check('and that wins the level', FW.won(L, s));
}
{
  const L = lvl({ cabins: [1, 1, 1, 0], next: [2], platforms: [{ slot: 0, queue: [0, 0, 0, 2] }] });
  const s = FW.init(L);
  FW.move(L, s, 1);
  eq('a full cabin comes back in the NEXT color', [s.cab[3], s.nx], [2, 1]);
  check('and the rider waiting for that color boards at once', FW.won(L, s));
}
{
  const L = lvl({ cabins: [1, 1, 1, 0], next: [2], platforms: [{ slot: 0, queue: [0, 0, 0, 0] }] });
  const s = FW.init(L);
  FW.move(L, s, 1);
  check('the only cabin of a color still needed keeps its color (no dead end)', FW.won(L, s) && s.nx === 0, 'cab=' + s.cab + ' nx=' + s.nx);
}
{
  const L = lvl({ cabins: [1, 1, 1, 0], next: [2], platforms: [{ slot: 0, queue: [0, 0, 0] }, { slot: 2, queue: [0] }] });
  const s = FW.init(L);
  FW.move(L, s, 1);
  eq('...also when the rider who still needs it waits at another platform', [s.cab[3], s.nx], [0, 0]);
  check('and that rider can still be boarded', FW.solve(L, s) > 0);
}
{
  const L = lvl({ cabins: [1, 0, 1, 0], next: [2], platforms: [{ slot: 0, queue: [0, 0, 0, 0] }] });
  const s = FW.init(L);
  FW.move(L, s, 1);
  eq('NEXT does apply when a second cabin of that color remains', [s.cab[3], s.nx], [2, 1]);
  check('and the level can still be finished', FW.solve(L, s) > 0);
}
{
  const L = lvl({ cap: 2, cabins: [1, 1, 1, 0], next: [2], platforms: [{ slot: 0, queue: [0, 0, 2, 2, 2, 2] }] });
  const s = FW.init(L);
  FW.move(L, s, 1);
  eq('NEXT colors are used in order and then run out; the cabin keeps its last color', [s.cab[3], s.nx], [2, 1]);
  check('riders keep boarding the same cabin after NEXT ran out', FW.won(L, s));
}
{
  const L = lvl({ n: 6, cabins: [1, 2, 1, 0, 2, 1], next: [1, 2], platforms: [{ slot: 0, queue: [0, 2, 1] }, { slot: 3, queue: [1, 0] }] });
  const before = JSON.stringify(L);
  const a = FW.init(L), b = FW.init(L), moves = [1, -1, -1, 1, 1, 1, -1, 1, 1, -1, -1, -1];
  spin(L, a, moves); spin(L, b, moves);
  eq('the same moves always give the same result', FW.key(a), FW.key(b));
  eq('playing never changes the level data', JSON.stringify(L), before);
  const c = FW.clone(a); c.cab[0] = 9; c.q[0] = 99; c.cnt[1] = 9;
  check('a copied state is independent of the original', a.cab[0] !== 9 && a.q[0] !== 99 && a.cnt[1] !== 9);
  const k0 = FW.key(a); FW.solve(L, a);
  eq('the solver does not change the state it is given', FW.key(a), k0);
}
{
  const L = lvl({ n: 6, cabins: [1, 1, 1, 0, 1, 1], platforms: [{ slot: 0, queue: [0] }] });
  const s = FW.init(L), k0 = FW.key(s);
  FW.move(L, s, 1); FW.move(L, s, -1);
  eq('a spin with no boarding is undone by the opposite spin', FW.key(s), k0);
}
{
  const L = lvl({ cabins: [1, 1, 1, 0], platforms: [{ slot: 0, queue: [2, 1, 0] }, { slot: 2, queue: [] }] });
  const s = FW.init(L);
  eq('Ticket booster: the front rider boards with no cabin of their color, and the rider behind boards the cabin already there', kinds(FW.ticket(L, s, 0)), ['ticket', 'board']);
  eq('a Ticket costs no move', s.moves, 0);
  eq('and leaves the wheel where it was', [s.off, s.q[0], s.cnt[0]], [0, 2, 1]);
  const k0 = FW.key(s);
  eq('a Ticket on an empty queue does nothing', [FW.ticket(L, s, 1), FW.ticket(L, s, 9), FW.key(s)], [[], [], k0]);
  FW.ticket(L, s, 0);
  check('a Ticket on the last rider wins the level', FW.won(L, s));
}

// =====================================================================================
section = 'solver';
{
  const L = lvl({ cabins: [1, 1, 0, 1], platforms: [{ slot: 0, queue: [0] }] });
  eq('a cabin two steps away needs 2 moves', FW.solve(L, FW.init(L)), 2);
  const L2 = lvl({ n: 6, cabins: [1, 1, 1, 1, 0, 1], platforms: [{ slot: 0, queue: [0] }] });
  eq('it takes the shorter way round (2, not 4)', FW.solve(L2, FW.init(L2)), 2);
  const s = FW.init(L); spin(L, s, [1, 1]);
  eq('0 moves left once the level is won', FW.solve(L, s), 0);
  const dead = lvl({ cabins: [1, 1, 1, 1], platforms: [{ slot: 0, queue: [0] }] });
  eq('reports impossible when the color is not on the wheel', FW.solve(dead, FW.init(dead)), -1);
  eq('reports "too big to tell" instead of guessing when its budget is tiny', FW.solve(LEVELS[LEVELS.length - 1], FW.init(LEVELS[LEVELS.length - 1]), 5), null);
  const L3 = lvl({ n: 6, cabins: [2, 0, 2, 1, 2, 2], platforms: [{ slot: 0, queue: [0, 1] }, { slot: 3, queue: [1] }] });
  const brute = (function bf(st, depth) {                     // independent check: plain depth-limited search
    if (FW.won(L3, st)) return 0;
    if (depth === 0) return Infinity;
    let best = Infinity;
    for (const d of [1, -1]) { const t = FW.clone(st); FW.move(L3, t, d); best = Math.min(best, 1 + bf(t, depth - 1)); }
    return best;
  })(FW.init(L3), 8);
  eq('agrees with a brute-force search on a two-platform level', FW.solve(L3, FW.init(L3)), brute);
}

// =====================================================================================
section = 'rule checker';
// The checker is only worth trusting if it rejects bad levels. Each case breaks exactly one rule.
const GOOD = { n: 6, cap: 3, cabins: [1, 2, 1, 2, 1, 0], platforms: [{ slot: 0, queue: [0, 0, 2, 0] }], next: [] };
function bad(change) { const L = JSON.parse(JSON.stringify(GOOD)); change(L); return R.checkLevel(L, 4).errors.join(' | '); }
function rejects(name, change, phrase) { const msg = bad(change); check('rejects: ' + name, msg.indexOf(phrase) !== -1, 'errors were: ' + (msg || 'none')); }
eq('accepts a sound level', R.checkLevel(JSON.parse(JSON.stringify(GOOD)), 1).errors, []);
rejects('a 7-cabin wheel', L => { L.n = 7; L.cabins.push(1); }, '6, 8 or 10');
rejects('cabin list shorter than the wheel', L => { L.cabins.pop(); }, 'match the wheel size');
rejects('5-seat cabins', L => { L.cap = 5; }, 'seat 2-4');
rejects('an unknown color', L => { L.cabins[1] = 7; }, 'colors must be 0-4');
rejects('no platforms', L => { L.platforms = []; }, '1-4 platforms');
rejects('five platforms', L => { L.n = 10; L.cabins = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0]; L.platforms = [0, 2, 4, 6, 8].map(s => ({ slot: s, queue: [1] })); }, '1-4 platforms');
rejects('no platform at the bottom', L => { L.platforms[0].slot = 3; }, 'at the bottom');
rejects('two platforms on the same spot', L => { L.platforms.push({ slot: 0, queue: [2] }); }, 'valid and distinct');
rejects('a platform off the wheel', L => { L.platforms.push({ slot: 6, queue: [2] }); }, 'valid and distinct');
rejects('platforms right next to each other', L => { L.platforms.push({ slot: 1, queue: [1] }); }, 'too close');
rejects('an empty platform', L => { L.platforms.push({ slot: 3, queue: [] }); }, 'no riders');
rejects('a bottom queue of 9', L => { L.platforms[0].queue = [0, 0, 2, 0, 2, 0, 2, 0, 2]; }, 'too long');
rejects('a side queue of 6', L => { L.platforms.push({ slot: 3, queue: [0, 2, 0, 2, 0, 2] }); }, 'too long');
rejects('a rider whose color is not on the wheel', L => { L.platforms[0].queue[1] = 3; }, 'no cabin of their color');
rejects('riders boarding before the first tap', L => { L.platforms[0].queue[0] = 1; }, 'before the first tap');
rejects('nine NEXT cabins', L => { L.next = [0, 1, 2, 0, 1, 2, 0, 1, 2]; }, 'too many NEXT');
rejects('NEXT cabins that the best solution never uses', L => { L.next = [1]; L.platforms[0].queue = [0]; }, 'never used');
rejects('a wrong stored par', L => { L.par = 3; }, 'not the true best');
rejects('too few spare moves', L => { L.par = 5; L.limit = 6; }, 'spare moves; needs');
rejects('too many spare moves', L => { L.par = 5; L.limit = 12; }, 'too loose');
rejects('a level careless play solves just as well (not a pack opener)', L => { L.platforms[0].queue = [0]; }, 'too easy');
{
  const msg = R.checkLevel(JSON.parse(JSON.stringify(LEVELS[9])), 3).errors.join(' | ');   // level 10 pretending to open a pack
  check('rejects: a tricky level placed as a pack opener', msg.indexOf('too tricky') !== -1, msg || 'none');
  eq('spare-move rule: 2 for short levels', [R.minSpare(5), R.minSpare(20)], [2, 2]);
  eq('spare-move rule: 10% of par for long ones', [R.minSpare(21), R.minSpare(26)], [3, 3]);
  eq('pack lookup', [R.packOf(1), R.packOf(5), R.packOf(6), R.packOf(30)], [0, 1, 2, 8]);
  eq('pack openers', [R.isIntro(3), R.isIntro(4), R.isIntro(26)], [true, false, true]);
  eq('pack ends', [R.packEnd(0), R.packEnd(1), R.packEnd(8)], [2, 5, 30]);
  const careless = lvl({ n: 6, cabins: [1, 1, 1, 0, 1, 1], platforms: [{ slot: 0, queue: [0] }] });
  eq('careless player takes the nearest boarding', R.greedy(careless), 3);
  const walk = R.explore(lvl({ cabins: [1, 1, 1, 1], platforms: [{ slot: 0, queue: [0] }] }));
  check('the position walker reports dead ends when a level has them', walk.complete && walk.dead === walk.states && walk.dead > 0, JSON.stringify(walk));
  check('the color guarantee notices a missing cabin', !R.colorsCovered(lvl({ cabins: [1, 1, 1, 1], platforms: [{ slot: 0, queue: [0] }] }), { q: [0], cab: [1, 1, 1, 1] }));
}
{
  const copy = () => JSON.parse(JSON.stringify(LEVELS));
  const has = (errs, phrase) => errs.some(e => e.indexOf(phrase) !== -1);
  let set = copy(); set.pop();
  check('set check rejects a missing level', has(R.checkSet(set), 'expected 30'));
  set = copy(); set[4] = JSON.parse(JSON.stringify(set[3]));
  check('set check rejects a repeated level', has(R.checkSet(set), 'is a copy of level 4'));
  set = copy(); set[12].par = set[11].par - 5;
  check('set check rejects a sudden drop in length inside a pack', has(R.checkSet(set), 'much shorter'));
  set = copy(); set[10].par = 25;
  check('set check rejects a long pack opener', has(R.checkSet(set), 'opens a pack but is longer'));
  set = copy(); set[14].par = set[13].par - 1;
  check('set check rejects a pack whose last level is not its longest', has(R.checkSet(set), 'ends its pack'));
}

// =====================================================================================
section = 'levels';
eq('the shipped set passes every set rule', R.checkSet(LEVELS), []);
let seed = 4242;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
LEVELS.forEach((L, i) => {
  const no = i + 1, id = 'L' + no + ': ';
  const res = R.checkLevel(L, no);
  eq(id + 'passes every master rule', res.errors, []);
  check(id + 'every reachable position was walked and can still be won', res.info.walked === true, res.info.states + ' positions, walked=' + res.info.walked);
  const path = R.bestPath(L);
  check(id + 'a best-move playthrough wins in exactly par moves', !!path && path.dirs.length === L.par);
  // replay that solution move by move, as the page does, and check the bookkeeping on the way
  const s = FW.init(L);
  let boarded = 0, okCounts = true, wonEarly = false;
  const total = L.platforms.reduce((a, p) => a + p.queue.length, 0);
  (path ? path.dirs : []).forEach((d, m) => {
    if (FW.won(L, s)) wonEarly = true;
    boarded += FW.move(L, s, d).filter(e => e.t === 'board').length;
    if (s.cnt.some(c => c < 0 || c >= L.cap)) okCounts = false;
    if (s.q.some((v, p) => v > L.platforms[p].queue.length)) okCounts = false;
  });
  check(id + 'every rider boards exactly once in the solution', boarded === total && FW.won(L, s), boarded + ' of ' + total);
  check(id + 'cabin and queue counters stay in range', okCounts);
  check(id + 'the solution does not win before its last move', !wonEarly);
  check(id + 'the move limit can be reached without winning (out-of-moves is possible)', (function () {
    const t = FW.init(L);
    for (let m = 0; m < L.limit; m++) { FW.move(L, t, m % 2 ? -1 : 1); if (FW.won(L, t)) return false; }
    return true;
  })());
  // long random play must never break the guarantee behind "no dead ends"
  let broke = 0;
  for (let g = 0; g < 60; g++) {
    const t = FW.init(L);
    for (let m = 0; m < 120 && !FW.won(L, t); m++) { FW.move(L, t, rnd() < .5 ? 1 : -1); if (!R.colorsCovered(L, t)) { broke++; break; } }
  }
  check(id + 'no waiting rider ever loses their last cabin in 60 long random games', broke === 0, broke + ' games');
  // the same guarantee must hold when Tickets are mixed in, and the level must still be finishable afterwards
  let brokeT = 0;
  for (let g = 0; g < 20; g++) {
    const t = FW.init(L);
    for (let m = 0; m < 80 && !FW.won(L, t); m++) {
      if (rnd() < .25) {
        const open = L.platforms.map((_, p) => p).filter(p => t.q[p] < L.platforms[p].queue.length);
        FW.ticket(L, t, open[Math.floor(rnd() * open.length)]);
      } else FW.move(L, t, rnd() < .5 ? 1 : -1);
      if (!R.colorsCovered(L, t)) { brokeT++; break; }
    }
    if (!FW.won(L, t) && FW.solve(L, t, 2000000) === -1) brokeT++;
  }
  check(id + 'random play with Ticket boosters never reaches a dead end (20 games)', brokeT === 0, brokeT + ' games');
});

// =====================================================================================
section = 'page';
{
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const a = html.indexOf('<script src="logic.js">'), b = html.indexOf('<script src="levels.js">');
  const inline = html.match(/<script>([\s\S]*?)<\/script>/g) || [];
  check('loads logic.js, then levels.js, then its own script', a > 0 && a < b && inline.length === 1 && b < html.indexOf(inline[0]));
  const js = inline.length ? inline[0].replace(/^<script>|<\/script>$/g, '') : '';
  try { new vm.Script(js); check('script parses', true); } catch (e) { check('script parses', false, e.message); }
  for (const id of ['svg', 'hint', 'moves', 'lvl', 'bL', 'bR', 'bRetry', 'bStats', 'lv', 'ov', 'card', 'boost', 'home', 'bHome', 'hPlay', 'hCoins', 'shop']) check('has #' + id, html.includes('id="' + id + '"'));
  check('does not hard-code the level count', !/All 10 levels|\/ 10\b/.test(html));
  check('old animations stop when a level restarts (run token)', /var my = run/.test(js) && (js.match(/if \(my !== run\) return;/g) || []).length >= 6);
  check('no spin is accepted while a card is open', /ov\.classList\.contains\('on'\)\) return/.test(js));
  check('a win is checked before running out of moves', js.indexOf('if (FW.won(L, S)) return win();') > 0 && js.indexOf('if (FW.won(L, S)) return win();') < js.indexOf("return fail('Out of moves'"));
  check('saved data is validated before use', /typeof stats !== 'object'/.test(js));
  check('storage access is wrapped so private mode cannot break the game', (js.match(/localStorage/g) || []).length === (js.match(/try \{[^}]*localStorage/g) || []).length);
  check('shows a message instead of a blank screen if the game files fail to load', /could not load/.test(js));
  check('the Stuck state is gone', !/Stuck/.test(html));
  check('no spin is accepted behind the home screen', /homeEl\.classList\.contains\('on'\) \|\| ov\.classList\.contains\('on'\)\) return/.test(js));
  const at = (js.match(/id: '(\w+)'[^}]*?at: (\d+)/g) || []).map(m => parseInt(m.match(/at: (\d+)/)[1], 10));
  check('three boosters, each introduced on a later level than the one before, all after the tutorial', at.length === 3 && at[0] > 1 && at[0] < at[1] && at[1] < at[2] && at[2] < LEVELS.length, 'at ' + at.join(', '));
  const hints = (js.match(/var HINTS = \{([\s\S]*?)\};/) || [, ''])[1];
  const keys = (hints.match(/^\s*(\d+):/gm) || []).map(k => parseInt(k, 10) + 1);
  check('every pack after the tutorial opens with a hint', R.PACKS.slice(1).every(p => keys.indexOf(p.from) !== -1), 'hints at levels ' + keys.join(', '));
}

// =====================================================================================
Object.keys(counts).forEach(k => console.log((k + ':').padEnd(14) + counts[k][0] + ' passed' + (counts[k][1] ? ', ' + counts[k][1] + ' FAILED' : '')));
console.log(passed + ' checks passed, ' + failures.length + ' failed');
failures.forEach(f => console.log('  FAIL ' + f));
process.exit(failures.length ? 1 : 0);
