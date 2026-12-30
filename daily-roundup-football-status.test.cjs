// Guard: the football provider's status enum reached the stored roundup text.
// The 30 Dec edition listed "3 - 1 · Primeira Liga · FINISHED" for the
// football-data rows while the ESPN rows beside them read "· FT", because the
// roundup stored the provider's raw status_text and printed it as-is. Every
// stored edition is rendered from that JSON, so the word is normalised at
// render time too and the pages already published stop showing the token.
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

const c = vm.createContext({ console, String });
vm.runInContext(sliceFn('szFootStatusWord'), c);
vm.runInContext(sliceFn('szDailyStatusWord'), c);
const word = (sport, text) => c.szDailyStatusWord(sport, text);

// The leak itself: a finished football row says FT, like the cards and hubs.
assert.equal(word('football', 'FINISHED'), 'FT');
assert.equal(word('football', 'finished'), 'FT');
assert.equal(word('football', 'FT'), 'FT');
assert.equal(word('football', 'AET'), 'FT');

// A provider phrase that is already reader text is left alone.
assert.equal(word('football', 'Abandoned after floodlight failure'), 'Abandoned after floodlight failure');
assert.equal(word('football', ''), '');
assert.equal(word('football', null), '');

// Every other sport keeps the status the provider gave: cricket says who won.
assert.equal(word('cricket', 'Melbourne Stars won by 62 runs'), 'Melbourne Stars won by 62 runs');
assert.equal(word('nba', 'Final'), 'Final');
assert.equal(word('tennis', 'Completed'), 'Completed');

// The build stores the normalised word and the renderer normalises again, so
// an edition saved before this fix reads the same as a new one.
assert.ok(/status_text: szDailyStatusWord\(spec\.sport, m\.statusText \|\| 'Finished'\)/.test(src),
  'the roundup stores a normalised football status');
assert.ok(/szDailyStatusWord\(x\.sport, x\.status_text\)/.test(src),
  'the roundup renderer normalises a stored football status');

console.log('daily-roundup-football-status: ok');
