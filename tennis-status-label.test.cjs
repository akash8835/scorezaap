const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');
const dot = ' \xB7 ';

function load(startMarker, endMarker) {
  const c = vm.createContext({});
  // szSportRowLabel labels football rows through szFootStatusWord, so every
  // slice that contains it needs the helper defined first.
  const hStart = src.indexOf('function szFootStatusWord(status, compact) {');
  const hEnd = src.indexOf('\n}\n', hStart) + 3;
  vm.runInContext(src.slice(hStart, hEnd), c);
  vm.runInContext(src.slice(src.indexOf(startMarker), src.indexOf(endMarker)), c);
  return c;
}

const L = load('function szTennisStatusLabel', 'function szEspnStatusState').szTennisStatusLabel;
assert.equal(L({ displayName: 'Round 2' }, { state: 'in', shortDetail: '1st' }), 'Round 2' + dot + 'Set 1');
assert.equal(L({ displayName: 'Round 2' }, { state: 'in', shortDetail: '3rd' }), 'Round 2' + dot + 'Set 3');
assert.equal(L({ displayName: 'Round 2' }, { state: 'post', shortDetail: 'Final' }), 'Round 2' + dot + 'Finished');
assert.equal(L({ displayName: 'Round 2' }, { state: 'post', completed: true }), 'Round 2' + dot + 'Finished');
assert.equal(L({ displayName: 'Round 1' }, { state: 'post', shortDetail: 'Retired' }), 'Round 1' + dot + 'Retired');
assert.equal(L(null, { state: 'in', shortDetail: '2nd' }), 'Set 2');
assert.equal(L({ displayName: 'Semifinal' }, { state: 'in', shortDetail: 'Suspended' }), 'Semifinal' + dot + 'Suspended');
assert.equal(L({ displayName: 'Semifinal' }, {}), 'Semifinal' + dot);

const R = load('function szSportRowLabel', 'async function szSportPage').szSportRowLabel;
assert.equal(R('tennis', 'Round 2' + dot + '1st'), 'Round 2' + dot + 'Set 1');
assert.equal(R('tennis', 'Round 2' + dot + 'Final'), 'Round 2' + dot + 'Finished');
assert.equal(R('tennis', 'Final'), 'Finished');
assert.equal(R('tennis', 'TIMED'), 'Scheduled');
assert.equal(R('cricket', 'Day 3: Stumps'), 'Day 3: Stumps');
assert.equal(R('football', 'FT'), 'FT');

console.log('tennis status labels ok');
