// Generates web-demo/levels.js: 10 grey-box levels, each checked by the solver.
// Run from the project root:  node web-demo/tools/gen-levels.js
const fs = require('fs');
const path = require('path');
const FW = require('../logic.js');

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// plats: [slot, queueLength]. opt: wanted range for the fewest moves. easy: pick the gentlest candidate.
const SPECS = [
  // Levels 1-2 are hand-made for the tutorial (spin, match a color, fill a cabin, limited moves).
  { fixed: { n: 6, cap: 3, cabins: [1, 2, 1, 2, 1, 0], platforms: [{ slot: 0, queue: [0, 0, 2, 0] }], next: [] }, slack: 5 },
  { fixed: { n: 6, cap: 3, cabins: [0, 1, 0, 2, 0, 2], platforms: [{ slot: 0, queue: [2, 2, 0, 1, 2, 0] }], next: [] }, slack: 3 },
  { n: 6, k: 3, plats: [[0, 4], [2, 3]],         next: 0, slack: 3, opt: [5, 9] },
  { n: 6, k: 4, plats: [[0, 5], [4, 4]],         next: 0, slack: 3, opt: [7, 12] },
  { n: 6, k: 4, plats: [[0, 6], [3, 5]],         next: 0, slack: 2, opt: [8, 14] },
  { n: 6, k: 4, plats: [[0, 6], [2, 4]],         next: 3, slack: 4, opt: [7, 11],  easy: true },   // first NEXT level: keep it gentle
  { n: 6, k: 4, plats: [[0, 5], [2, 4], [4, 4]], next: 0, slack: 2, opt: [8, 14] },
  { n: 8, k: 5, plats: [[0, 6], [2, 4], [6, 4]], next: 3, slack: 3, opt: [9, 16] },
  { n: 8, k: 5, plats: [[0, 7], [3, 5], [5, 5]], next: 4, slack: 2, opt: [10, 18] },
  { n: 8, k: 5, plats: [[0, 8], [2, 5], [6, 5]], next: 5, slack: 2, opt: [12, 20] },

  // ---- Levels 11-30. gap = how many extra moves a "nearest boarding first" player wastes (higher = trickier).
  // 11-15: four platforms
  { n: 8, k: 4, plats: [[0, 5], [2, 3], [4, 3], [6, 3]], next: 0, slack: 4, opt: [8, 40],  gap: 2, trials: 150 },
  { n: 8, k: 5, plats: [[0, 5], [2, 4], [4, 3], [6, 4]], next: 0, slack: 3, opt: [9, 40],  gap: 3, trials: 150 },
  { n: 8, k: 5, plats: [[0, 6], [2, 4], [4, 4], [6, 4]], next: 3, slack: 3, opt: [10, 40], gap: 4, trials: 150 },
  { n: 8, k: 5, plats: [[0, 6], [2, 4], [4, 4], [6, 4]], next: 4, slack: 3, opt: [10, 40], gap: 5, trials: 150 },
  { n: 8, k: 5, plats: [[0, 7], [2, 5], [4, 4], [6, 5]], next: 5, slack: 2, opt: [11, 40], gap: 6, trials: 150 },
  // 16-20: small cabins (2 seats), so colors change often
  { n: 6, k: 4, cap: 2, plats: [[0, 6], [2, 4]],                 next: 4, slack: 4, opt: [7, 40],  gap: 2, trials: 150 },
  { n: 6, k: 4, cap: 2, plats: [[0, 6], [2, 4], [4, 4]],         next: 5, slack: 3, opt: [8, 40],  gap: 3, trials: 150 },
  { n: 8, k: 5, cap: 2, plats: [[0, 6], [2, 4], [6, 4]],         next: 5, slack: 3, opt: [9, 40],  gap: 4, trials: 150 },
  { n: 8, k: 5, cap: 2, plats: [[0, 7], [2, 5], [6, 5]],         next: 6, slack: 3, opt: [10, 40], gap: 5, trials: 150 },
  { n: 8, k: 5, cap: 2, plats: [[0, 7], [2, 4], [4, 4], [6, 4]], next: 6, slack: 2, opt: [11, 40], gap: 6, trials: 150 },
  // 21-25: the big wheel (10 cabins)
  { n: 10, k: 5, plats: [[0, 6], [3, 4], [7, 4]],         next: 0, slack: 4, opt: [9, 45],  gap: 3, trials: 150 },
  { n: 10, k: 5, plats: [[0, 7], [3, 5], [7, 5]],         next: 3, slack: 3, opt: [10, 45], gap: 4, trials: 150 },
  { n: 10, k: 5, plats: [[0, 7], [3, 5], [7, 5]],         next: 5, slack: 3, opt: [10, 45], gap: 5, trials: 150 },
  { n: 10, k: 5, plats: [[0, 6], [3, 4], [5, 4], [7, 4]], next: 4, slack: 3, opt: [11, 45], gap: 6, trials: 150 },
  { n: 10, k: 5, plats: [[0, 8], [3, 5], [5, 4], [7, 5]], next: 5, slack: 2, opt: [12, 45], gap: 7, trials: 150 },
  // 26-30: finale
  { n: 8,  k: 5, cap: 4, plats: [[0, 8], [2, 5], [6, 5]],         next: 4, slack: 3, opt: [10, 45], gap: 6, trials: 150 },
  { n: 8,  k: 5,         plats: [[0, 8], [2, 5], [4, 5], [6, 5]], next: 6, slack: 2, opt: [12, 45], gap: 7, trials: 150 },
  { n: 10, k: 5, cap: 2, plats: [[0, 7], [3, 5], [7, 5]],         next: 6, slack: 2, opt: [12, 45], gap: 7, trials: 150 },
  { n: 10, k: 5,         plats: [[0, 8], [3, 5], [5, 5], [7, 5]], next: 6, slack: 2, opt: [13, 45], gap: 8, trials: 150 },
  { n: 10, k: 5,         plats: [[0, 8], [3, 5], [5, 5], [7, 5]], next: 8, slack: 2, opt: [14, 45], gap: 9, trials: 150 },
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

// A player who always spins the shortest way to the nearest boarding. Infinity = gets stuck.
function greedy(L) {
  const s = FW.init(L);
  let m = 0;
  while (!FW.won(L, s) && m < 300) {
    let best = null;
    for (let k = 1; k <= L.n && !best; k++) {
      for (const d of [1, -1]) {
        const t = FW.clone(s);
        t.off = (((t.off + d * k) % L.n) + L.n) % L.n;
        const ev = [];
        FW.resolve(L, t, ev);
        if (ev.length) { best = { d, k }; break; }
      }
    }
    if (!best) return Infinity;
    for (let i = 0; i < best.k; i++) FW.move(L, s, best.d);
    m += best.k;
  }
  return FW.won(L, s) ? m : Infinity;
}

const levels = [];
SPECS.forEach((spec, idx) => {
  const r = rng(1000 + idx * 97);
  let best = null;
  if (spec.fixed) {
    const L = spec.fixed, s = FW.init(L), ev = [];
    FW.resolve(L, s, ev);
    if (ev.length) throw new Error('fixed level ' + (idx + 1) + ' boards before the first tap');
    best = { L, opt: FW.solve(L, s), g: greedy(L) };
  }
  for (let trial = 0; !spec.fixed && trial < (spec.trials || 600); trial++) {
    const L = candidate(spec, r);
    const s = FW.init(L), ev = [];
    FW.resolve(L, s, ev);
    if (ev.length) continue;                       // nothing should board before the first tap
    const opt = FW.solve(L, s);
    if (opt === null || opt < spec.opt[0] || opt > spec.opt[1]) continue;
    const g = greedy(L);
    const gap = g === Infinity ? 30 : g - opt;
    const score = spec.easy ? -gap * 100 - opt
                : spec.gap != null ? -Math.abs(gap - spec.gap) * 100 + opt   // aim for a set trickiness
                : gap * 100 + opt;
    if (!best || score > best.score) best = { L, opt, g, score };
  }
  if (!best) throw new Error('no level found for spec ' + (idx + 1));
  best.L.par = best.opt;
  best.L.limit = best.opt + spec.slack;
  levels.push(best.L);
  console.log(`L${idx + 1}: cabins=${best.L.n} platforms=${best.L.platforms.length} next=${best.L.next.length}` +
              ` | best=${best.opt} limit=${best.L.limit} greedy=${best.g}`);
});

const out = '// Generated by tools/gen-levels.js - do not edit by hand.\n(function (root) {\n  var LEVELS = ' +
  JSON.stringify(levels) +
  ";\n  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS; else root.FW_LEVELS = LEVELS;\n})(this);\n";
fs.writeFileSync(path.join(__dirname, '..', 'levels.js'), out);
console.log('wrote levels.js');
