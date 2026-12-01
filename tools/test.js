// Self-test for the demo: rules, solver, every level, and the page script.
// Run from the project root:  node web-demo/tools/test.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const FW = require('../logic.js');
const LEVELS = require('../levels.js');

let passed = 0;
const failures = [];
function check(name, ok, detail) {
  if (ok) passed++; else failures.push(name + (detail ? ' -> ' + detail : ''));
}
function eq(name, got, want) { check(name, JSON.stringify(got) === JSON.stringify(want), 'got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); }
function lvl(o) { return Object.assign({ n: 4, cap: 3, next: [] }, o); }
function spin(L, s, dirs) { let ev = []; for (const d of dirs) ev = FW.move(L, s, d); return ev; }

// ---------------- rules ----------------
{
  // cabin i sits at slot (i + off) mod n; clockwise brings the last cabin to the bottom
  const L = lvl({ cabins: [1, 1, 1, 0], platforms: [{ slot: 0, queue: [0] }] });
  const s = FW.init(L);
  eq('start: nothing boards before a tap', (FW.resolve(L, s, []), s.q), [0]);
  const ev = FW.move(L, s, 1);
  eq('clockwise spin brings the last cabin down and the rider boards', ev.map(e => e.t + e.c), ['board3']);
  check('level is won when every queue is empty', FW.won(L, s));
  eq('a spin costs one move', s.moves, 1);
}
{
  const L = lvl({ cabins: [1, 0, 1, 1], platforms: [{ slot: 0, queue: [0] }] });
  const s = FW.init(L);
  eq('counter-clockwise spin brings cabin 1 down', FW.move(L, s, -1).map(e => e.t + e.c), ['board1']);
}
{
  const L = lvl({ cabins: [1, 2, 2, 2], platforms: [{ slot: 0, queue: [0] }] });
  const s = FW.init(L);
  spin(L, s, [1, 1, 1, 1, -1, -1, -1, -1]);
  eq('wrong colors never board', s.q, [0]);
  eq('eight spins there and back return to the start', s.off, 0);
}
{
  // riders of the same color at the front all board in one go; a full cabin empties
  const L = lvl({ cabins: [1, 1, 1, 0], platforms: [{ slot: 0, queue: [0, 0, 0, 0, 1] }] });
  const s = FW.init(L);
  const ev = FW.move(L, s, 1);
  eq('four same-color riders board in a chain, cabin fills once', ev.map(e => e.t), ['board', 'board', 'board', 'full', 'board']);
  eq('after filling, the cabin holds the one extra rider', s.cnt[3], 1);
  eq('queue advanced past the four riders', s.q, [4]);
}
{
  // two platforms board on the same spin
  const L = lvl({ cabins: [2, 1, 2, 0], platforms: [{ slot: 0, queue: [0] }, { slot: 2, queue: [1] }] });
  const s = FW.init(L);
  const ev = FW.move(L, s, 1);
  eq('one spin can board on two platforms', ev.filter(e => e.t === 'board').length, 2);
  check('and that wins the level', FW.won(L, s));
}
{
  // NEXT: a full cabin takes the next color when its own color is no longer needed
  const L = lvl({ cabins: [1, 1, 1, 0], next: [2], platforms: [{ slot: 0, queue: [0, 0, 0, 2] }] });
  const s = FW.init(L);
  const ev = FW.move(L, s, 1);
  eq('full cabin is replaced by the NEXT color', s.cab[3], 2);
  eq('NEXT list advanced', s.nx, 1);
  check('the new cabin boards the waiting rider right away', FW.won(L, s), JSON.stringify(ev));
}
{
  // NEXT must not remove the only cabin of a color riders still need (this used to cause "Stuck")
  const L = lvl({ cabins: [1, 1, 1, 0], next: [2], platforms: [{ slot: 0, queue: [0, 0, 0, 0] }] });
  const s = FW.init(L);
  FW.move(L, s, 1);
  check('last needed cabin keeps its color', FW.won(L, s) && s.nx === 0, 'cab=' + s.cab + ' nx=' + s.nx);
}
{
  // ...but when another cabin of that color exists, NEXT does apply
  const L = lvl({ cabins: [1, 0, 1, 0], next: [2], platforms: [{ slot: 0, queue: [0, 0, 0, 0] }] });
  const s = FW.init(L);
  FW.move(L, s, 1);
  eq('NEXT applies when a second cabin of the color remains', [s.cab[3], s.nx], [2, 1]);
  check('and the level can still be finished', FW.solve(L, s) > 0);
}
{
  const L = lvl({ cabins: [1, 1, 0, 1], platforms: [{ slot: 0, queue: [0] }] });
  eq('solver: cabin two steps away needs 2 moves', FW.solve(L, FW.init(L)), 2);
  const L2 = lvl({ n: 6, cabins: [1, 1, 1, 1, 0, 1], platforms: [{ slot: 0, queue: [0] }] });
  eq('solver: takes the shorter way round (2, not 4)', FW.solve(L2, FW.init(L2)), 2);
  const s = FW.init(L); spin(L, s, [1, 1]);
  eq('solver: 0 moves left once won', FW.solve(L, s), 0);
  const dead = lvl({ cabins: [1, 1, 1, 1], platforms: [{ slot: 0, queue: [0] }] });
  eq('solver: reports impossible when the color is not on the wheel', FW.solve(dead, FW.init(dead)), -1);
  const c = FW.clone(s); c.cab[0] = 9; c.q[0] = 5;
  check('clone is independent of the original', s.cab[0] !== 9 && s.q[0] !== 5);
}

// ---------------- every level ----------------
function bestPath(L) {
  const s = FW.init(L), dirs = [];
  let guard = 0;
  while (!FW.won(L, s) && guard++ < 200) {
    const cur = FW.solve(L, s);
    let moved = false;
    for (const d of [1, -1]) {
      const t = FW.clone(s);
      FW.move(L, t, d);
      if ((FW.won(L, t) ? 0 : FW.solve(L, t)) === cur - 1) { FW.move(L, s, d); dirs.push(d); moved = true; break; }
    }
    if (!moved) return null;
  }
  return FW.won(L, s) ? dirs : null;
}
let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

check('there are 30 levels', LEVELS.length === 30, 'found ' + LEVELS.length);
LEVELS.forEach((L, i) => {
  const id = 'L' + (i + 1) + ': ';
  const slots = L.platforms.map(p => p.slot);
  check(id + 'cabin count matches n', L.cabins.length === L.n && L.n >= 4);
  check(id + 'colors are 0-4', L.cabins.concat(L.next, ...L.platforms.map(p => p.queue)).every(c => Number.isInteger(c) && c >= 0 && c <= 4));
  check(id + 'seats per cabin is 2-4', L.cap >= 2 && L.cap <= 4);
  check(id + 'platform slots are valid and distinct', slots.every(x => x >= 0 && x < L.n) && new Set(slots).size === slots.length);
  check(id + 'every platform has riders', L.platforms.every(p => p.queue.length > 0));
  check(id + 'queues fit the screen (bottom <= 8, others <= 5)', L.platforms.every(p => p.queue.length <= (p.slot === 0 ? 8 : 5)));
  check(id + 'every rider color starts on the wheel', L.platforms.every(p => p.queue.every(c => L.cabins.includes(c))));
  const s0 = FW.init(L), ev0 = [];
  FW.resolve(L, s0, ev0);
  check(id + 'nothing boards before the first tap', ev0.length === 0);
  const par = FW.solve(L, FW.init(L));
  check(id + 'stored par equals the solver result', par === L.par, 'solver ' + par + ', stored ' + L.par);
  check(id + 'move limit leaves at least 1 spare move', L.limit >= L.par + 1, 'par ' + L.par + ', limit ' + L.limit);
  const pathDirs = bestPath(L);
  check(id + 'a best-move playthrough wins in exactly par moves', !!pathDirs && pathDirs.length === L.par, pathDirs ? 'took ' + pathDirs.length : 'no path');
  let dead = 0;
  for (let g = 0; g < 30; g++) {
    const s = FW.init(L), n = 3 + Math.floor(rnd() * 40);
    for (let m = 0; m < n && !FW.won(L, s); m++) FW.move(L, s, rnd() < .5 ? 1 : -1);
    if (!FW.won(L, s) && FW.solve(L, s) === -1) dead++;
  }
  check(id + 'no dead ends in 30 random games', dead === 0, dead + ' dead ends');
});
for (let i = 2; i < LEVELS.length; i++) {
  if (JSON.stringify(LEVELS[i]) === JSON.stringify(LEVELS[i - 1])) check('L' + (i + 1) + ' differs from the level before', false);
}

// ---------------- the page ----------------
{
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  check('page loads logic.js before levels.js before its own script',
    html.indexOf('<script src="logic.js">') > 0 && html.indexOf('<script src="logic.js">') < html.indexOf('<script src="levels.js">'));
  const inline = html.match(/<script>([\s\S]*?)<\/script>/g) || [];
  check('page has its game script', inline.length === 1);
  try { new vm.Script(inline[0].replace(/^<script>|<\/script>$/g, '')); check('page script parses', true); }
  catch (e) { check('page script parses', false, e.message); }
  for (const id of ['svg', 'hint', 'moves', 'lvl', 'bL', 'bR', 'bRetry', 'bStats', 'lv', 'ov', 'card']) {
    check('page has #' + id, html.includes('id="' + id + '"'));
  }
  check('page does not hard-code the level count', !/All 10 levels/.test(html));
}

console.log(passed + ' checks passed, ' + failures.length + ' failed');
failures.forEach(f => console.log('  FAIL ' + f));
process.exit(failures.length ? 1 : 0);
