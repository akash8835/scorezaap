// Guard: the providers keep a fixture marked "scheduled" long after kick-off.
// ESPN still said STATUS_SCHEDULED for two Brazilian games 18 hours late and
// Cricbuzz held a T20 in Preview eight hours on, so /schedule printed a bare past
// time under "Upcoming fixtures" and the board sorted those rows first. A row
// whose start is more than six hours gone is now labelled delayed.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function szFixtureHoldWord(statusText) {');
const end = src.indexOf('function szCompetitionLabel(sport, value) {', start);
assert.ok(start > 0 && end > start, 'szMarkDelayed and its helpers must be extractable');
const c = vm.createContext({ Number, Date, String });
vm.runInContext(src.slice(start, end), c);

const NOW = Date.parse('2026-12-21T06:00:00Z');
const row = (over) => ({ id: 'x', status: 'upcoming', start: '2026-12-20T18:00:00Z', ...over });

// 1. A fixture 12 hours past its start is marked.
{
  const rows = [row()];
  assert.equal(c.szMarkDelayed(rows, NOW), true);
  assert.equal(rows[0].delayed, true);
}

// 2. Six hours is the line: just inside stays, just outside is marked.
{
  const inside = [row({ start: '2026-12-21T00:30:00Z' })];
  assert.equal(c.szMarkDelayed(inside, NOW), false);
  assert.equal(inside[0].delayed, undefined);
  const outside = [row({ start: '2026-12-20T23:59:00Z' })];
  assert.equal(c.szMarkDelayed(outside, NOW), true);
  assert.equal(outside[0].delayed, true);
}

// 3. Live and finished rows are never touched, however old their start.
{
  const rows = [row({ status: 'live' }), row({ status: 'finished' })];
  assert.equal(c.szMarkDelayed(rows, NOW), false);
  assert.ok(rows.every((r) => r.delayed === undefined));
}

// 4. A future fixture is untouched.
{
  const rows = [row({ start: '2026-12-21T12:00:00Z' })];
  assert.equal(c.szMarkDelayed(rows, NOW), false);
}

// 5. Rows without a usable start are left alone, and a second pass is a no-op.
{
  const rows = [row({ start: null }), row({ start: 'not-a-date' })];
  assert.equal(c.szMarkDelayed(rows, NOW), false);
  const again = [row()];
  c.szMarkDelayed(again, NOW);
  assert.equal(c.szMarkDelayed(again, NOW), false, 'already-marked rows do not re-report a change');
}

// 6. The default horizon is six hours.
{
  const rows = [row({ start: '2026-12-21T01:00:00Z' })];
  assert.equal(c.szMarkDelayed(rows, NOW), false);
  assert.equal(c.szMarkDelayed([row({ start: '2026-12-20T23:00:00Z' })], NOW), true);
}

console.log('delayed-fixtures: ok');
