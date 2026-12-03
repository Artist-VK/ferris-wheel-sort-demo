// Boosters and the coin economy: the one place to tune them.
// Every value here must pass the rules in BOOSTER_RULES.md, enforced by tools/booster-rules.js (run tools/test.js).
(function (root) {
  var CONFIG = {
    // Coins are only earned by winning levels.
    coins: {
      clear: 20,               // first win of a level
      star: 10,                // each star not earned on that level before
      hard: 20,                // extra for the first win of a Hard level
      superHard: 40            // extra for the first win of a Super Hard level
    },
    // Continue: offered on "Out of moves". Adds moves for coins; each further one in the same try costs "step" more.
    cont: { moves: 5, price: 100, step: 100 },
    free: 2,                   // boosters handed out by a booster's tutorial (the tutorial itself uses one)
    // "at" is the level, counted from 0, whose tutorial introduces and unlocks the booster.
    boosters: [
      { id: 'hint', name: 'Hint', icon: '💡', at: 4, price: 20, what: 'Shows best spin',
        intro: 'Not sure which way to turn? Hint lights up the best spin.' },
      { id: 'undo', name: 'Undo', icon: '↩️', at: 8, price: 30, what: 'Take back a spin',
        intro: 'Made a wrong spin? Undo takes it back and returns the move.' },
      { id: 'ticket', name: 'Ticket', icon: '🎟️', at: 11, price: 85, what: 'Boards any rider',
        intro: 'A Ticket boards the front rider of any queue right away. No matching cabin needed, and it costs no move.' },
      { id: 'rainbow', name: 'Rainbow', icon: '🌈', at: 14, price: 150, what: 'Any color boards',
        intro: 'Rainbow turns the cabin at the bottom into a Rainbow cabin: riders of any color board it until it is full. It costs no move.' }
    ]
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG; else root.FW_BOOST = CONFIG;
})(this);
