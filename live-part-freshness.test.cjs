// An isolate whose request-path fetch dies mid-flight keeps its own part frozen
// while the cron snapshot in KV keeps advancing, and the isolate copy used to
// win every time. On 2027-01-02 one /sports/tennis request in three read
// "Saved data, updated 4h ago - a provider is not answering right now" beside
// requests from other isolates reading "Live board, updated 1s ago".
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');

const start = src.indexOf('function szLiveLastGood(cur, snapshot) {');
const end = src.indexOf('\n}\n', start) + 3;
assert.ok(start > 0 && end > start, 'szLiveLastGood missing');
const c = vm.createContext({});
vm.runInContext(src.slice(start, end), c);
const last = c.szLiveLastGood;

const older = { matches: [{ id: 'old' }], at: 1000 };
const newer = { matches: [{ id: 'new' }], at: 5000 };

// The newer snapshot wins over the isolate's frozen copy.
let r = last(older, newer);
assert.equal(r.matches[0].id, 'new');
assert.equal(r.at, 5000);
assert.equal(r.live, false);
assert.equal(r.why, 'fetching');

// Order does not matter: a newer isolate copy beats an older snapshot.
r = last(newer, older);
assert.equal(r.matches[0].id, 'new');
assert.equal(r.at, 5000);

// Only one usable copy still serves.
assert.equal(last(older, null).matches[0].id, 'old');
assert.equal(last(null, newer).matches[0].id, 'new');
assert.equal(last(null, { matches: [], at: 900 }).matches.length, 0);
assert.equal(last(undefined, undefined).at, 0);

// The freshness line keeps warning about a genuinely old part.
assert.ok(src.includes('if (stale && (why !== "fetching" || Number(ageSec) > 180))'),
  'a stale part older than three minutes still reads as saved data');

console.log('live last-good freshness ok');
