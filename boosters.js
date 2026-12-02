// Boosters and the coin economy: the one place to tune them.
// Every value here must pass the rules in BOOSTER_RULES.md, enforced by tools/booster-rules.js (run tools/test.js).
(function (root) {
  var CONFIG = {
    // Coins are only earned by winning levels.
    coins: {
      clear: 20,               // first win of a level
      star: 10                 // each star not earned on that level before
    },
    free: 2,                   // boosters handed out by a booster's tutorial (the tutorial itself uses one)
    // "at" is the level, counted from 0, whose tutorial introduces and unlocks the booster.
    boosters: [
      { id: 'undo', name: 'Undo', icon: '↩️', at: 4, price: 30, what: 'Take back a spin',
        intro: 'Made a wrong spin? Undo takes it back and returns the move.' },
      { id: 'hint', name: 'Hint', icon: '💡', at: 7, price: 40, what: 'Shows best spin',
        intro: 'Not sure which way to turn? Hint lights up the best spin.' },
      { id: 'ticket', name: 'Ticket', icon: '🎟️', at: 11, price: 80, what: 'Boards any rider',
        intro: 'A Ticket boards the front rider of any queue right away. No matching cabin needed, and it costs no move.' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG; else root.FW_BOOST = CONFIG;
})(this);
