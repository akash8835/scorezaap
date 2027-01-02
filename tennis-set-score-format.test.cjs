// A tennis score comes from the provider as two raw columns, each player's
// games per set ("6 2 | 4 5"). The board card printed that string under "Sets",
// the match hero printed it as the big score, and the sport hub printed
// "6 6 - 3 1" for a two-set match, so the reader had to work out where one set
// ended and the next began. Both sides now pair the columns: "6-4, 2-5".
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');

// Server copy, used by the sport hub rows.
const c = vm.createContext({ __name: (f) => f });
const sStart = src.indexOf('function szTennisSets(v) {');
const sEnd = src.indexOf('\n  }\n', sStart) + 4;
assert.ok(sStart > 0 && sEnd > sStart, 'server tennis formatter missing');
vm.runInContext(src.slice(sStart, sEnd), c);
const S = c.szTennisSets;

// Two client copies: the board card lives in the home script, the match hero in
// the match page's own script, and they do not share a scope. A single copy
// left the tennis match page throwing on render. Both sit inside page template
// literals, so neither may carry a backslash escape.
const kStarts = [];
for (let at = src.indexOf('function tennisSets(v){'); at >= 0; at = src.indexOf('function tennisSets(v){', at + 1)) kStarts.push(at);
assert.equal(kStarts.length, 2, 'both client scripts need their own copy');
const Ks = kStarts.map((kStart) => {
  const kEnd = src.indexOf('\n}\n', kStart) + 3;
  const clientSrc = src.slice(kStart, kEnd);
  assert.ok(clientSrc.length > 100, 'client tennis formatter missing');
  assert.ok(!/\\/.test(clientSrc), 'client formatter must not contain backslash escapes');
  const kc = vm.createContext({});
  vm.runInContext(clientSrc, kc);
  return kc.tennisSets;
});
// The home copy sits before the board card, the match copy before the hero.
assert.ok(kStarts[0] < src.indexOf('function matchCard(m,i){'), 'home copy belongs with the board card');
assert.ok(kStarts[1] < src.indexOf('function hero(d){'), 'match copy belongs with the hero');
const K = Ks[0];

for (const fn of [S, K, Ks[1]]) {
  // Two completed sets plus the set in progress.
  assert.equal(fn('6 2 | 4 5'), '6-4, 2-5');
  // One set in progress, the shape the board showed as "2 | 5".
  assert.equal(fn('2 | 5'), '2-5');
  // A set won to love keeps its zero.
  assert.equal(fn('6 6 | 0 3'), '6-0, 6-3');
  // Padding survives an uneven line rather than dropping a set.
  assert.equal(fn('6 | 4 5'), '6-4, 0-5');
  // Anything that is not the two-column shape is passed through untouched.
  assert.equal(fn(''), '');
  assert.equal(fn(null), '');
  assert.equal(fn('Retired'), 'Retired');
  assert.equal(fn('6 6'), '6 6');
}

// The three surfaces use it.
assert.ok(src.includes('<span>Sets</span><b data-ts>\'+esc(tennisSets(m.scores[0].value))+\'</b>'),
  'board card pairs the sets');
assert.ok(src.includes("const score=(SPORT==='tennis'&&score0)?tennisSets(score0):score0;"),
  'match hero pairs the sets for tennis only');
assert.ok(src.includes('score = hn + " " + szTennisSets(m.scores[0].value) + " " + an;'),
  'sport hub pairs the sets');
assert.ok(src.includes("esc(SPORT==='tennis'?tennisSets(s.value):s.value)"),
  'match summary pane pairs the sets');
// Every other sport still reads its own score string.
assert.ok(src.includes("const score0=d.bigScore||d.fullTime||(d.scores&&d.scores[0]?d.scores[0].value:null);"),
  'the raw score is still the fallback');

console.log('tennis set score format ok');
