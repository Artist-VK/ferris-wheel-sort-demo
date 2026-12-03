// Master level-design rules for Ferris Wheel Sort.
// The level generator refuses any level that breaks a rule, and tools/test.js re-checks every shipped level.
// The same rules are written out for people in LEVEL_RULES.md - keep the two in step.
const FW = require('../logic.js');

// A pack is a run of levels built around one idea. `from` is the first level (1-based) of the pack.
const PACKS = [
  { from: 1,  name: 'Tutorial' },
  { from: 3,  name: 'Two platforms' },
  { from: 6,  name: 'Next cabins' },
  { from: 7,  name: 'Three platforms' },
  { from: 8,  name: 'Eight cabins' },
  { from: 11, name: 'Four platforms' },
  { from: 16, name: 'Two-seat cabins' },
  { from: 21, name: 'Ten cabins' },
  { from: 26, name: 'Finale' },
];

// Difficulty tags: level number -> 1 (Hard) or 2 (Super Hard). Every other level is normal.
const HARD = { 15: 1, 20: 1, 25: 1, 30: 2 };

const LIMITS = {
  hardFirst: 13,               // no Hard level before this one: the early game stays gentle
  hardMaxSpare: 3,             // a Hard level leaves little room for mistakes
  hardMaxShare: 0.25,          // at most a quarter of the levels carry a tag
  levelCount: 30,
  wheelSizes: [6, 8, 10],      // cabins on the wheel
  colors: 5,                   // color ids 0..4
  capMin: 2, capMax: 4,        // seats per cabin
  maxPlatforms: 4,
  minSlotGap: 2,               // platforms sit at least 2 cabin positions apart, so queues never touch
  maxBottomQueue: 8,           // riders that fit below the wheel on a phone
  maxSideQueue: 5,             // riders that fit beside or above it
  maxNext: 8,
  maxPar: 26,                  // longest level: about a minute of play
  maxSpare: 5,                 // spare moves above the best solution (more than this is too loose to matter)
  introMaxGap: 3,              // the first level of a pack must be gentle
  minGap: 2,                   // every other level must punish thoughtless play a little
  maxParDrop: 2,               // inside a pack the best solution may shrink by at most this from one level to the next
  introMaxPar: 12,             // a pack's first level is short, unless the level before it was longer anyway
};
function minSpare(par) { return Math.max(2, Math.ceil(par * 0.1)); }

function packOf(levelNo) {                      // 1-based level number -> index into PACKS
  let p = 0;
  for (let i = 0; i < PACKS.length; i++) if (levelNo >= PACKS[i].from) p = i;
  return p;
}
function isIntro(levelNo) { return PACKS.some(p => p.from === levelNo); }
function packEnd(p) { return p + 1 < PACKS.length ? PACKS[p + 1].from - 1 : LIMITS.levelCount; }
function hardOf(levelNo, map) { return (map || HARD)[levelNo] || 0; }

// A careless player: always spins the shortest way to the nearest boarding. Returns moves used (Infinity = never finishes).
// When both ways are equally near they take `first` (1 = clockwise, the default; -1 = counter-clockwise).
// The rules look at both habits, so a level cannot pass just because one of them happens to play well.
function greedy(L, first) {
  const s = FW.init(L), order = first === -1 ? [-1, 1] : [1, -1];
  let m = 0;
  while (!FW.won(L, s) && m < 400) {
    let best = null;
    for (let k = 1; k <= L.n && !best; k++) {
      for (const d of order) {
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

// One best-move playthrough. Returns { dirs, nextUsed, nextIdle } or null when the level cannot be won.
// nextIdle lists the NEXT cabins that arrived while no rider of their color was waiting: { k: index in L.next, want: a color that was waiting }.
function bestPath(L) {
  const s = FW.init(L), dirs = [], nextIdle = [];
  let guard = 0;
  while (!FW.won(L, s) && guard++ < 300) {
    const cur = FW.solve(L, s);
    if (cur === -1 || cur === null) return null;
    let moved = false;
    for (const d of [1, -1]) {
      const t = FW.clone(s);
      FW.move(L, t, d);
      if ((FW.won(L, t) ? 0 : FW.solve(L, t)) === cur - 1) {
        const q = s.q.slice();                                   // follow the queues event by event, to see who waits when a NEXT cabin arrives
        let nx = s.nx;
        FW.move(L, s, d).forEach(ev => {
          if (ev.t === 'board') q[ev.p]++;
          else if (ev.t === 'full' && ev.nx > nx) {
            nx = ev.nx;
            const count = {};
            L.platforms.forEach((P, p) => { for (let k = q[p]; k < P.queue.length; k++) count[P.queue[k]] = (count[P.queue[k]] || 0) + 1; });
            if (!count[ev.to]) nextIdle.push({ k: ev.nx - 1, want: Number(Object.keys(count).sort((a, b) => count[b] - count[a])[0]) });
          }
        });
        dirs.push(d); moved = true; break;
      }
    }
    if (!moved) return null;
  }
  return FW.won(L, s) ? { dirs, nextUsed: s.nx, nextIdle } : null;
}

// Every color a waiting rider needs still has a cabin on the wheel. While this holds, the level can always be finished.
function colorsCovered(L, s) {
  for (let p = 0; p < L.platforms.length; p++) {
    const q = L.platforms[p].queue;
    for (let k = s.q[p]; k < q.length; k++) if (s.cab.indexOf(q[k]) === -1 && s.cab.indexOf(q[k] + FW.WILD) === -1) return false;   // a Rainbow cabin gets its color back
  }
  return true;
}

// Walks every position the player can reach and proves each one can still be won.
// Returns { complete, states, dead }. complete=false means the level was too big to walk fully.
function explore(L, maxStates) {
  maxStates = maxStates || 120000;
  const start = FW.init(L);
  FW.resolve(L, start, null);
  const ids = new Map([[FW.key(start), 0]]), list = [start], back = [[]], wonIds = [];
  for (let i = 0; i < list.length; i++) {
    if (FW.won(L, list[i])) { wonIds.push(i); continue; }
    for (const d of [1, -1]) {
      const t = FW.clone(list[i]);
      FW.move(L, t, d);
      t.moves = 0;
      const k = FW.key(t);
      let id = ids.get(k);
      if (id === undefined) {
        if (list.length >= maxStates) return { complete: false, states: list.length, dead: 0 };
        id = list.length; ids.set(k, id); list.push(t); back.push([]);
      }
      back[id].push(i);
    }
  }
  const canWin = new Uint8Array(list.length), stack = wonIds.slice();
  wonIds.forEach(i => { canWin[i] = 1; });
  while (stack.length) {
    const i = stack.pop();
    for (const j of back[i]) if (!canWin[j]) { canWin[j] = 1; stack.push(j); }
  }
  let dead = 0;
  for (let i = 0; i < list.length; i++) if (!canWin[i]) dead++;
  return { complete: true, states: list.length, dead };
}

// Rules a single level must meet. Returns { errors: [text], info: {...} }.
function checkLevel(L, levelNo) {
  const e = [], info = {};
  // shape first: broken data is reported as a rule error, it never crashes the checker
  if (!L || typeof L !== 'object') return { errors: ['level data is missing'], info };
  if (!Array.isArray(L.cabins) || !Array.isArray(L.next) || !Array.isArray(L.platforms) ||
      !L.platforms.every(p => p && typeof p === 'object' && Array.isArray(p.queue))) {
    return { errors: ['level data is malformed: cabins, next, platforms and every queue must be lists'], info };
  }
  const all = L.cabins.concat(L.next, ...L.platforms.map(p => p.queue));
  if (LIMITS.wheelSizes.indexOf(L.n) === -1) e.push('wheel must have 6, 8 or 10 cabins');
  if (L.cabins.length !== L.n) e.push('cabin list must match the wheel size');
  if (!(Number.isInteger(L.cap) && L.cap >= LIMITS.capMin && L.cap <= LIMITS.capMax)) e.push('cabins must seat 2-4 riders');
  if (!all.every(c => Number.isInteger(c) && c >= 0 && c < LIMITS.colors)) e.push('colors must be 0-4');
  if (L.platforms.length < 1 || L.platforms.length > LIMITS.maxPlatforms) e.push('a level has 1-4 platforms');
  if (e.length) return { errors: e, info };

  const slots = L.platforms.map(p => p.slot);
  if (!slots.every(x => Number.isInteger(x) && x >= 0 && x < L.n) || new Set(slots).size !== slots.length) e.push('platform positions must be valid and distinct');
  if (slots.indexOf(0) === -1) e.push('one platform must be at the bottom of the wheel');
  for (let a = 0; a < slots.length; a++) for (let b = a + 1; b < slots.length; b++) {
    const d = Math.abs(slots[a] - slots[b]), ring = Math.min(d, L.n - d);
    if (ring < LIMITS.minSlotGap) e.push('platforms ' + slots[a] + ' and ' + slots[b] + ' are too close together');
  }
  L.platforms.forEach(p => {
    if (!p.queue.length) e.push('platform ' + p.slot + ' has no riders');
    if (p.queue.length > (p.slot === 0 ? LIMITS.maxBottomQueue : LIMITS.maxSideQueue)) e.push('queue at platform ' + p.slot + ' is too long for a phone screen');
    if (!p.queue.every(c => L.cabins.indexOf(c) !== -1)) e.push('a rider at platform ' + p.slot + ' has no cabin of their color at the start');
  });
  if (L.next.length > LIMITS.maxNext) e.push('too many NEXT cabins');
  if (e.length) return { errors: e, info };

  const s0 = FW.init(L), ev0 = [];
  FW.resolve(L, s0, ev0);
  if (ev0.length) e.push('riders board before the first tap');

  const par = FW.solve(L, FW.init(L));
  info.par = par;
  if (par === null) { e.push('too big for the solver'); return { errors: e, info }; }
  if (par === -1) { e.push('cannot be won'); return { errors: e, info }; }
  if (par > LIMITS.maxPar) e.push('best solution is ' + par + ' moves, longer than ' + LIMITS.maxPar);

  const path = bestPath(L);
  if (!path || path.dirs.length !== par) e.push('a best-move playthrough does not finish in par');
  info.nextUsed = path ? path.nextUsed : 0;
  info.nextIdle = path ? path.nextIdle.length : 0;
  if (L.next.length && info.nextUsed === 0) e.push('NEXT cabins are never used in the best solution, so they are just decoration');
  else if (info.nextUsed < L.next.length) e.push((L.next.length - info.nextUsed) + ' NEXT cabins never arrive in the best solution');
  if (info.nextIdle) e.push(info.nextIdle + ' NEXT cabins arrive with no rider of its color waiting');

  // careless play, with either habit when two boardings are equally near
  const cw = greedy(L, 1), ccw = greedy(L, -1), intro = isIntro(levelNo);
  info.greedy = Math.max(cw, ccw);
  info.gapMin = Math.min(cw, ccw) - par; info.gapMax = Math.max(cw, ccw) - par;
  info.gap = intro ? info.gapMax : info.gapMin;       // an opener must be gentle for both habits, any other level must punish both
  if (info.greedy === Infinity) e.push('a careless player can never finish');
  if (levelNo > 2) {                                   // levels 1-2 are the guided tutorial
    if (intro) { if (info.gap > LIMITS.introMaxGap) e.push('first level of a pack is too tricky (careless play wastes ' + info.gap + ' moves)'); }
    else if (info.gap < LIMITS.minGap) e.push('too easy: careless play wastes only ' + info.gap + ' moves');
  }

  const walk = explore(L);
  info.states = walk.states; info.walked = walk.complete;
  if (walk.complete && walk.dead) e.push(walk.dead + ' reachable positions can never be won (dead ends)');
  if (!walk.complete) {                                // too big to walk: test the guarantee behind "no dead ends" instead
    let seed = 777 + levelNo;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let g = 0; g < 200; g++) {
      const s = FW.init(L);
      for (let m = 0; m < 80 && !FW.won(L, s); m++) {
        FW.move(L, s, rnd() < .5 ? 1 : -1);
        if (!colorsCovered(L, s)) { e.push('a waiting rider lost every cabin of their color (dead end)'); g = 1e9; break; }
      }
    }
  }

  if (L.par !== undefined && L.par !== par) e.push('stored par ' + L.par + ' is not the true best ' + par);
  if (L.limit !== undefined) {
    const spare = L.limit - par;
    if (!Number.isInteger(L.limit)) e.push('the move limit must be a whole number');
    if (L.par === undefined) e.push('a level with a move limit must store its par too');
    if (spare < minSpare(par)) e.push('only ' + spare + ' spare moves; needs at least ' + minSpare(par));
    if (spare > LIMITS.maxSpare) e.push(spare + ' spare moves is too loose');
  }
  return { errors: e, info };
}

// Two levels that differ only in which color is which play exactly the same, so they count as copies.
// Colors are renamed in order of first appearance before comparing.
function sameShapeKey(L) {
  const names = {};
  let n = 0;
  const c = x => (names[x] === undefined ? (names[x] = n++) : names[x]);
  return JSON.stringify([L.n, L.cap, L.cabins.map(c), L.platforms.map(p => [p.slot, p.queue.map(c)]), L.next.map(c)]);
}

// Rules about the whole set: count, duplicates, and the difficulty curve inside each pack.
function checkSet(levels, hardMap) {
  const e = [];
  const map = hardMap || HARD, tagged = Object.keys(map).map(Number);
  tagged.forEach(no => {
    if (map[no] !== 1 && map[no] !== 2) e.push('level ' + no + ' has an unknown difficulty tag');
    if (no < LIMITS.hardFirst) e.push('level ' + no + ' is tagged hard, before level ' + LIMITS.hardFirst);
    if (no !== packEnd(packOf(no)) || isIntro(no)) e.push('level ' + no + ' is tagged hard but does not end its pack');
    if (map[no] === 2 && no !== LIMITS.levelCount) e.push('level ' + no + ' is Super Hard but is not the last level');
  });
  if (map[LIMITS.levelCount] !== 2) e.push('the last level must be Super Hard');
  if (tagged.length > LIMITS.hardMaxShare * LIMITS.levelCount) e.push('too many tagged levels (' + tagged.length + ')');
  levels.forEach((L, i) => {
    const h = hardOf(i + 1, map);
    if (!L || typeof L !== 'object') return;
    if ((L.hard || 0) !== h) e.push('level ' + (i + 1) + ' stores the wrong difficulty tag');
    if (h && Number.isInteger(L.par) && Number.isInteger(L.limit) && L.limit - L.par > LIMITS.hardMaxSpare) e.push('level ' + (i + 1) + ' is tagged hard but has ' + (L.limit - L.par) + ' spare moves');
  });
  if (levels.length !== LIMITS.levelCount) e.push('expected ' + LIMITS.levelCount + ' levels, found ' + levels.length);
  const seen = new Map();
  levels.forEach((L, i) => {
    let k;
    try { k = sameShapeKey(L); } catch (err) { e.push('level ' + (i + 1) + ' is malformed'); return; }
    if (seen.has(k)) e.push('level ' + (i + 1) + ' is a copy of level ' + seen.get(k));
    seen.set(k, i + 1);
    // a shipped level carries its par and move limit; without them the page has nothing to count down
    if (!Number.isInteger(L.par) || !Number.isInteger(L.limit)) e.push('level ' + (i + 1) + ' has no stored par and move limit');
  });
  levels.forEach((L, i) => {
    const no = i + 1, p = packOf(no);
    if (no <= 2) return;
    if (isIntro(no)) {
      const prev = levels[i - 1];
      if (L.par > LIMITS.introMaxPar && L.par > prev.par) e.push('level ' + no + ' opens a pack but is longer (' + L.par + ') than both ' + LIMITS.introMaxPar + ' and the level before it');
    } else {
      const prev = levels[i - 1];
      if (L.par < prev.par - LIMITS.maxParDrop) e.push('level ' + no + ' is much shorter (' + L.par + ') than level ' + i + ' (' + prev.par + ') in the same pack');
    }
    if (no === packEnd(p) && PACKS[p].from !== no) {
      for (let j = PACKS[p].from; j < no; j++) if (levels[j - 1].par > L.par) e.push('level ' + no + ' ends its pack but level ' + j + ' is longer');
    }
  });
  return e;
}

module.exports = { PACKS, HARD, LIMITS, minSpare, hardOf, packOf, isIntro, packEnd, greedy, bestPath, colorsCovered, explore, sameShapeKey, checkLevel, checkSet };
