// Master rules for boosters and the coin economy of Ferris Wheel Sort.
// tools/test.js runs these against boosters.js and proves the checker rejects bad setups.
// The same rules are written out for people in BOOSTER_RULES.md - keep the two in step.
const R = require('./level-rules.js');

const KNOWN = ['undo', 'hint', 'ticket'];        // the boosters the page knows how to play
const LIMITS = {
  count: 3,
  firstUnlock: 3,            // earliest level (1-based) a booster may unlock: after the two tutorial levels
  minApart: 3,               // unlock levels are at least this far apart: one new thing at a time
  minLevelsLeft: 10,         // levels still to play after the last unlock, so the booster gets used
  freeMin: 2, freeMax: 3,    // tutorial samples: one is used by the tutorial, at least one is kept
  priceStep: 5,              // prices are round numbers
  dearestInWins: 2,          // the dearest booster costs at most this many best wins
  ticketSkipWins: 5,         // clearing a level with Tickets alone costs at least this many best wins
};

function reward(cfg, stars) { return cfg.coins.clear + stars * cfg.coins.star; }   // coins for a first win with that many stars
function riders(L) { return L.platforms.reduce((a, p) => a + p.queue.length, 0); }
function isCount(v) { return Number.isInteger(v) && v > 0; }

// Returns { errors: [text], warnings: [text] }. Errors block; warnings are design smells worth a second look.
function checkBoosters(cfg, levels) {
  const e = [], w = [];
  const list = (cfg && cfg.boosters) || [];
  if (!cfg || !cfg.coins || !isCount(cfg.coins.clear) || !isCount(cfg.coins.star)) e.push('coin rewards must be whole numbers above 0');
  if (list.length !== LIMITS.count) e.push('expected ' + LIMITS.count + ' boosters, found ' + list.length);
  const ids = list.map(b => b.id);
  if (!ids.every(id => KNOWN.indexOf(id) !== -1) || new Set(ids).size !== ids.length) e.push('booster ids must be distinct and one of: ' + KNOWN.join(', '));
  if (!list.every(b => b.name && b.icon && b.what && b.intro)) e.push('every booster needs a name, an icon, a short description and tutorial text');
  if (!list.every(b => isCount(b.price) && b.price % LIMITS.priceStep === 0)) e.push('prices must be whole numbers above 0, in steps of ' + LIMITS.priceStep);
  if (!list.every(b => Number.isInteger(b.at) && b.at >= 0 && b.at < levels.length)) e.push('every booster must unlock on a level that exists');
  if (!(cfg && cfg.free >= LIMITS.freeMin && cfg.free <= LIMITS.freeMax && Number.isInteger(cfg.free))) e.push('a tutorial hands out ' + LIMITS.freeMin + '-' + LIMITS.freeMax + ' free boosters');
  if (e.length) return { errors: e, warnings: w };

  // ---- unlocking
  list.forEach((b, i) => {
    const no = b.at + 1;
    if (no < LIMITS.firstUnlock) e.push(b.name + ' unlocks on level ' + no + ', inside the tutorial');
    if (i > 0) {
      const prev = list[i - 1];
      if (b.at <= prev.at) e.push(b.name + ' must unlock later than ' + prev.name);
      else if (b.at - prev.at < LIMITS.minApart) e.push(b.name + ' unlocks too soon after ' + prev.name + ' (needs ' + LIMITS.minApart + ' levels apart)');
      if (b.price <= prev.price) e.push(b.name + ' unlocks after ' + prev.name + ' so it must cost more');
    }
    if (R.isIntro(no)) w.push(b.name + ' unlocks on level ' + no + ', which also opens the "' + R.PACKS[R.packOf(no)].name + '" pack: two new ideas on one level');
  });
  const last = list[list.length - 1];
  if (levels.length - 1 - last.at < LIMITS.minLevelsLeft) e.push('only ' + (levels.length - 1 - last.at) + ' levels are left after ' + last.name + ' unlocks; needs ' + LIMITS.minLevelsLeft);
  const ticket = list.find(b => b.id === 'ticket');
  if (levels[ticket.at].platforms.length < 2) e.push('the Ticket tutorial level needs at least 2 queues, so there is a rider to choose');

  // ---- economy
  const worst = reward(cfg, 1), best = reward(cfg, 3);
  const cheapest = Math.min(...list.map(b => b.price)), dearest = Math.max(...list.map(b => b.price));
  if (cheapest > worst) e.push('the cheapest booster (' + cheapest + ') costs more than a 1-star win pays (' + worst + ')');
  if (dearest > LIMITS.dearestInWins * best) e.push('the dearest booster (' + dearest + ') costs more than ' + LIMITS.dearestInWins + ' best wins (' + LIMITS.dearestInWins * best + ')');
  list.forEach(b => {
    if (b.at * worst < b.price) e.push('a 1-star player cannot afford one ' + b.name + ' when it unlocks');
  });
  for (let i = ticket.at; i < levels.length; i++) {
    const skip = Math.ceil(riders(levels[i]) / 2) * ticket.price;          // at least half the riders need their own Ticket
    if (skip < LIMITS.ticketSkipWins * best) { e.push('level ' + (i + 1) + ' can be cleared with Tickets for about ' + skip + ' coins: too cheap'); break; }
  }
  const lifeBest = levels.length * best, lifeWorst = levels.length * worst;
  if (Math.floor(lifeBest / ticket.price) > levels.length - ticket.at) e.push('all the coins in the game buy more than one Ticket per level after it unlocks');
  const first = list[0];
  if (Math.floor(lifeWorst / first.price) < levels.length - first.at) e.push('a 1-star player cannot afford one ' + first.name + ' per level after it unlocks');
  return { errors: e, warnings: w };
}

module.exports = { KNOWN, LIMITS, reward, riders, checkBoosters };
