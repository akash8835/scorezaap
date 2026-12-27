// cricapi rows reached the board with the provider's own wording in the innings
// slot ("jharkhand vanguard 72/8 (9)", "Real Challengers Bengaluru,Jharkhand
// Vanguard 73/1 (7.4)") and with home/away short codes paired by array index
// even when teamInfo came back in a different order (Services showed HAR and
// Haryana showed SER). Label the innings by the side that batted it and pair
// each short code with the team it names.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function szCricSides(m) {');
const end = src.indexOf('async function fetchCricket(', start);
assert.ok(start > 0 && end > start, 'the cricapi label helpers must be extractable');
assert.ok(src.indexOf('const sides = szCricSides(m);') > 0, 'fetchCricket must use the sides helper');
assert.ok(src.indexOf('const scores = szCricInnings(m.score, sides);') > 0, 'fetchCricket must label innings through the helper');

const ctx = { __name: (f) => f };
vm.createContext(ctx);
vm.runInContext(src.slice(start, end) + '\nthis.sides = szCricSides; this.inns = szCricInnings;', ctx);
const { sides, inns } = ctx;

// ISCL: lowercase first innings and a joined pair on the second.
const iscl = sides({
  teams: ['Real Challengers Bengaluru', 'Jharkhand Vanguard'],
  teamInfo: [
    { name: 'Real Challengers Bengaluru', shortname: 'RCB' },
    { name: 'Jharkhand Vanguard', shortname: 'JHKD' }
  ]
});
assert.deepEqual(iscl.map((x) => x.short), ['RCB', 'JHKD'], 'shorts pair with their own team');
assert.deepEqual(
  inns([{ inning: 'jharkhand vanguard', r: 72, w: 8, o: 9 }, { inning: 'Real Challengers Bengaluru,Jharkhand Vanguard', r: 73, w: 1, o: 7.4 }], iscl).map((x) => x.inning),
  ['JHKD 1', 'RCB 1'],
  'a joined pair is read as the side that has not batted yet'
);

// Vijay Hazare: teamInfo arrives in the opposite order to teams.
const vh = sides({
  teams: ['Services', 'Haryana'],
  teamInfo: [
    { name: 'Haryana', shortname: 'SER' },
    { name: 'Services', shortname: 'HAR' }
  ]
});
assert.deepEqual(vh.map((x) => [x.name, x.short]), [['Services', 'HAR'], ['Haryana', 'SER']], 'a swapped teamInfo is matched by name, not index');

// Two innings by the same side keep their own count.
const test = sides({ teams: ['South Africa', 'England'], teamInfo: [{ name: 'South Africa', shortname: 'RSA' }, { name: 'England', shortname: 'ENG' }] });
assert.deepEqual(
  inns([{ inning: 'South Africa', r: 247, w: 10, o: 75.4 }, { inning: 'England', r: 8, w: 0, o: 4 }, { inning: 'South Africa', r: 306, w: 6, o: 71 }], test).map((x) => x.inning),
  ['RSA 1', 'ENG 1', 'RSA 2'],
  'a second innings by the same side is numbered 2'
);

// Unnamed rows fall back to slot order and keep a readable label.
assert.deepEqual(inns([{ inning: '', r: 10, w: 1, o: 2 }], test).map((x) => x.inning), ['RSA 1'], 'a blank innings label falls back to the slot side');

console.log('cricapi-innings-label ok');
