// Guard: the fixtures/archives row builds its score line inside a template
// literal in index.js, so a single-escaped \d in the source arrives at the
// browser as a bare "d" and the pattern silently never matches - the page then
// printed "1 - 1" next to "SCD 1 - 1 CHU". The row is written without backslash
// escapes for that reason; this test evaluates the real source expression.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const anchor = 'const sc=(m.scores||[]).map(s=>{const v=String(s&&s.value||\'\')';
const at = src.indexOf(anchor);
assert.ok(at > 0, 'the fixtures row score expression must be present');
const tail = src.indexOf(".join(' \\xB7 ')", at);
assert.ok(tail > at, 'the score expression must end with a join');
const joinCall = ".join(' \\xB7 ')";
const expr = src.slice(at, tail + joinCall.length);

// A single-escaped backslash class would have been eaten by the template
// literal that carries this code to the page.
assert.ok(!/(^|[^\\])\\d/.test(expr), 'no single-escaped \\d inside the embedded client string');

const c = vm.createContext({
  String,
  esc: (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]))
});
vm.runInContext('globalThis.__score = (m) => { ' + expr + '; return sc; };', c);

const row = (over) => ({ sport: 'football', home: { short: 'SCD' }, away: { short: 'CHU' }, ...over });

// 1. A football row whose score came without shorts gains them.
assert.equal(c.__score(row({ scores: [{ value: '1 - 2' }] })), 'SCD 1 - 2 CHU');

// 2. A row that already carries shorts is left exactly as it is.
assert.equal(c.__score(row({ scores: [{ value: 'SCD 1 - 1 CHU' }] })), 'SCD 1 - 1 CHU');

// 3. Cricket innings keep their own labels, and are never rewritten.
assert.equal(
  c.__score({ sport: 'cricket', home: { short: 'IND' }, away: { short: 'AUS' }, scores: [{ inning: 'IND 1', value: '172/4 (20)' }] }),
  '172/4 (20)'
);

// 4. Without usable shorts nothing is invented.
assert.equal(c.__score({ sport: 'football', home: {}, away: { short: 'CHU' }, scores: [{ value: '1 - 2' }] }), '1 - 2');

// 5. Multiple score rows stay joined.
assert.equal(c.__score(row({ scores: [{ value: '1 - 2' }, { value: '3 - 4' }] })), 'SCD 1 - 2 CHU \xB7 SCD 3 - 4 CHU');

console.log('football-row-score-label: ok');

// The row's time line: a provider that spells the final state "FINISHED" reads as
// FT, matching the rows built from the other feed, and a delayed row says so
// instead of printing a past time.
{
  const wAt = src.indexOf("const when=m.status==='upcoming'?");
  const wEnd = src.indexOf(';', src.indexOf("(m.statusText||'')", wAt));
  assert.ok(wAt > 0 && wEnd > wAt, 'the fixtures row time expression must be present');
  const whenExpr = src.slice(wAt, wEnd);
  assert.ok(!/(^|[^\\])\\d/.test(whenExpr), 'no single-escaped \\d in the embedded time expression');
  const c2 = vm.createContext({ tstr: (s) => 'time:' + s, Date, String });
  vm.runInContext('globalThis.__when = (m) => { ' + whenExpr + '; return when; };', c2);
  assert.equal(c2.__when({ status: 'finished', statusText: 'FINISHED' }), 'FT');
  assert.equal(c2.__when({ status: 'finished', statusText: 'FT' }), 'FT');
  assert.equal(c2.__when({ status: 'finished', statusText: 'England won by 218 runs' }), 'England won by 218 runs');
  assert.equal(c2.__when({ status: 'upcoming', delayed: true, statusText: 'Scheduled', start: '2026-12-20T18:00Z' }), 'Delayed');
  assert.equal(c2.__when({ status: 'upcoming', delayed: true, statusText: 'Postponed', start: '2026-12-20T18:00Z' }), 'Postponed');
  assert.equal(c2.__when({ status: 'upcoming', start: '2026-12-21T12:00Z' }), 'time:2026-12-21T12:00Z');
  assert.equal(c2.__when({ status: 'live', statusText: "53'" }), "53'");
}
