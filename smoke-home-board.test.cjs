const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');

// The home board is drawn by client code that lives inside the page template.
// A self-referencing line there once threw on every card and left visitors with
// a plain text list, so render the real card function against fixed fixtures.

function sliceFunction(startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a + 1);
  assert.ok(a >= 0 && b > a, 'could not slice ' + startMarker);
  return src.slice(a, b);
}

const cardSrc = sliceFunction('function matchCard(m,i){', 'function allMatches(){');
const statusSrc = sliceFunction('function cardStatusText(m){', 'function matchCard(m,i){');

const ctx = vm.createContext({
  Date,
  esc: (v) => String(v == null ? '' : v).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])),
  teamRow: (t, s) => '<div class="tm">' + (t && (t.short || t.name) || '') + (s ? ' ' + s : '') + '</div>',
  localTime: () => '10:30 am',
  Math
});
vm.runInContext(statusSrc + cardSrc, ctx);
const matchCard = ctx.matchCard;

const fixtures = [
  { id: 'cbz_1', sport: 'cricket', status: 'live', title: 'A vs B', home: { name: 'A', short: 'A' }, away: { name: 'B', short: 'B' }, statusText: 'Day 1: Stumps', matchType: 'TEST', scores: [{ inning: 'A 1', value: '240/4 (86)' }], start: '2026-12-17T04:00:00Z' },
  { id: 'soccer/all:1', sport: 'football', status: 'finished', title: 'X at Y', home: { name: 'Y', short: 'Y' }, away: { name: 'X', short: 'X' }, statusText: 'FT', matchType: 'Football', scores: [{ inning: '', value: 'Y 1 - 2 X' }], start: '2026-12-17T04:00:00Z' },
  { id: 'tennis/wta:2', sport: 'tennis', status: 'live', title: 'P vs Q', home: { name: 'P', short: 'P' }, away: { name: 'Q', short: 'Q' }, statusText: 'Round 2 · Set 1', matchType: 'WTA', scores: [{ inning: 'Sets', value: '4 | 1' }], start: '2026-12-17T04:00:00Z' },
  { id: 'cbz_2', sport: 'cricket', status: 'upcoming', title: 'TBC vs TBC', home: { name: 'TBC', short: 'TBC' }, away: { name: 'TBC', short: 'TBC' }, matchType: 'T20', scores: [], start: '2026-12-17T15:30:00Z' },
  { id: 'cbz_3', sport: 'cricket', status: 'live' }
];

const out = fixtures.map((m, i) => matchCard(m, i));
out.forEach((html, i) => {
  assert.equal(typeof html, 'string', 'card ' + i + ' did not render a string');
  assert.ok(html.indexOf('class="card') >= 0, 'card ' + i + ' lost its card markup');
});
assert.ok(out[0].indexOf('240/4 (86)') >= 0, 'live cricket score missing from the card');
assert.ok(out[2].indexOf('4 | 1') >= 0, 'tennis sets missing from the card');
assert.ok(out[3].indexOf('Teams TBC') >= 0, 'placeholder fixture should read Teams TBC');

console.log('home board renders ' + out.length + ' cards from fixed fixtures');
