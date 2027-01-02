// Cricbuzz marks a fixture live the moment the toss happens, so the board put a
// LIVE badge on a match that had not started and had no score. A toss-only row
// before its own start time stays scheduled; the moment play begins (runs on
// the board) or the start time passes, it is live again.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function szCricketTossOnlyUpcoming(m, nowMs) {');
const end = src.indexOf('function szCricketMatchState(', start);
assert.ok(start > 0 && end > start, 'szCricketTossOnlyUpcoming must be extractable');
const helper = src.slice(start, end);
assert.ok(src.indexOf('if (szCricketTossOnlyUpcoming(m, Date.now())) m.status = "upcoming";') > 0, 'the list normaliser must apply the guard');

const ctx = { __name: (f) => f };
vm.createContext(ctx);
vm.runInContext(helper + '\nthis.guard = szCricketTossOnlyUpcoming;', ctx);
const guard = ctx.guard;

const now = Date.parse('2026-12-26T06:50:00Z');
const base = { status: 'live', statusText: 'Sydney Sixers opt to bat', start: '2026-12-26T07:05:00Z', scores: [] };

assert.equal(guard(base, now), true, 'toss-only before the start time stays scheduled');
assert.equal(guard({ ...base, scores: [{ inning: 'SYS 1', value: '4/0 (0.2)' }] }, now), false, 'runs on the board mean the match is live');
assert.equal(guard({ ...base, start: '2026-12-26T06:30:00Z' }, now), false, 'once the start time has passed it is live');
assert.equal(guard({ ...base, statusText: 'In progress' }, now), false, 'a non-toss status is left alone');
assert.equal(guard({ ...base, status: 'upcoming' }, now), false, 'an upcoming row is untouched');
assert.equal(guard({ ...base, statusText: 'Day 1: Stumps - New Zealand opt to bowl' }, now), false, 'a Test session line is not a bare toss');
assert.equal(guard({ status: 'live', statusText: 'Sydney Sixers opted to field', start: '2026-12-26T07:05:00Z', scores: [] }, now), true, 'past-tense toss wording counts too');
assert.equal(guard({ status: 'live', statusText: 'Sydney Sixers opt to bat', start: null, scores: [] }, now), false, 'no start time means no guard');

// A weather delay before the first ball is not play either: "Toss delayed due
// to rain" put a LIVE badge on Central Stags vs Canterbury twenty minutes
// before its own start time (2027-01-02).
assert.equal(guard({ status: 'live', statusText: 'Toss delayed due to rain', start: '2026-12-26T07:05:00Z', scores: [] }, now), true,
  'a delayed toss before the start time stays scheduled');
assert.equal(guard({ status: 'live', statusText: 'Start delayed because of rain', start: '2026-12-26T07:05:00Z', scores: [] }, now), true,
  'a delayed start before the start time stays scheduled');
assert.equal(guard({ status: 'live', statusText: 'Toss delayed due to rain', start: '2026-12-26T06:30:00Z', scores: [] }, now), false,
  'once the start time has passed a delay line no longer holds it back');
assert.equal(guard({ status: 'live', statusText: 'Toss delayed due to rain', start: '2026-12-26T07:05:00Z', scores: [{ inning: 'AUS 1', value: '12/0 (2)' }] }, now), false,
  'runs on the board outrank a stale delay line');

console.log('cricket-toss-before-start ok');
