// In-browser edge-case checks for the real page (buttons, cards, storage, restarts, a full 30-level playthrough).
// Use: open the game, then in the browser console run
//   var s = document.createElement('script'); s.src = 'tools/browser-checks.js'; document.head.appendChild(s);
//   runFerrisChecks().then(r => console.log(r.summary, r.failures));
// It temporarily overwrites this browser's saved stats and level, and puts them back when it finishes.
window.runFerrisChecks = async function () {
  var fw = window.__fw, FW = window.FW, LEVELS = window.FW_LEVELS;
  var STORE = 'fw_greybox_stats_v1', LEVEL_KEY = 'fw_greybox_level_v1';
  var passed = 0, failures = [];
  function check(name, ok, detail) { if (ok) passed++; else failures.push(name + (detail ? ' -> ' + detail : '')); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function $(id) { return document.getElementById(id); }
  function cardTitle() { var h = document.querySelector('#card h2'); return $('ov').classList.contains('on') && h ? h.textContent : ''; }
  function best(L, S) {
    var cur = FW.solve(L, S), dirs = [1, -1];
    for (var i = 0; i < 2; i++) { var t = FW.clone(S); FW.move(L, t, dirs[i]); if ((FW.won(L, t) ? 0 : FW.solve(L, t)) === cur - 1) return dirs[i]; }
    return 1;
  }
  function fresh(st) {
    var L = st.L;
    return st.S.moves === 0 && !st.busy && !st.over && st.D.rot === 0 && st.D.nx === 0 &&
      st.D.q.every(function (v) { return v === 0; }) && st.D.cnt.every(function (v) { return v === 0; }) && st.D.cab.join() === L.cabins.join();
  }
  function inSync(st) { return st.D.cab.join() === st.S.cab.join() && st.D.cnt.join() === st.S.cnt.join() && st.D.q.join() === st.S.q.join() && st.D.nx === st.S.nx; }
  async function settle() { var n = 0; while (fw.state.busy && !fw.state.over && n++ < 400) await wait(25); await wait(40); }
  var keepStats = null, keepLevel = null;
  try { keepStats = localStorage.getItem(STORE); keepLevel = localStorage.getItem(LEVEL_KEY); } catch (e) {}

  try {
    // ---- 1. input guards
    fw.speed = 0; fw.load(2);
    fw.play(1); fw.play(1); fw.play(-1);
    await settle();
    check('three taps in the same instant count as one spin', fw.state.S.moves === 1, 'moves=' + fw.state.S.moves);
    fw.load(2); $('bStats').click();
    await fw.play(1); $('bR').click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await settle();
    check('no spin is accepted while the stats card is open', fw.state.S.moves === 0, 'moves=' + fw.state.S.moves);
    $('oClose').click();
    check('closing stats during play returns to the game', !$('ov').classList.contains('on'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); await settle();
    check('right arrow key spins the wheel', fw.state.S.moves === 1 && fw.state.S.off === 1);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })); await settle();
    check('left arrow key spins it back', fw.state.S.moves === 2 && fw.state.S.off === 0);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' })); await settle();
    check('R restarts the level', fresh(fw.state));
    var box = $('svg').getBoundingClientRect();
    $('svg').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: box.left + box.width * .8, clientY: box.top + box.height / 2 })); await settle();
    check('tapping the right side of the wheel spins clockwise', fw.state.S.off === 1);
    $('svg').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: box.left + box.width * .2, clientY: box.top + box.height / 2 })); await settle();
    check('tapping the left side spins counter-clockwise', fw.state.S.off === 0);
    $('bRetry').click();
    check('Restart button gives a fresh level', fresh(fw.state));
    var strip = $('lv').querySelectorAll('button');
    check('level strip lists every level', strip.length === LEVELS.length, strip.length + ' buttons');
    strip[4].click();
    check('a level button opens that level', fw.state.li === 4 && fresh(fw.state));

    // ---- 2. restart or switch level in the middle of an animation (real-speed animations)
    var target = null;                                         // a move that fills a cabin and pulls in a NEXT color
    for (var li = 0; li < LEVELS.length && !target; li++) {
      var L0 = LEVELS[li], s0 = FW.init(L0), pre = [];
      while (!FW.won(L0, s0) && pre.length < 40) {
        var d0 = best(L0, s0), t0 = FW.clone(s0);
        FW.move(L0, t0, d0);
        if (t0.nx > s0.nx) { target = { li: li, pre: pre.slice(), d: d0 }; break; }
        FW.move(L0, s0, d0); pre.push(d0);
      }
    }
    check('found a move that uses a NEXT cabin, to test restarts against', !!target);
    var delays = [0, 15, 60, 140, 260, 420, 650, 900];
    for (var k = 0; target && k < delays.length; k++) {
      fw.speed = 0; fw.load(target.li);
      for (var m = 0; m < target.pre.length; m++) await fw.play(target.pre[m]);
      fw.speed = 1; fw.play(target.d);
      await wait(delays[k]);
      $('bRetry').click();
      await wait(1900);                                        // long enough for any left-over animation step to fire
      check('restart ' + delays[k] + 'ms into a spin leaves a clean level', fresh(fw.state), JSON.stringify({ q: fw.state.D.q, cnt: fw.state.D.cnt, nx: fw.state.D.nx, moves: fw.state.S.moves, busy: fw.state.busy }));
    }
    for (k = 0; target && k < delays.length; k += 2) {
      fw.speed = 0; fw.load(target.li);
      for (m = 0; m < target.pre.length; m++) await fw.play(target.pre[m]);
      fw.speed = 1; fw.play(target.d);
      await wait(delays[k]);
      fw.load(0);
      await wait(1900);
      check('switching level ' + delays[k] + 'ms into a spin shows the new level cleanly', fw.state.li === 0 && fresh(fw.state));
    }
    fw.speed = 0;

    // ---- 3. running out of moves
    fw.load(3);
    var guard = 0;
    while (!fw.state.over && guard++ < 60) await fw.play(guard % 2 ? 1 : -1);
    await wait(40);
    check('wasting every move ends in "Out of moves"', cardTitle() === 'Out of moves' && fw.state.S.moves === fw.state.L.limit, cardTitle());
    var movesAtEnd = fw.state.S.moves;
    await fw.play(1); $('bR').click(); await wait(30);
    check('no spin is accepted after the level has ended', fw.state.S.moves === movesAtEnd);
    $('oRetry').click();
    check('"Try again" gives a fresh level', fresh(fw.state) && !$('ov').classList.contains('on'));

    // ---- 4. winning on the very last allowed move must count as a win
    var lastMove = null;
    for (li = 2; li < LEVELS.length && !lastMove; li++) {
      var L1 = LEVELS[li], spare = L1.limit - L1.par;
      if (spare % 2) continue;
      for (var dd = 1; dd >= -1 && !lastMove; dd -= 2) {
        var a = FW.init(L1), k0 = FW.key(a);
        var e1 = FW.move(L1, a, dd), e2 = FW.move(L1, a, -dd);
        if (!e1.length && !e2.length && FW.key(a) === k0) lastMove = { li: li, d: dd, wiggles: spare / 2 };
      }
    }
    check('found a level where the last move can be the winning one', !!lastMove);
    if (lastMove) {
      fw.load(lastMove.li);
      for (m = 0; m < lastMove.wiggles; m++) { await fw.play(lastMove.d); await fw.play(-lastMove.d); }
      guard = 0;
      while (!fw.state.over && guard++ < 60) await fw.play(best(fw.state.L, fw.state.S));
      await wait(60);
      check('winning on the last allowed move shows the win card, not "Out of moves"',
        fw.state.S.moves === fw.state.L.limit && /clear|done/i.test(cardTitle()), 'moves ' + fw.state.S.moves + '/' + fw.state.L.limit + ' card "' + cardTitle() + '"');
    }

    // ---- 5. full playthrough of all levels through the real page
    var wins = 0, par = 0, sync = 0, nextOk = 0;
    for (li = 0; li < LEVELS.length; li++) {
      if (li === 0) fw.load(0);
      check('level ' + (li + 1) + ' opens fresh', fw.state.li === li && fresh(fw.state));
      guard = 0;
      var okSync = true;
      while (!fw.state.over && guard++ < 80) { await fw.play(best(fw.state.L, fw.state.S)); if (!inSync(fw.state)) okSync = false; }
      await wait(40);
      if (/clear|done/i.test(cardTitle())) wins++;
      if (fw.state.S.moves === fw.state.L.par) par++;
      if (okSync) sync++;
      if (li < LEVELS.length - 1) { if ($('oNext')) { $('oNext').click(); nextOk++; } else fw.load(li + 1); }
    }
    check('all levels can be won through the page', wins === LEVELS.length, wins + ' of ' + LEVELS.length);
    check('each in its fewest possible moves', par === LEVELS.length, par + ' of ' + LEVELS.length);
    check('the picture matched the rules after every move', sync === LEVELS.length, sync + ' of ' + LEVELS.length);
    check('"Next level" worked after every level but the last', nextOk === LEVELS.length - 1, nextOk + '');
    check('the last level shows the "all levels done" card with a stats button', /All \d+ levels done/.test(cardTitle()) && !!$('oStats') && !$('oNext'), cardTitle());

    // ---- 6. cards: stats on top of a result card
    $('oStats').click();
    check('stats open from the final card', !!document.querySelector('#card.stats table'));
    check('stats table has a heading for every column', document.querySelectorAll('#card thead th').length === 6 && document.querySelectorAll('#card tbody tr').length === LEVELS.length);
    $('oClose').click();
    check('closing stats brings the win card back', /All \d+ levels done/.test(cardTitle()) && !!$('oRetry'));
    $('bStats').click(); $('bStats').click(); $('oReset').click(); $('oClose').click();
    check('opening stats twice and resetting still returns to the win card', /All \d+ levels done/.test(cardTitle()), cardTitle());
    $('oRetry').click();
    check('"Replay" restarts the last level', fw.state.li === LEVELS.length - 1 && fresh(fw.state));
    fw.load(0);
    guard = 0;
    while (!fw.state.over && guard++ < 40) await fw.play(best(fw.state.L, fw.state.S));
    $('bStats').click();                                       // stats opened before the win card appears
    await wait(60);
    check('a win that arrives while stats are open does not replace them', !!document.querySelector('#card.stats'));
    $('oClose').click();
    check('...and is shown as soon as stats close', /clear/i.test(cardTitle()) && !!$('oNext'), cardTitle());

    // ---- 7. saved data: broken or hostile values must never stop the game from starting
    async function boot(statsValue, levelValue) {
      try {
        if (statsValue === undefined) localStorage.removeItem(STORE); else localStorage.setItem(STORE, statsValue);
        if (levelValue === undefined) localStorage.removeItem(LEVEL_KEY); else localStorage.setItem(LEVEL_KEY, levelValue);
      } catch (e) {}
      var f = document.createElement('iframe');
      f.style.cssText = 'position:absolute;left:-9999px;width:375px;height:700px';
      f.src = location.pathname + '?check=' + Math.random();
      document.body.appendChild(f);
      await new Promise(function (r) { f.onload = r; });
      await wait(60);
      var w = f.contentWindow, out = { ok: false, li: -1 };
      try {
        out.li = w.__fw.state.li;
        w.__fw.speed = 0;
        await w.__fw.play(1);
        w.document.getElementById('bStats').click();
        out.ok = w.__fw.state.S.moves === 1 && !!w.document.querySelector('#card.stats tbody tr');
      } catch (e) { out.err = String(e); }
      f.remove();
      return out;
    }
    var bad = ['{not json', 'null', '5', '"text"', '[]', '[1,2,3]', '{"0":5}', '{"0":null,"1":"x"}', '{"0":{"starts":"many","wins":null,"best":"x"}}', '{"999":{"starts":1}}', ''];
    for (k = 0; k < bad.length; k++) {
      var r = await boot(bad[k], undefined);
      check('starts and plays with saved stats = ' + (bad[k] || '(empty)'), r.ok, r.err || '');
    }
    var lv = [['7', 7], ['0', 0], [String(LEVELS.length - 1), LEVELS.length - 1], [String(LEVELS.length), 0], ['-1', 0], ['abc', 0], ['', 0], ['2.9', 2], ['1e9', 1]];
    for (k = 0; k < lv.length; k++) {
      r = await boot(undefined, lv[k][0]);
      check('saved level "' + lv[k][0] + '" opens level ' + (lv[k][1] + 1), r.ok && r.li === lv[k][1], 'opened ' + (r.li + 1) + ' ' + (r.err || ''));
    }
    r = await boot(undefined, undefined);
    check('a first-time player starts on level 1', r.ok && r.li === 0);

    // ---- 8. layout
    check('page never scrolls sideways', document.documentElement.scrollWidth <= window.innerWidth);
    var br = $('bR').getBoundingClientRect(), bl = $('bL').getBoundingClientRect();
    check('both spin buttons are fully on screen', bl.left >= 0 && br.right <= window.innerWidth + 1 && br.bottom <= window.innerHeight + 1 && bl.top >= 0, JSON.stringify([bl.left, br.right, br.bottom, innerWidth, innerHeight]));
    check('spin buttons are big enough to tap (48px or more)', br.height >= 48 && br.width >= 48 && bl.width >= 48);
    var sv = $('svg').getBoundingClientRect();
    check('the wheel area has room to draw', sv.width >= 200 && sv.height >= 160, Math.round(sv.width) + 'x' + Math.round(sv.height));
  } catch (err) {
    failures.push('checks stopped early: ' + (err && err.stack || err));
  }

  try {
    if (keepStats === null) localStorage.removeItem(STORE); else localStorage.setItem(STORE, keepStats);
    if (keepLevel === null) localStorage.removeItem(LEVEL_KEY); else localStorage.setItem(LEVEL_KEY, keepLevel);
  } catch (e) {}
  fw.speed = 1;
  return { summary: passed + ' passed, ' + failures.length + ' failed', passed: passed, failures: failures };
};
