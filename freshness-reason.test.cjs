// Guard: the freshness line must not accuse a provider of being down when nothing
// is wrong. A page load that lands while another request in the same isolate is
// mid-fetch serves the last good snapshot with live:false; that snapshot is seconds
// old, yet every surface printed "Saved data ... - a provider is not answering
// right now", which reads as a broken site (seen twice in five loads on Dec 28).
// The reason travels with the part now, and only a real pushback keeps the alarm.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

// The reason is set where each last-good is produced.
assert.ok(/why: "fetching"/.test(src), 'last-good while a sibling fetch is in flight is marked fetching');
assert.ok(/why: "provider"/.test(src), 'a provider pushback is marked provider');
assert.ok(/why: "ok"/.test(src), 'a freshly fetched part is marked ok');

// The board hands the reason to every caller, including the two surfaces that
// build their own JSON instead of returning the board object.
assert.ok(/age, stale, why/.test(src), 'the board payload carries why alongside age and stale');
assert.ok(/why: szBoard\.why,/.test(src), '/api/scores passes why to the page');
assert.ok(/why: szHomeBoard\.why/.test(src), 'the server-rendered boot payload passes why');
assert.ok(/DATA\.why=__BOOT\.why\|\|null/.test(src), 'the boot payload carries why to the client');
assert.ok(/DATA\.why=j\.why\|\|null/.test(src), 'the client poll carries why');
assert.ok(/if\(stale\[k\]&&\(why\[k\]!=="fetching"\|\|live>180\)\)anyStale=true;/.test(src), 'the age line turns amber for a real pushback or a snapshot past the young bound');

const start = src.indexOf('function szAgeText(ageSec) {');
const end = src.indexOf('async function szLiveBoard(env) {', start);
assert.ok(start > 0 && end > start, 'szAgeText and szFreshLine must be extractable');
const c = vm.createContext({ console });
vm.runInContext(src.slice(start, end), c);
const line = (stale, why, age) => c.szFreshLine(stale, why, age);

// Fresh board: plain statement, no alarm.
assert.equal(line(false, 'ok', 12), 'Live board, updated 12s ago.');
assert.equal(line(false, 'ok', 240), 'Live board, updated 4 min ago.');

// Our own in-flight fetch: the snapshot is real but young, so the reader gets the
// age without being told the provider is down.
assert.equal(line(true, 'fetching', 40), 'Live board, updated 40s ago.');
assert.equal(line(true, 'fetching', 95), 'Live board, updated 2 min ago.');
assert.equal(line(true, 'fetching', 180), 'Live board, updated 3 min ago.');

// Past the young bound even our own fetch is old enough to warn about: an
// in-flight marker must never hide a board that has stopped refreshing.
assert.equal(line(true, 'fetching', 204), 'Saved data, updated 3 min ago - a provider is not answering right now.');

// A provider that pushed back still gets the Dec 18 disclosure.
assert.equal(line(true, 'provider', 40), 'Saved data, updated 40s ago - a provider is not answering right now.');
assert.equal(line(true, 'provider', 400), 'Saved data, updated 7 min ago - a provider is not answering right now.');

// An older caller with no reason keeps the alarm rather than silently clearing it.
assert.equal(line(true, undefined, 400), 'Saved data, updated 7 min ago - a provider is not answering right now.');

console.log('freshness reason: 10 cases passed');
