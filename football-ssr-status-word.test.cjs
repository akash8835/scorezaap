// Guard: the football provider's status enum reached server-rendered text.
// A finished match page opened on "FINISHED - Championship - 29 Dec 2026" and
// the sports page results list read "3 - 1 · FINISHED", while every card pill
// and the hydrated header already said FT / Full-time. Crawlers and readers
// without JS saw the raw token. Words now come from one server-side helper.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

// Pull one function out of the bundle by counting braces, so the esbuild
// __name() wrappers that follow it never land in the evaluated slice.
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

const helperSrc = sliceFn('szFootStatusWord');
const rowSrc = sliceFn('szSportRowLabel');
const c = vm.createContext({ console });
vm.runInContext(helperSrc, c);
const word = (s, compact) => c.szFootStatusWord(s, compact);

// The finished state is what leaked: full form on a match page, FT in a list.
assert.equal(word('FINISHED'), 'Finished');
assert.equal(word('finished'), 'Finished', 'case does not matter');
assert.equal(word('FINISHED', true), 'FT', 'the compact row says FT like the cards');
assert.equal(word('FT', true), 'FT');
assert.equal(word('AET'), 'Finished');
assert.equal(word('FT_PENS'), 'Finished');

// The other enums a live or scheduled match page could print.
assert.equal(word('IN_PLAY'), 'In progress');
assert.equal(word('PAUSED'), 'Half-time');
assert.equal(word('HT'), 'Half-time');
assert.equal(word('TIMED'), 'Scheduled');
assert.equal(word('POSTPONED'), 'Postponed');
assert.equal(word('SUSPENDED'), 'Suspended');

// Anything that is already reader text passes through untouched: the live
// minute, a blank status, and a provider phrase.
assert.equal(word("65'"), "65'", 'a live minute stays as the provider wrote it');
assert.equal(word(''), '');
assert.equal(word(null), '');
assert.equal(word(undefined), '');
assert.equal(word('Abandoned after floodlight failure'), 'Abandoned after floodlight failure');

// The server-rendered match header maps the enum for football only.
assert.ok(/let statusText = sport === "football" \? szFootStatusWord\(d\.status\) : d\.status;/.test(src),
  'matchSSR must label football statuses instead of printing the enum');
assert.ok(!/let statusText = d\.status;/.test(src), 'no raw enum header left');

// The sports page rows use the compact form for football.
const c2 = vm.createContext({ console });
vm.runInContext(helperSrc + '\n' + rowSrc, c2);
const label = (sport, raw) => c2.szSportRowLabel(sport, raw);
assert.equal(label('football', 'FINISHED'), 'FT', 'a football result row says FT');
assert.equal(label('football', "65'"), "65'", 'a live football row keeps its minute');
assert.equal(label('football', 'HT'), 'Half-time');
assert.equal(label('football', 'TIMED'), 'Scheduled');
assert.equal(label('tennis', '2nd'), 'Set 2', 'tennis set labels are unchanged');
assert.equal(label('tennis', 'Final'), 'Finished', 'tennis final is unchanged');
assert.equal(label('cricket', 'Day 4: Stumps - Australia lead by 87 runs'), 'Day 4: Stumps - Australia lead by 87 runs', 'cricket rows are untouched');
assert.equal(label('nba', 'Final'), 'Final', 'other sports are untouched');

console.log('football SSR status words: 24 cases passed');
