// Ferris Wheel Sort - pure game rules + solver (shared by the page and the level generator).
//
// Level: { n, cap, cabins:[color], platforms:[{slot, queue:[color]}], next:[color], limit, par }
//   slot 0 is the bottom of the wheel, slots increase clockwise.
// State: { off, cab:[color], cnt:[riders], q:[boarded per platform], nx, moves }
//   cabin i currently sits at slot (i + off) mod n.
//   A cabin color of WILD + c is a Rainbow cabin: it takes riders of any color, and goes back to color c when it is full.
(function (root) {
  var WILD = 5;
  function init(L) {
    return { off: 0, cab: L.cabins.slice(), cnt: L.cabins.map(function () { return 0; }),
             q: L.platforms.map(function () { return 0; }), nx: 0, moves: 0 };
  }
  function clone(s) {
    return { off: s.off, cab: s.cab.slice(), cnt: s.cnt.slice(), q: s.q.slice(), nx: s.nx, moves: s.moves };
  }
  function cabAt(L, s, slot) { return (((slot - s.off) % L.n) + L.n) % L.n; }

  // True when riders of this cabin's color are still waiting and no other cabin has that color.
  function lastNeeded(L, s, c) {
    var col = s.cab[c], i, p, k;
    for (i = 0; i < L.n; i++) if (i !== c && s.cab[i] === col) return false;
    for (p = 0; p < L.platforms.length; p++) {
      var q = L.platforms[p].queue;
      for (k = s.q[p]; k < q.length; k++) if (q[k] === col) return true;
    }
    return false;
  }

  // Board every front rider whose color matches the cabin at their platform.
  // A full cabin leaves; the next color (if any are left) replaces it - unless that would remove
  // the only cabin of a color riders still need. That keeps every level finishable: no dead ends.
  function resolve(L, s, ev) {
    for (var p = 0; p < L.platforms.length; p++) {
      var P = L.platforms[p], c = cabAt(L, s, P.slot);
      while (s.q[p] < P.queue.length && (s.cab[c] >= WILD || P.queue[s.q[p]] === s.cab[c])) {
        var col = P.queue[s.q[p]];
        s.q[p]++; s.cnt[c]++;
        if (ev) ev.push({ t: 'board', p: p, c: c, color: col });
        if (s.cnt[c] >= L.cap) {
          var from = s.cab[c];
          s.cnt[c] = 0;
          if (from >= WILD) s.cab[c] = from - WILD;            // a full Rainbow cabin gets its own color back; NEXT is not used
          else if (L.next && s.nx < L.next.length && !lastNeeded(L, s, c)) s.cab[c] = L.next[s.nx++];
          if (ev) ev.push({ t: 'full', c: c, from: from, to: s.cab[c], nx: s.nx });
        }
      }
    }
  }
  function move(L, s, dir) {
    s.off = (((s.off + dir) % L.n) + L.n) % L.n;
    s.moves++;
    var ev = [];
    resolve(L, s, ev);
    return ev;
  }
  // Ticket booster: the front rider of platform p boards at once - no matching cabin, no move spent.
  // Cabins are untouched, so every color still waiting keeps its cabin and the level stays finishable.
  function ticket(L, s, p) {
    var ev = [], P = L.platforms[p];
    if (!P || s.q[p] >= P.queue.length) return ev;
    ev.push({ t: 'ticket', p: p, color: P.queue[s.q[p]] });
    s.q[p]++;
    resolve(L, s, ev);                                         // the rider behind may match the cabin already there
    return ev;
  }
  // Rainbow booster: the cabin at the bottom platform takes riders of any color until it is full - no move spent.
  // When full it returns to its own color, so the colors on the wheel end up as they were: no dead end.
  function rainbow(L, s) {
    var ev = [], c = cabAt(L, s, 0);
    if (s.cab[c] >= WILD) return ev;                           // already a Rainbow cabin: nothing to do
    ev.push({ t: 'rainbow', c: c, color: s.cab[c] });
    s.cab[c] += WILD;
    resolve(L, s, ev);
    return ev;
  }
  function won(L, s) {
    for (var i = 0; i < s.q.length; i++) if (s.q[i] < L.platforms[i].queue.length) return false;
    return true;
  }
  function key(s) { return s.off + '|' + s.q.join(',') + '|' + s.cnt.join('') + '|' + s.cab.join('') + '|' + s.nx; }

  // Fewest further moves to win from s. -1 = impossible, null = search too big to tell.
  function solve(L, s0, maxNodes) {
    maxNodes = maxNodes || 300000;
    var start = clone(s0);
    if (won(L, start)) return 0;
    var seen = new Set([key(start)]), frontier = [start], depth = 0;
    while (frontier.length) {
      depth++;
      var nextF = [];
      for (var i = 0; i < frontier.length; i++) {
        for (var d = -1; d <= 1; d += 2) {
          var t = clone(frontier[i]);
          t.off = (((t.off + d) % L.n) + L.n) % L.n;
          resolve(L, t, null);
          if (won(L, t)) return depth;
          var k = key(t);
          if (!seen.has(k)) { seen.add(k); nextF.push(t); }
        }
      }
      if (seen.size > maxNodes) return null;
      frontier = nextF;
    }
    return -1;
  }

  var api = { init: init, clone: clone, cabAt: cabAt, resolve: resolve, move: move, ticket: ticket, rainbow: rainbow, WILD: WILD, won: won, solve: solve, key: key, lastNeeded: lastNeeded };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FW = api;
})(this);
