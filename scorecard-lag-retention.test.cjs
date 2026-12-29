// Guard: a live cricket match's scorecard pane used to clear and come back on
// every poll where the provider's scorecard lagged the board totals - the server
// sends scorecard:null with scorecardStale:true rather than mixing old batting
// figures with newer totals, and the page threw away the table it already had.
// Keep the last table, label it as older than the totals above, and never present
// it as current.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

const start = src.indexOf('function scardNext(prev, j) {');
const end = src.indexOf('function cricScorecard(d){', start);
assert.ok(start > 0 && end > start, 'scardNext() must be extractable');
const c = vm.createContext({ console });
vm.runInContext(src.slice(start, end), c);
const next = (prev, j) => c.scardNext(prev, j);

const good = { innings: [{ team: 'A', runs: 100, wkts: 2, overs: 20 }] };
const older = { innings: [{ team: 'A', runs: 80, wkts: 2, overs: 18 }] };

// A fresh scorecard always wins.
let r = next(older, { scorecard: good });
assert.equal(r.scard, good, 'a fresh scorecard replaces the kept one');
assert.equal(r.lag, false);

// A lagging read keeps the previous table and flags it as older.
r = next(older, { scorecard: null, scorecardStale: true });
assert.equal(r.scard, older, 'a stale read keeps the table it already had');
assert.equal(r.lag, true, 'and marks it older');

// Nothing to keep: stay empty rather than inventing a table.
r = next(null, { scorecard: null, scorecardStale: true });
assert.equal(r.scard, null, 'no previous table means no table');
assert.equal(r.lag, false);

// An ordinary empty response clears the pane.
r = next(older, { scorecard: null });
assert.equal(r.scard, null, 'a plain empty response clears it');
assert.equal(r.lag, false);

// The flag is only set by the stale path, never left over from an earlier poll.
r = next(older, { scorecard: good, scorecardStale: true });
assert.equal(r.lag, false, 'a fresh scorecard clears the older-table label');

// The page renders the label, and uses the helper on every poll.
assert.ok(/const lagNote=SCARD_LAG\?/.test(src), 'the pane carries the older-table note');
assert.ok(/This table is the last scorecard the provider sent; the innings totals above are newer\./.test(src), 'the note says what is older');
assert.ok(/const sn=scardNext\(SCARD,j\);SCARD=sn\.scard;SCARD_LAG=sn\.lag;/.test(src), 'every poll goes through the helper');

console.log('scorecard lag retention: 8 cases passed');
