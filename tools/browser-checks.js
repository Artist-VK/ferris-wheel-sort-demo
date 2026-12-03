// In-browser edge-case checks for the real page (buttons, cards, storage, restarts, a full 30-level playthrough).
// Use: open the game, then in the browser console run
//   var s = document.createElement('script'); s.src = 'tools/browser-checks.js'; document.head.appendChild(s);
//   runFerrisChecks().then(r => console.log(r.summary, r.failures));
// It temporarily overwrites this browser's saved stats, level and progress (coins, stars, boosters), and puts them back when it finishes.
window.runFerrisChecks = async function () {
  var fw = window.__fw, FW = window.FW, LEVELS = window.FW_LEVELS;
  var STORE = 'fw_greybox_stats_v1', LEVEL_KEY = 'fw_greybox_level_v1', SAVE = 'fw_save_v1';
  // a player who has finished everything: every level open, no booster tutorial waiting to pop up
  var DONE = { stars: LEVELS.map(function () { return 3; }), tut: { undo: -1, hint: -1, ticket: -1, rainbow: -1 } };
  var CF = window.FW_BOOST, PRICE = {};
  CF.boosters.forEach(function (b) { PRICE[b.id] = b.price; });
  function pay(stars) { return CF.coins.clear + stars * CF.coins.star; }   // coins for a first win
  function restart() { $('bSet').click(); $('oRetry').click(); }       // Restart, Home and Stats live in Settings
  function openStats() { $(($('home').classList.contains('on') ? 'bSetH' : 'bSet')).click(); $('oStats').click(); }
  function toastText() { return $('toast').classList.contains('on') ? $('toast').textContent : ''; }
  function bb(id) { return document.querySelector('#boost button[data-b="' + id + '"]'); }
  function boarded(st) { return st.S.q.reduce(function (a, v) { return a + v; }, 0); }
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
  var keepStats = null, keepLevel = null, keepSave = null;
  try { keepStats = localStorage.getItem(STORE); keepLevel = localStorage.getItem(LEVEL_KEY); keepSave = localStorage.getItem(SAVE); } catch (e) {}

  try {
    // ---- 1. input guards
    fw.setSave(DONE);
    fw.speed = 0; fw.load(2);
    fw.play(1); fw.play(1); fw.play(-1);
    await settle();
    check('three taps in the same instant count as one spin', fw.state.S.moves === 1, 'moves=' + fw.state.S.moves);
    fw.load(2); openStats();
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
    restart();
    check('Restart button gives a fresh level', fresh(fw.state));
    fw.home();
    check('Home opens the home screen', $('home').classList.contains('on'));
    await fw.play(1); $('bR').click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await settle();
    check('no spin is accepted behind the home screen', fw.state.S.moves === 0, 'moves=' + fw.state.S.moves);
    var strip = $('lv').querySelectorAll('button');
    check('the road map lists every level', strip.length === LEVELS.length, strip.length + ' buttons');
    strip[4].click();
    check('a road map button opens that level', fw.state.li === 4 && fresh(fw.state) && !$('home').classList.contains('on'));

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
      restart();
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
    check('stats table has a heading for every column', document.querySelectorAll('#card thead th').length === 9 && document.querySelectorAll('#card tbody tr').length === LEVELS.length);
    $('oClose').click();
    check('closing stats brings the win card back', /All \d+ levels done/.test(cardTitle()) && !!$('oRetry'));
    openStats(); openStats(); $('oReset').click(); $('oClose').click();
    check('opening stats twice and resetting still returns to the win card', /All \d+ levels done/.test(cardTitle()), cardTitle());
    $('oRetry').click();
    check('"Replay" restarts the last level', fw.state.li === LEVELS.length - 1 && fresh(fw.state));
    fw.load(0);
    guard = 0;
    while (!fw.state.over && guard++ < 40) await fw.play(best(fw.state.L, fw.state.S));
    openStats();                                       // stats opened before the win card appears
    await wait(60);
    check('a win that arrives while stats are open does not replace them', !!document.querySelector('#card.stats'));
    $('oClose').click();
    check('...and is shown as soon as stats close', /clear/i.test(cardTitle()) && !!$('oNext'), cardTitle());

    // ---- 6a. settings: Restart, Home, Stats and the vibration switch
    fw.setSave(DONE); fw.load(2);
    await fw.play(1); await settle();
    $('bSet').click();
    check('Settings in a level offers Restart, Home, Stats and Vibration', cardTitle() === 'Settings' && !!$('oRetry') && !!$('oHome') && !!$('oStats') && !!$('oBuzz'));
    await fw.play(1); await settle();
    check('no spin is accepted while Settings is open', fw.state.S.moves === 1);
    $('oClose').click();
    check('closing Settings returns to the level as it was', !cardTitle() && fw.state.S.moves === 1);
    $('bSet').click(); $('oBuzz').click();
    check('the vibration switch turns off and is saved', fw.save.buzz === false && /Off/.test($('oBuzz').textContent) && JSON.parse(localStorage.getItem(SAVE)).buzz === false);
    $('oBuzz').click();
    check('...and back on', fw.save.buzz === true && /On/.test($('oBuzz').textContent));
    $('oRetry').click();
    check('Restart in Settings gives a fresh level', fresh(fw.state) && !cardTitle());
    $('bSet').click(); $('oHome').click();
    check('Home in Settings opens the home screen', $('home').classList.contains('on') && !cardTitle());
    $('bSetH').click();
    check('Settings on the home screen has no Restart or Home', cardTitle() === 'Settings' && !$('oRetry') && !$('oHome') && !!$('oStats'));
    $('oStats').click();
    check('Stats open from Settings', !!document.querySelector('#card.stats table'));
    $('oClose').click();
    check('...and Close returns to the home screen', !cardTitle() && $('home').classList.contains('on'));

    // ---- 6b. coins, the road map lock, and the four boosters with their tutorials
    async function winLevel(waste) {
      for (var w = 0; w < (waste || 0); w++) { await fw.play(1); await fw.play(-1); }
      var g = 0;
      while (!fw.state.over && g++ < 80) await fw.play(best(fw.state.L, fw.state.S));
      await wait(40);
    }
    fw.setSave({});
    fw.load(0);
    check('a new player has no coins and no booster row', fw.save.coins === 0 && !$('boost').classList.contains('on'));
    var wrong = -best(fw.state.L, fw.state.S);
    await fw.play(wrong); $(wrong > 0 ? 'bR' : 'bL').click(); await settle();
    check('a refused tap dims the screen and repeats the instruction', /glowing button/.test(toastText()), toastText());
    var band = $('toast').firstChild.getBoundingClientRect();
    check('the message is one strip across the screen and never takes a tap', band.width >= window.innerWidth - 1 && getComputedStyle($('toast')).pointerEvents === 'none');
    await wait(1750);
    check('the toast leaves by itself', !toastText());
    check('level 1 is a forced tutorial: the other spin button does nothing', fw.state.S.moves === 0 && $(wrong > 0 ? 'bL' : 'bR').classList.contains('glow'), 'moves=' + fw.state.S.moves);
    $(wrong > 0 ? 'bL' : 'bR').click(); await settle();
    check('...and the glowing button spins', fw.state.S.moves === 1);
    await winLevel();
    check('a 3-star first win pays the clear reward plus 3 stars', fw.save.coins === pay(3) && fw.save.stars[0] === 3 && $('card').textContent.indexOf('+' + pay(3) + ' coins') !== -1, fw.save.coins + ' coins');
    var gc = $('gCoins').getBoundingClientRect();
    check('the coin balance is on screen during a level', $('gCoins').textContent.trim() === String(pay(3)) && gc.width > 0 && gc.left >= 0 && gc.right <= window.innerWidth + 1, $('gCoins').textContent);
    $('oRetry').click(); await winLevel();
    check('winning the same level again pays nothing more', fw.save.coins === pay(3), fw.save.coins + ' coins');
    $('oHome').click();
    check('"Home" on the win card opens the home screen with the coin total', $('home').classList.contains('on') && $('hCoins').textContent === String(pay(3)));
    check('Play offers the next new level', /Level 2$/.test($('hPlay').textContent), $('hPlay').textContent);
    strip = $('lv').querySelectorAll('button');
    strip[5].click();
    check('a locked level on the road map does not open', fw.state.li === 0 && $('home').classList.contains('on') && strip[5].classList.contains('lock'));
    check('boosters in the shop are locked until their level', !document.querySelector('#shop button') && /Unlocks at Level 5/.test($('shop').textContent));
    $('hPlay').click();
    check('Play opens level 2', fw.state.li === 1 && fresh(fw.state) && !$('home').classList.contains('on'));
    await fw.play(best(fw.state.L, fw.state.S)); fw.home(); $('hPlay').click();
    check('leaving for Home and coming back keeps the level in hand', fw.state.li === 1 && fw.state.S.moves === 1);

    fw.load(3);
    check('no booster before level 5', !cardTitle() && !$('boost').classList.contains('on'));
    fw.load(4);
    check('level 5 introduces Hint with free ones', cardTitle() === 'New booster: Hint' && fw.save.inv.hint === 2 && $('boost').classList.contains('on'), cardTitle());
    check('the other three boosters show as locked', bb('undo').classList.contains('lock') && bb('ticket').classList.contains('lock') && bb('rainbow').classList.contains('lock'));
    await fw.play(1);
    check('no spin while the booster card is open', fw.state.S.moves === 0);
    $('oClose').click();
    check('the tutorial points at Hint', bb('hint').classList.contains('glow'));
    await fw.play(1); await fw.play(-1);
    check('the Hint tutorial is forced: no spin before Hint is tapped', fw.state.S.moves === 0);
    bb('hint').click();
    var wantDir = best(fw.state.L, fw.state.S), want = wantDir > 0 ? 'bR' : 'bL';
    check('Hint lights up the best spin', fw.hintOn && $(want).classList.contains('glow') && !$(want === 'bR' ? 'bL' : 'bR').classList.contains('glow') && fw.save.inv.hint === 1);
    bb('hint').click();
    check('a second tap while the hint shows does not spend another', fw.save.inv.hint === 1);
    await fw.play(-wantDir);
    check('...and then only the hinted spin is accepted', fw.state.S.moves === 0 && fw.hintOn);
    await fw.play(wantDir);
    check('the hint is gone after one spin', fw.state.S.moves === 1 && !fw.hintOn && !$('bL').classList.contains('glow') && !$('bR').classList.contains('glow'));
    check('the Hint tutorial ends once it has been tried', fw.save.tut.hint === -1);

    fw.load(8);
    check('level 9 introduces Undo with free ones', cardTitle() === 'New booster: Undo' && fw.save.inv.undo === 2, cardTitle());
    $('oClose').click();
    bb('undo').click();
    check('Undo with nothing to undo is not spent, and says why in a toast', fw.save.inv.undo === 2 && /Nothing to undo/.test(toastText()), toastText());
    bb('ticket').click();
    check('a locked booster cannot be used', fw.save.inv.ticket === 0 && !fw.aim);
    await fw.play(1);
    check('a spin clears the toast', !toastText());
    check('after the first spin the tutorial points at Undo', bb('undo').classList.contains('glow'));
    await fw.play(1); await fw.play(-1); $('bL').click(); await settle();
    check('the Undo tutorial is forced: no second spin until Undo is tapped', fw.state.S.moves === 1, 'moves=' + fw.state.S.moves);
    bb('undo').click(); await settle();
    check('Undo takes the spin back and returns the move', fresh(fw.state) && fw.save.inv.undo === 1);
    check('the Undo tutorial ends once it has been tried', fw.save.tut.undo === -1 && !bb('undo').classList.contains('glow'));
    fw.load(8);
    check('the booster card is shown only once', !cardTitle());
    guard = 0;
    while (boarded(fw.state) === 0 && guard++ < 20) await fw.play(best(fw.state.L, fw.state.S));
    var keyBefore = FW.key(fw.state.S); k = boarded(fw.state);
    guard = 0;
    while (boarded(fw.state) === k && guard++ < 20) await fw.play(best(fw.state.L, fw.state.S));
    var movesNow = fw.state.S.moves;
    guard = 0;
    while (fw.state.S.moves > 0 && FW.key(fw.state.S) !== keyBefore && guard++ < 20) { fw.setSave({ tut: { undo: -1 }, inv: { undo: 1 } }); await fw.boost('undo'); await settle(); }
    check('Undo also puts boarded riders back in their queue', FW.key(fw.state.S) === keyBefore && fw.state.S.moves < movesNow && inSync(fw.state));

    fw.setSave({ tut: { undo: -1 }, inv: { undo: 1 } });
    fw.load(3);
    guard = 0;
    while (!fw.state.over && guard++ < 60) await fw.play(guard % 2 ? 1 : -1);
    await wait(40);
    check('"Out of moves" offers Undo when the player has one', cardTitle() === 'Out of moves' && !!$('oUndo'));
    $('oUndo').click(); await settle();
    check('Undo from "Out of moves" returns to the level with one move left', !fw.state.over && !fw.state.busy && fw.state.S.moves === fw.state.L.limit - 1 && fw.save.inv.undo === 0 && !cardTitle());
    bb('undo').click();
    check('an empty booster offers to buy, or says coins are short', /No Undo left/.test(cardTitle()) && !$('oBuy'), cardTitle());
    $('oClose').click();
    fw.setSave({ coins: PRICE.undo + 15, tut: { undo: -1 } });
    bb('undo').click(); $('oBuy').click();
    check('buying a booster in a level takes its price in coins', fw.save.coins === 15 && fw.save.inv.undo === 1 && !cardTitle() && $('gCoins').textContent.trim() === '15');

    // ---- Continue on "Out of moves": extra moves for coins, dearer each time in the same try
    var CT = CF.cont;
    async function runOut() { var g = 0; while (!fw.state.over && g++ < 80) await fw.play(g % 2 ? 1 : -1); await wait(40); }
    fw.setSave({ coins: CT.price - 5, tut: { undo: -1, hint: -1 } });
    fw.load(3); await runOut();
    check('"Out of moves" shows Continue with its price, switched off when coins are short', !!$('oCont') && $('oCont').disabled && $('oCont').textContent.indexOf(String(CT.price)) !== -1, $('oCont') ? $('oCont').textContent : 'no button');
    $('oCont').click();
    check('...and it cannot be bought without the coins', fw.state.over && fw.save.coins === CT.price - 5);
    fw.setSave({ coins: 2 * CT.price + CT.step + 7, tut: { undo: -1, hint: -1 } });
    fw.load(3); await runOut();
    $('oCont').click();
    check('Continue takes its price and adds its moves', !fw.state.over && !fw.state.busy && !cardTitle() && fw.save.coins === CT.price + CT.step + 7 && fw.bonusMoves === CT.moves &&
      $('moves').querySelector('b').textContent === String(CT.moves) && $('gCoins').textContent.trim() === String(CT.price + CT.step + 7));
    await runOut();
    check('the bought moves can be played, and then the level ends again', cardTitle() === 'Out of moves' && fw.state.S.moves === fw.state.L.limit + CT.moves, cardTitle() + ' ' + fw.state.S.moves);
    check('a second Continue in the same try costs more', $('oCont').textContent.indexOf(String(CT.price + CT.step)) !== -1 && !$('oCont').disabled, $('oCont').textContent);
    $('oCont').click();
    check('...and takes the higher price', fw.save.coins === 7 && fw.bonusMoves === 2 * CT.moves);
    restart();
    check('a restart drops the bought moves', fresh(fw.state) && fw.bonusMoves === 0 && $('moves').querySelector('b').textContent === String(fw.state.L.limit));
    fw.setSave({ coins: 9999, tut: { undo: -1, hint: -1 } });
    fw.load(3); await runOut(); $('oCont').click();
    guard = 0;
    while (guard++ < 150 && !/clear/i.test(cardTitle())) {         // play well from here, buying again whenever the moves run out
      if (!fw.state.over) { await fw.play(best(fw.state.L, fw.state.S)); continue; }
      await wait(40);
      if ($('oCont')) $('oCont').click(); else break;
    }
    check('a win after Continue counts, with 1 star', /clear/i.test(cardTitle()) && fw.save.stars[3] === 1 && fw.state.S.moves > fw.state.L.limit, cardTitle());
    var st3 = JSON.parse(localStorage.getItem(STORE))[3];
    check('the stats record continues, fails before the first win and win time', st3.continues >= 2 && typeof st3.failsToWin === 'number' && st3.failsToWin >= 1 && st3.timedWins >= 1 && typeof st3.winSec === 'number', JSON.stringify(st3));
    fw.setSave({ coins: 9999 });
    fw.load(1);
    for (m = 0; m < 3; m++) await fw.play(best(fw.state.L, fw.state.S));   // the guided part of level 2
    await runOut();
    check('the tutorial levels never offer Continue', cardTitle() === 'Out of moves' && !$('oCont'), cardTitle());

    fw.setSave({ tut: { undo: -1, hint: -1 } });
    fw.load(11);
    check('level 12 introduces Ticket', cardTitle() === 'New booster: Ticket' && fw.save.inv.ticket === 2, cardTitle());
    $('oClose').click();
    await fw.play(1); await fw.play(-1);
    check('the Ticket tutorial is forced: no spin before Ticket is tapped', fw.state.S.moves === 0);
    bb('ticket').click();
    check('tapping Ticket asks which rider, without spending it yet', fw.aim && fw.save.inv.ticket === 2);
    bb('ticket').click(); await fw.play(1);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    check('...and in the tutorial it cannot be cancelled or skipped', fw.aim && fw.state.S.moves === 0);
    var front = (function () {                                 // the front rider of the bottom queue, in screen pixels
      var pt = $('svg').createSVGPoint(); pt.x = 240; pt.y = 300 + 105 + 57;
      return pt.matrixTransform($('svg').getScreenCTM());
    })();
    $('svg').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: front.x, clientY: front.y })); await settle();
    check('tapping a queue boards its front rider for no move', fw.state.S.q[0] >= 1 && fw.state.S.moves === 0 && fw.state.S.off === 0 && fw.save.inv.ticket === 1 && !fw.aim && inSync(fw.state), JSON.stringify(fw.state.S.q));
    check('the Ticket tutorial ends once it has been tried', fw.save.tut.ticket === -1);
    bb('ticket').click();
    var aimed = fw.aim;
    bb('ticket').click();
    check('outside the tutorial, tapping Ticket again cancels', aimed && !fw.aim && fw.save.inv.ticket === 1);
    fw.setSave({ tut: { undo: -1, hint: -1, ticket: -1 }, inv: { ticket: 60 } });
    fw.load(11);
    guard = 0;
    while (!fw.state.over && guard++ < 60) {
      bb('ticket').click();
      await fw.ticket(fw.state.S.q.findIndex(function (v, p) { return v < fw.state.L.platforms[p].queue.length; }));
    }
    await wait(40);
    check('Tickets alone can clear a level, and that counts as a win', /clear/i.test(cardTitle()) && fw.state.S.moves === 0 && inSync(fw.state), cardTitle());

    // ---- Rainbow: the bottom cabin takes any color until it is full
    fw.setSave({ tut: { undo: -1, hint: -1, ticket: -1 } });
    fw.load(14);
    check('level 15 introduces Rainbow', cardTitle() === 'New booster: Rainbow' && fw.save.inv.rainbow === 2, cardTitle());
    $('oClose').click();
    check('level 15 is marked Hard on the HUD', $('lvl').classList.contains('hard') && /HARD/.test($('lvl').textContent) && /Hard level/.test($('hint').textContent), $('lvl').textContent);
    await fw.play(1); await fw.play(-1);
    check('the Rainbow tutorial is forced: no spin before Rainbow is tapped', fw.state.S.moves === 0 && bb('rainbow').classList.contains('glow'));
    var cap = fw.state.L.cap, q0 = fw.state.L.platforms[0].queue.length;
    bb('rainbow').click(); await settle();
    check('Rainbow boards a cabin-full from the bottom queue for no move', fw.state.S.q[0] >= Math.min(cap, q0) && fw.state.S.moves === 0 && fw.state.S.off === 0 && fw.save.inv.rainbow === 1 && inSync(fw.state), JSON.stringify(fw.state.S.q));
    check('the full Rainbow cabin has its own color back', fw.state.S.cab.every(function (v) { return v < FW.WILD; }) && fw.state.S.cab.slice().sort().join() === fw.state.L.cabins.slice().sort().join());
    check('the Rainbow tutorial ends once it has been tried', fw.save.tut.rainbow === -1);
    fw.setSave({ tut: DONE.tut, inv: { undo: 1, rainbow: 1 } });
    await fw.boost('undo'); await settle();
    check('Undo takes a Rainbow back', fresh(fw.state) && fw.save.inv.undo === 0);
    fw.setSave({ tut: DONE.tut, inv: { ticket: 20, rainbow: 2 } });
    fw.load(15);                                               // empty the bottom queue with Tickets, so a Rainbow has nobody to take yet
    guard = 0;
    while (fw.state.S.q[0] < fw.state.L.platforms[0].queue.length && guard++ < 20) { bb('ticket').click(); await fw.ticket(0); }
    await settle();
    bb('rainbow').click(); await settle();
    guard = 0;                                                 // the picture is drawn once per frame, and a background tab draws slowly
    while (!document.querySelector('#svg rect[fill="url(#rb)"]') && guard++ < 60) await wait(50);
    check('with nobody to take, the cabin waits as a Rainbow cabin', !fw.state.over && fw.state.S.cab.filter(function (v) { return v >= FW.WILD; }).length === 1 && fw.save.inv.rainbow === 1 && inSync(fw.state) &&
      document.querySelector('#svg rect[fill="url(#rb)"]') !== null, JSON.stringify(fw.state.S.cab));
    bb('rainbow').click(); await settle();
    check('a second Rainbow on a cabin that is already one is not spent, and says why', fw.save.inv.rainbow === 1 && /already a Rainbow/.test(toastText()), toastText());
    k = boarded(fw.state); guard = 0;
    while (boarded(fw.state) === k && guard++ < 12) await fw.play(1);
    var cabNow = fw.state.S.cab.slice(); guard = 0;
    while (fw.state.S.cab.some(function (v) { return v >= FW.WILD; }) && !fw.state.over && guard++ < 40) await fw.play(1);
    check('carried round, the Rainbow cabin takes riders at other platforms and the picture keeps up', boarded(fw.state) > k && inSync(fw.state), JSON.stringify(cabNow));

    // ---- Hard and Super Hard levels: tag, road map, bonus coins
    fw.setSave({ tut: DONE.tut });
    fw.load(14); await winLevel();
    check('the first win of a Hard level pays its bonus', fw.save.coins === pay(3) + CF.coins.hard && /Hard level bonus/.test($('card').textContent), fw.save.coins + ' coins');
    $('oRetry').click(); await winLevel();
    check('...once only', fw.save.coins === pay(3) + CF.coins.hard);
    fw.load(LEVELS.length - 1); await winLevel();
    check('the last level is Super Hard and pays the bigger bonus', $('lvl').classList.contains('super') && fw.save.coins === 2 * pay(3) + CF.coins.hard + CF.coins.superHard, fw.save.coins + ' coins');
    fw.setSave(DONE); fw.home();
    strip = $('lv').querySelectorAll('button');
    check('the road map marks Hard and Super Hard levels', strip[14].classList.contains('hard') && strip[19].classList.contains('hard') && strip[29].classList.contains('super') && !strip[13].classList.contains('hard'));
    fw.load(3);
    check('a normal level carries no tag', !$('lvl').classList.contains('hard') && !/HARD/.test($('lvl').textContent));

    fw.setSave({ coins: PRICE.undo + PRICE.hint + 5, tut: { undo: -1, hint: -1 } });
    fw.load(8);
    bb('ticket').click();
    check('a locked booster says when it unlocks, in a toast', /Ticket unlocks at Level 12/.test(toastText()) && !fw.aim, toastText());
    $('gCoins').click();
    check('tapping the coins in a level opens the booster shop', cardTitle() === 'Boosters' && document.querySelectorAll('#card [data-buy]').length === 2);
    document.querySelector('#card [data-buy="hint"]').click();
    check('buying there adds the booster and updates every coin display', fw.save.inv.hint === 1 && fw.save.coins === PRICE.undo + 5 && $('gCoins').textContent.trim() === String(PRICE.undo + 5) &&
      document.querySelector('#card .coins').textContent.trim() === String(PRICE.undo + 5) && bb('hint').querySelector('.n').textContent === '1');
    document.querySelector('#card [data-buy="undo"]').click();
    check('...and Buy switches off when coins run short', fw.save.coins === 5 && document.querySelector('#card [data-buy="undo"]').disabled && document.querySelector('#card [data-buy="hint"]').disabled);
    $('oClose').click();
    check('closing the shop returns to the level untouched', !cardTitle() && fresh(fw.state));

    if (lastMove) {
      fw.setSave({ tut: DONE.tut });
      fw.load(lastMove.li);
      for (m = 0; m < lastMove.wiggles; m++) { await fw.play(lastMove.d); await fw.play(-lastMove.d); }
      await winLevel();
      check('a win on the last move earns 1 star: the clear reward plus one star', fw.save.stars[lastMove.li] === 1 && fw.save.coins === pay(1), JSON.stringify([fw.save.stars[lastMove.li], fw.save.coins]));
      $('oRetry').click(); await winLevel();
      check('a better replay pays only for the new stars', fw.save.stars[lastMove.li] === 3 && fw.save.coins === pay(3), JSON.stringify([fw.save.stars[lastMove.li], fw.save.coins]));
    }

    fw.setSave({ coins: 3 * PRICE.undo + 10, stars: [3, 3, 3, 3], tut: { undo: -1 } });
    fw.home();
    var shopBtns = document.querySelectorAll('#shop button');
    check('the shop sells only unlocked boosters', shopBtns.length === 1 && shopBtns[0].getAttribute('data-buy') === 'undo');
    shopBtns[0].click();
    check('buying on the home screen takes coins and adds the booster', fw.save.coins === 2 * PRICE.undo + 10 && fw.save.inv.undo === 1 && $('hCoins').textContent === String(2 * PRICE.undo + 10));
    document.querySelector('#shop button').click(); document.querySelector('#shop button').click();
    check('the Buy button switches off when coins run short', fw.save.coins === 10 && fw.save.inv.undo === 3 && document.querySelector('#shop button').disabled);
    document.querySelector('#shop button').click();
    check('...and nothing can be bought without enough coins', fw.save.coins === 10 && fw.save.inv.undo === 3);
    var hb = $('home').getBoundingClientRect(), pb = $('hPlay').getBoundingClientRect();
    check('the home screen fits the screen, Play button included', pb.bottom <= window.innerHeight + 1 && pb.width >= 48 && $('home').scrollWidth <= Math.ceil(hb.width) + 1);
    fw.setSave(DONE);
    fw.load(0);

    // ---- 7. saved data: broken or hostile values must never stop the game from starting
    async function boot(statsValue, levelValue, saveValue) {
      try {
        if (statsValue === undefined) localStorage.removeItem(STORE); else localStorage.setItem(STORE, statsValue);
        if (levelValue === undefined) localStorage.removeItem(LEVEL_KEY); else localStorage.setItem(LEVEL_KEY, levelValue);
        if (saveValue === undefined) localStorage.removeItem(SAVE); else localStorage.setItem(SAVE, saveValue);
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
        out.home = w.document.getElementById('home').classList.contains('on');
        w.__fw.speed = 0;
        w.document.getElementById('hPlay').click();            // the game opens on the home screen
        out.li2 = w.__fw.state.li;
        if (w.document.getElementById('oClose')) w.document.getElementById('oClose').click();   // a booster card, if this level introduces one
        var glow = w.document.querySelector('#boost button.glow');                              // ...and its forced tutorial: tap the booster first
        if (glow) glow.click();
        await w.__fw.play(best(w.__fw.state.L, w.__fw.state.S));   // levels 1-2 are a forced tutorial: only the best spin counts
        w.document.getElementById('bSet').click(); w.document.getElementById('oStats').click();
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
    check('a first-time player starts on the home screen, and Play opens level 1', r.ok && r.home && r.li === 0 && r.li2 === 0);
    var badSave = ['{not json', 'null', '5', '"text"', '[]', '', '{"coins":"x","stars":5,"inv":null,"tut":"a"}',
      '{"coins":-5,"stars":[9,"a",null],"inv":{"undo":-3,"hint":1e99},"tut":{"undo":999,"hint":-7,"ticket":2.5}}'];
    for (k = 0; k < badSave.length; k++) {
      r = await boot(undefined, undefined, badSave[k]);
      check('starts and plays with saved progress = ' + (badSave[k] || '(empty)'), r.ok && r.home, r.err || '');
    }
    r = await boot('{"0":{"wins":1},"1":{"wins":2},"2":{"wins":1}}', '1');
    check('levels won before coins existed stay open: Play goes on to level 4', r.ok && r.li === 1 && r.li2 === 3, 'li ' + r.li + ' -> ' + r.li2);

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
    var old = null;
    try { old = JSON.parse(keepSave); } catch (e2) {}
    fw.setSave(old || {});
    if (keepSave === null) localStorage.removeItem(SAVE);
  } catch (e) {}
  fw.speed = 1;
  return { summary: passed + ' passed, ' + failures.length + ' failed', passed: passed, failures: failures };
};
