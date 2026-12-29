// Guard: the cricket Scorecard tab used to decide its "no table" sentence from
// whether a scorecard object existed at all. A live match whose provider
// scorecard was pushed back arrives as an empty object, which is truthy, so the
// tab told the reader "Scorecard will appear once play begins" while the match
// was in its ninth over with the innings totals printed right above. The
// match's own state now decides the sentence.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function cricScorecard(d){');
const end = src.indexOf('function commPane(){', start);
assert.ok(start > 0 && end > start, 'cricScorecard must be extractable');

function render({ scorecard, detail, innings }) {
  const c = vm.createContext({
    SCARD: scorecard,
    SCARD_LAG: false,
    CINN: 0,
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])),
    innChipLabel: (list, x) => String((list[x] || {}).team || ''),
    batTable: () => '',
    bowlTable: () => '',
    fowBlock: () => '',
    __name: (fn) => fn
  });
  vm.runInContext(src.slice(src.indexOf('function innLabel(raw){'),src.indexOf('function matchCard(m,i){')) + src.slice(start, end), c);
  return c.cricScorecard({ innings: innings || [], ...detail });
}

const innings = [{ inning: 'SL', r: 168, w: 8, o: 20 }, { inning: 'IND', r: 57, w: 1, o: 2.5 }];

// 1. Live match, provider scorecard pushed back (empty object): say it is
// updating, not that play has not begun.
{
  const html = render({ scorecard: {}, detail: { started: true, ended: false }, innings });
  assert.match(html, /Detailed scorecard is updating from the score provider\. Innings totals above are live\./);
  assert.ok(!/once play begins/.test(html), 'a match in progress must not claim play has not begun');
  assert.ok(html.indexOf('168') < html.indexOf('Detailed scorecard'), 'the innings totals come first');
}

// 2. A started match with innings but no scorecard object at all reads the same way.
{
  const html = render({ scorecard: null, detail: { started: true, ended: false }, innings });
  assert.match(html, /Detailed scorecard is updating/);
  assert.ok(!/once play begins/.test(html));
}

// 3. Before the first ball there are no totals to point at, so the old
// sentence is still the true one - and a toss-complete match with no balls
// bowled is the same case.
{
  const html = render({ scorecard: {}, detail: { started: false, ended: false }, innings: [] });
  assert.match(html, /Scorecard will appear once play begins\./);
  const tossed = render({ scorecard: {}, detail: { started: true, ended: false }, innings: [] });
  assert.match(tossed, /Scorecard will appear once play begins\./);
  assert.ok(!/Detailed scorecard is updating/.test(tossed));
}

// 4. A finished match keeps the provider-unavailable sentence, and only claims
// final totals are shown when they are.
{
  const html = render({ scorecard: {}, detail: { started: true, ended: true }, innings });
  assert.match(html, /not available from the score provider\. Final innings totals are shown above\./);
  const bare = render({ scorecard: {}, detail: { started: true, ended: true }, innings: [] });
  assert.match(bare, /not available from the score provider\./);
  assert.ok(!/Final innings totals are shown above/.test(bare));
}

// 5. A real scorecard is untouched: chips and the innings table render as before.
{
  const html = render({
    scorecard: { innings: [{ team: 'Sri Lanka', runs: 168, wkts: 8, overs: 20 }, { team: 'India', runs: 57, wkts: 1, overs: 2.5 }] },
    detail: { started: true, ended: false },
    innings
  });
  assert.ok(!/class="note"/.test(html), 'no note when the scorecard is present');
  assert.match(html, /class="chip on"/);
  assert.match(html, /168\/8/);
}
