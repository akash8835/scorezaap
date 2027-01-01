// Guard: the match-result poster only published when it had watched a match go
// live -> finished. A Test runs five days, so by the time it finished its start
// was outside the 24-hour first-seen window and no post was ever written: on
// 2027-01-01 three finished cricket matches sat in the board with no post.
// Tests and internationals are now backfilled; club friendlies and minor
// leagues are not, because a hundred thin posts a day is the wrong direction.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

const start = src.indexOf('const SZ_MATCH_BACKFILL_RE');
const end = src.indexOf('async function szMatchWatchCandidates', start);
assert.ok(start > 0 && end > start, 'the backfill rule must sit above the watch');
const code = src.slice(start, end);

const ctx = {};
vm.createContext(ctx);
new vm.Script(code + '\n;this.eligible = szMatchBackfillEligible;', { filename: 'backfill.js' }).runInContext(ctx);
const eligible = ctx.eligible;
const cricket = { sport: 'cricket', label: 'Cricket', key: 'cricket' };
const football = { sport: 'football', label: 'Football', key: 'football' };
const fin = (extra) => ({ status: 'finished', ...extra });

assert.equal(eligible(cricket, fin({ series: 'England tour of South Africa, 2026-27', matchType: 'Test', title: 'South Africa vs England, 2nd Test' })), true,
  'a finished Test is backfilled');
assert.equal(eligible(cricket, fin({ series: 'India Women tour of South Africa, 2026', matchType: 'T20I', title: 'India Women vs South Africa Women, 3rd T20I' })), true,
  'a finished international T20 is backfilled');
assert.equal(eligible(cricket, fin({ series: 'ICC Cricket World Cup 2027', matchType: 'ODI', title: 'India vs Australia' })), true,
  'a World Cup match is backfilled');
assert.equal(eligible(cricket, fin({ series: 'Big Bash League 2026-27', matchType: 'T20', title: 'Adelaide Strikers vs Melbourne Stars, 18th Match' })), false,
  'a franchise league match stays on the transition path');
assert.equal(eligible(cricket, fin({ series: 'Indian Softball Cricket League 2026', matchType: 'T10', title: 'Rajasthani Yodhas vs Gujarat Badgers, Final' })), false,
  'a minor league stays on the transition path');
assert.equal(eligible(cricket, fin({ series: 'Club Friendly', matchType: 'Friendly', title: 'Palmeira at Treze' })), false,
  'a friendly stays on the transition path');
assert.equal(eligible(cricket, { status: 'live', series: 'England tour of South Africa', matchType: 'Test', title: 'South Africa vs England' }), false,
  'a match still in play is not backfilled');
assert.equal(eligible(football, fin({ series: 'Saudi Pro League', matchType: 'League', title: 'Al Hazem at Al Kholood' })), false,
  'football keeps the transition path; its leagues are already covered');

// The first live backfill published ten Vijay Hazare group games because the
// provider types domestic one-day cricket as ODI. A bare ODI no longer counts,
// and named domestic competitions are excluded outright.
assert.equal(eligible(cricket, fin({ series: 'Vijay Hazare Trophy Elite 2026-27', matchType: 'ODI', title: 'Karnataka vs Odisha, Group D, Vijay Hazare Trophy Elite 2026-27' })), false,
  'a domestic one-day competition is not an international');
assert.equal(eligible(cricket, fin({ series: 'Ranji Trophy 2026-27', matchType: 'Test', title: 'Mumbai vs Delhi, Elite Group A' })), false,
  'a domestic first-class competition is not a Test');
assert.equal(eligible(cricket, fin({ series: 'Super Smash 2026-27', matchType: 'T20', title: 'Central Stags vs Canterbury, 7th Match' })), false,
  'a franchise T20 league stays on the transition path');
assert.equal(eligible(cricket, fin({ series: 'India tour of England, 2027', matchType: 'ODI', title: 'England vs India, 2nd ODI' })), true,
  'an ODI on a tour is an international and is backfilled');

// The wiring: bounded, only when no post exists, and queued behind fresh work.
const runStart = src.indexOf('async function szMatchRun(');
assert.ok(runStart > 0, 'szMatchRun must exist');
const run = src.slice(runStart, src.indexOf('async function szMatchPersistStates', runStart));
assert.ok(/x\.start >= nowMs - 7 \* 24 \* 36e5/.test(run), 'the backfill is bounded to a 7-day start window');
assert.ok(/SELECT match_id FROM sz_match_posts WHERE match_id IN \(/.test(run), 'an existing post skips the backfill');
assert.ok(/pending\.concat\(backfill\.sort\(\(a, b\) => a\.start - b\.start\)\)/.test(run),
  'backfilled matches queue behind the fresh transitions');
assert.ok(/szMatchQueue\(queue, fails, nowMs, 12\)/.test(run), 'the per-run cap still applies to the whole queue');
assert.ok(/result\.backfill = backfill\.length/.test(run), 'the count is exposed for the health feed');

console.log('match-post-backfill: ok');
