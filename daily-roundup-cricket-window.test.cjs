// Guard: a long-format cricket match fell out of every results roundup.
// The 31 Dec edition listed 57 results and none of the two CSA four-day matches
// that finished that evening: they started on 27 Dec, 82 hours before the
// roundup was built, and the start window was a flat 72 hours. A Test or
// four-day match can begin five days before it ends, so cricket looks back a
// week while every other sport keeps 72 hours.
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

const c = vm.createContext({ console });
vm.runInContext(sliceFn('szDailyStartWindowHours'), c);

assert.equal(c.szDailyStartWindowHours('cricket'), 168, 'cricket looks back a week');
assert.equal(c.szDailyStartWindowHours('football'), 72);
assert.equal(c.szDailyStartWindowHours('nba'), 72);
assert.equal(c.szDailyStartWindowHours('mlb'), 72);
assert.equal(c.szDailyStartWindowHours('nhl'), 72);
assert.equal(c.szDailyStartWindowHours('tennis'), 72);
assert.equal(c.szDailyStartWindowHours('f1'), 72);

// The two matches that were dropped: started 27 Dec 08:00Z, roundup built
// 30 Dec 18:45Z (82.75 hours later). They must now be inside the window.
const built = Date.parse('2026-12-30T18:45:00Z');
const start = Date.parse('2026-12-27T08:00:00Z');
const hours = (built - start) / 36e5;
assert.ok(hours > 72, 'the four-day match really did start more than 72 hours before the build');
assert.ok(hours <= c.szDailyStartWindowHours('cricket'), 'and inside the cricket window');
// A football fixture from the same moment is still outside the 72-hour window.
assert.ok(hours > c.szDailyStartWindowHours('football'), 'other sports keep the shorter window');

// The per-sport window is what the collector actually uses.
assert.ok(/const earliest = nowMs - szDailyStartWindowHours\(spec\.sport\) \* 36e5;/.test(src),
  'the results collector windows each sport through the helper');
assert.ok(!/const earliest = nowMs - 72 \* 36e5;/.test(src), 'the flat 72-hour window is gone');
assert.ok(/previous week for cricket/.test(src), 'the roundup explains the cricket window');

console.log('daily-roundup-cricket-window: ok');
