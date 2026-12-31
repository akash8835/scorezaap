// Guard: a called-off fixture looked like it might still start.
// Three Club Friendlies on the board carried the provider's "Canceled" text but
// sat in the upcoming strip labelled "DELAYED", because the pill only knew two
// words (Postponed / Delayed) and the delayed flag only fired once a start was
// six hours past. A reader could wait for a match that will never be played.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

function sliceFn(name) {
  const at = src.indexOf('function ' + name + '(');
  assert.ok(at > 0, name + ' must exist in index.js');
  let i = src.indexOf('{', at);
  assert.ok(i > at, name + ' must have a body');
  let depth = 0;
  for (; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return src.slice(at, i + 1);
    }
  }
  throw new Error(name + ' body did not close');
}

const c = vm.createContext({ console, Date, Number, String, RegExp });
vm.runInContext(sliceFn('szFixtureHoldWord'), c);
vm.runInContext(sliceFn('szFixtureHeld'), c);
vm.runInContext(sliceFn('szMarkDelayed'), c);

// The words.
assert.equal(c.szFixtureHoldWord('Canceled'), 'Canceled');
assert.equal(c.szFixtureHoldWord('CANCELLED'), 'Canceled');
assert.equal(c.szFixtureHoldWord('Postponed'), 'Postponed');
assert.equal(c.szFixtureHoldWord('Match suspended'), 'Postponed');
assert.equal(c.szFixtureHoldWord('TIMED'), 'Delayed');
assert.equal(c.szFixtureHoldWord(''), 'Delayed');
assert.equal(c.szFixtureHoldWord(null), 'Delayed');

// A called-off fixture is held straight away, even with a start in the future.
const future = new Date(Date.now() + 6 * 3600 * 1000).toISOString();
const cancelled = { status: 'upcoming', statusText: 'Canceled', start: future };
assert.equal(c.szMarkDelayed([cancelled], Date.now()), true, 'a cancelled fixture is flagged');
assert.equal(cancelled.delayed, true);

// An ordinary future fixture is left alone.
const normal = { status: 'upcoming', statusText: 'Scheduled', start: future };
c.szMarkDelayed([normal], Date.now());
assert.equal(normal.delayed, undefined, 'a normal fixture keeps its kickoff time');

// The six-hour rule still holds for a fixture whose start has long passed.
const stale = { status: 'upcoming', statusText: 'Scheduled', start: new Date(Date.now() - 7 * 3600 * 1000).toISOString() };
c.szMarkDelayed([stale], Date.now());
assert.equal(stale.delayed, true, 'a long-past start is still delayed');

// A live or finished fixture is never touched.
const live = { status: 'live', statusText: 'In Play', start: future };
c.szMarkDelayed([live], Date.now());
assert.equal(live.delayed, undefined);

// The card pill and the list row both name what the provider said.
assert.ok(/m\.delayed\?'<span class="pill up">'\+szFixtureHoldWord\(m\.statusText\)/.test(src),
  'the card pill uses the shared word');
assert.ok(/\/cancel\/i\.test\(m\.statusText\|\|''\)\?'Canceled'/.test(src),
  'the archive and schedule rows say Canceled too');

console.log('fixture-cancelled-label: ok');
