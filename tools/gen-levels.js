// Generates web-demo/levels.js: 30 levels, each one built to pass the master rules in level-rules.js.
// Run from the project root:  node web-demo/tools/gen-levels.js
const fs = require('fs');
const path = require('path');
const FW = require('../logic.js');
const R = require('./level-rules.js');

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// plats: [position, riders].  next: the most NEXT cabins the level may have (it keeps only the ones its best solution uses).
// opt: wanted range for the best solution (par).
// gap: how many moves careless play should waste (higher = trickier).  slack: spare moves on top of par.
const SPECS = [
  // 1-2  Tutorial - hand-made (spin, match a color, fill a cabin, limited moves)
  { fixed: { n: 6, cap: 3, cabins: [1, 2, 1, 2, 1, 0], platforms: [{ slot: 0, queue: [0, 0, 2, 0] }], next: [] }, slack: 5 },
  { fixed: { n: 6, cap: 3, cabins: [0, 1, 0, 2, 0, 2], platforms: [{ slot: 0, queue: [2, 2, 0, 1, 2, 0] }], next: [] }, slack: 3 },
  // 3-5  Two platforms
  { n: 6, k: 3, plats: [[0, 4], [2, 3]], next: 0, slack: 3, opt: [5, 8],   gap: 1 },
  { n: 6, k: 4, plats: [[0, 5], [4, 4]], next: 0, slack: 4, opt: [8, 10],  gap: 3 },
  { n: 6, k: 4, plats: [[0, 6], [3, 5]], next: 0, slack: 4, opt: [10, 12], gap: 4 },
  // 6    Next cabins
  { n: 6, k: 4, plats: [[0, 6], [2, 4]], next: 3, slack: 4, opt: [7, 11],  gap: 1 },
  // 7    Three platforms
  { n: 6, k: 4, plats: [[0, 5], [2, 4], [4, 4]], next: 0, slack: 3, opt: [7, 10], gap: 2 },
  // 8-10 Eight cabins
  { n: 8, k: 5, plats: [[0, 6], [2, 4], [6, 4]], next: 3, slack: 4, opt: [9, 12],  gap: 2 },
  { n: 8, k: 5, plats: [[0, 7], [3, 5], [5, 5]], next: 4, slack: 4, opt: [12, 15], gap: 4 },
  { n: 8, k: 5, plats: [[0, 8], [2, 5], [6, 5]], next: 5, slack: 4, opt: [15, 19], gap: 6 },
  // 11-15 Four platforms
  { n: 8, k: 4, plats: [[0, 5], [2, 3], [4, 3], [6, 3]], next: 0, slack: 4, opt: [10, 12], gap: 2 },
  { n: 8, k: 5, plats: [[0, 5], [2, 4], [4, 3], [6, 4]], next: 0, slack: 3, opt: [11, 13], gap: 3 },
  { n: 8, k: 5, plats: [[0, 6], [2, 4], [4, 4], [6, 4]], next: 3, slack: 3, opt: [13, 15], gap: 4 },
  { n: 8, k: 5, plats: [[0, 6], [2, 4], [4, 4], [6, 4]], next: 4, slack: 3, opt: [14, 17], gap: 5 },
  { n: 8, k: 5, plats: [[0, 7], [2, 5], [4, 4], [6, 5]], next: 5, slack: 2, opt: [17, 20], gap: 6 },
  // 16-20 Two-seat cabins (colors change often)
  { n: 6, k: 4, cap: 2, plats: [[0, 6], [2, 4]],                 next: 4, slack: 4, opt: [8, 10],  gap: 2 },
  { n: 6, k: 4, cap: 2, plats: [[0, 6], [2, 4], [4, 4]],         next: 5, slack: 3, opt: [10, 12], gap: 3 },
  { n: 8, k: 5, cap: 2, plats: [[0, 6], [2, 4], [6, 4]],         next: 5, slack: 3, opt: [11, 14], gap: 4 },
  { n: 8, k: 5, cap: 2, plats: [[0, 7], [2, 5], [6, 5]],         next: 6, slack: 3, opt: [13, 16], gap: 5 },
  { n: 8, k: 5, cap: 2, plats: [[0, 7], [2, 4], [4, 4], [6, 4]], next: 6, slack: 2, opt: [16, 19], gap: 6 },
  // 21-25 Ten cabins
  { n: 10, k: 5, plats: [[0, 6], [3, 4], [7, 4]],         next: 0, slack: 4, opt: [12, 15], gap: 2 },
  { n: 10, k: 5, plats: [[0, 7], [3, 5], [7, 5]],         next: 3, slack: 3, opt: [14, 17], gap: 4 },
  { n: 10, k: 5, plats: [[0, 7], [3, 5], [7, 5]],         next: 5, slack: 3, opt: [16, 19], gap: 5 },
  { n: 10, k: 5, plats: [[0, 6], [3, 4], [5, 4], [7, 4]], next: 4, slack: 3, opt: [17, 20], gap: 6 },
  { n: 10, k: 5, plats: [[0, 8], [3, 5], [5, 4], [7, 5]], next: 5, slack: 3, opt: [20, 23], gap: 7 },
  // 26-30 Finale
  { n: 8,  k: 5, cap: 4, plats: [[0, 8], [2, 5], [6, 5]],         next: 4, slack: 3, opt: [15, 18], gap: 3 },
  { n: 8,  k: 5,         plats: [[0, 8], [2, 5], [4, 5], [6, 5]], next: 6, slack: 3, opt: [17, 20], gap: 5 },
  { n: 10, k: 5, cap: 2, plats: [[0, 7], [3, 5], [7, 5]],         next: 6, slack: 3, opt: [18, 21], gap: 6 },
  { n: 10, k: 5,         plats: [[0, 8], [3, 5], [5, 5], [7, 5]], next: 6, slack: 3, opt: [20, 23], gap: 7 },
  { n: 10, k: 5,         plats: [[0, 8], [3, 5], [5, 5], [7, 5]], next: 8, slack: 3, opt: [23, 26], gap: 8 },
];

function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function candidate(spec, r) {
  const cabins = [];
  for (let i = 0; i < spec.n; i++) cabins.push(i < spec.k ? i : Math.floor(r() * spec.k));
  shuffle(cabins, r);
  const pick = () => Math.floor(r() * spec.k);
  return {
    n: spec.n, cap: spec.cap || 3, cabins,
    platforms: spec.plats.map(([slot, len]) => ({ slot, queue: Array.from({ length: len }, pick) })),
    next: Array.from({ length: spec.next }, pick),
  };
}
// NEXT cabins must earn their place: every one arrives in the best solution, and a rider of its color is waiting when it does.
// A random draw rarely manages that, so mend it: recolor a cabin nobody waits for, and drop the ones that never arrive.
function mendNext(L) {
  for (let round = 0; round < 12; round++) {
    const p = R.bestPath(L);
    if (!p) return null;
    if (p.nextIdle.length) { L.next[p.nextIdle[0].k] = p.nextIdle[0].want; continue; }
    if (p.nextUsed < L.next.length) { L.next = L.next.slice(0, p.nextUsed); if (!L.next.length) return null; continue; }
    return L;
  }
  return null;
}
function finish(L, par, slack, no) {
  if (R.hardOf(no)) L.hard = R.hardOf(no);                     // Hard / Super Hard tag (level-rules.js HARD)
  L.par = par;
  L.limit = par + Math.min(R.LIMITS.maxSpare, Math.max(slack, R.minSpare(par)));
  return L;
}

// Levels that are already shipped are kept as long as they still fit their spec and pass every rule,
// so tightening a rule only replaces the levels that break it. Pass --fresh to rebuild all of them.
let shipped = [];
if (process.argv.indexOf('--fresh') === -1) { try { shipped = require('../levels.js'); } catch (e) { shipped = []; } }
function fitsSpec(L, spec) {
  return !!L && L.n === spec.n && L.cap === (spec.cap || 3) && (spec.next ? L.next.length >= 1 && L.next.length <= spec.next : L.next.length === 0) && L.platforms.length === spec.plats.length &&
    spec.plats.every(([slot, len], p) => L.platforms[p].slot === slot && L.platforms[p].queue.length === len) &&
    L.cabins.every(c => c < spec.k) && new Set(L.cabins).size === spec.k;
}

const levels = [];
let kept = 0;
SPECS.forEach((spec, idx) => {
  const no = idx + 1, pack = R.packOf(no), intro = R.isIntro(no), last = no === R.packEnd(pack) && !intro;
  let best = null;
  if (spec.fixed) {
    const res = R.checkLevel(spec.fixed, no);
    if (res.errors.length) throw new Error('level ' + no + ' (hand-made) breaks the rules: ' + res.errors.join('; '));
    best = { L: spec.fixed, info: res.info };
  } else {
    // the difficulty curve inside a pack: never much shorter than the level before, and the last one is the longest
    let lo = spec.opt[0];
    const hi = spec.opt[1];
    if (!intro) lo = Math.max(lo, levels[idx - 1].par - R.LIMITS.maxParDrop);
    if (last) for (let j = R.PACKS[pack].from; j < no; j++) lo = Math.max(lo, levels[j - 1].par);
    if (lo > hi) throw new Error('level ' + no + ': no room in the wanted range ' + spec.opt + ' after the levels before it');
    const old = shipped[idx];
    if (fitsSpec(old, spec)) {
      const L = { n: old.n, cap: old.cap, cabins: old.cabins, platforms: old.platforms, next: old.next };
      const res = R.checkLevel(L, no);
      if (!res.errors.length && res.info.par >= lo && res.info.par <= hi) { best = { L, info: res.info, kept: true }; kept++; }
    }
    const r = rng(1000 + idx * 97);
    for (let trial = 0; !(best && best.kept) && trial < 6000; trial++) {
      const L = candidate(spec, r);
      const s = FW.init(L), ev = [];
      FW.resolve(L, s, ev);
      if (ev.length) continue;                                   // cheap checks first
      const rough = FW.solve(L, s);
      if (rough === null || rough < 1) continue;
      if (spec.next && !mendNext(L)) continue;
      const par = spec.next ? FW.solve(L, s) : rough;
      if (par === null || par < lo || par > hi) continue;
      const res = R.checkLevel(L, no);                           // then every master rule
      if (res.errors.length) continue;
      const score = -Math.abs(res.info.gap - spec.gap) * 100 + par + L.next.length * 3;   // nearest to the wanted trickiness; then longer, with more NEXT cabins
      if (!best || score > best.score) best = { L, info: res.info, score };
      if (res.info.gap === spec.gap && trial > 300) break;
    }
    if (!best) throw new Error('no level found for level ' + no + ' - widen its range');
  }
  levels.push(finish(best.L, best.info.par, spec.slack, no));
  const L = best.L;
  console.log(`L${no} [${R.PACKS[pack].name}] cabins=${L.n} seats=${L.cap} platforms=${L.platforms.length} next=${L.next.length}` +
              ` | par=${L.par} limit=${L.limit}${L.hard ? (L.hard === 2 ? ' SUPER HARD' : ' HARD') : ''} careless=+${best.info.gapMin}..+${best.info.gapMax} nextUsed=${best.info.nextUsed} positions=${best.info.states}${best.info.walked ? '' : '+'}` +
              (spec.fixed ? ' (hand-made)' : best.kept ? ' (kept)' : ' (NEW)'));
});

const setErrors = R.checkSet(levels);
levels.forEach((L, i) => R.checkLevel(L, i + 1).errors.forEach(e => setErrors.push('level ' + (i + 1) + ': ' + e)));
if (setErrors.length) throw new Error('generated set breaks the rules:\n  ' + setErrors.join('\n  '));

const out = '// Generated by tools/gen-levels.js - do not edit by hand.\n(function (root) {\n  var LEVELS = ' +
  JSON.stringify(levels) +
  ";\n  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS; else root.FW_LEVELS = LEVELS;\n})(this);\n";
fs.writeFileSync(path.join(__dirname, '..', 'levels.js'), out);
console.log('wrote levels.js - all master rules pass (' + kept + ' shipped levels kept unchanged)');
