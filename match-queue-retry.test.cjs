// A finished match whose post write throws used to be retried at the head of
// the queue every run, so one failing write starved every later result: no post
// was published for hours while the pending count climbed. A recent failure now
// waits behind fresh items and is retried once they are done.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function szMatchQueue(pending, fails, nowMs, limit = 12) {');
const end = src.indexOf('async function szMatchRun(', start);
assert.ok(start > 0 && end > start, 'szMatchQueue must be extractable');
// The queue now carries the transition list plus any backfilled Test or
// international, in that order, so fresh work still goes first.
assert.ok(src.indexOf('const queue = pending.concat(backfill.sort((a, b) => a.start - b.start));') > 0, 'szMatchRun must order fresh work before backfill');
assert.ok(src.indexOf('const process = szMatchQueue(queue, fails, nowMs, 12);') > 0, 'szMatchRun must use the queue order');
assert.ok(src.indexOf('h.match_article_failures = matchRun.failures || [];') > 0, 'health must expose the recorded failures');

const ctx = { __name: (f) => f };
vm.createContext(ctx);
vm.runInContext(src.slice(start, end) + '\nthis.queue = szMatchQueue;', ctx);
const queue = ctx.queue;

const now = Date.parse('2026-12-27T05:05:00Z');
const item = (key, startIso) => ({ key, start: Date.parse(startIso), facts: { key } });
const a = item('football:a', '2026-12-26T12:30Z');
const b = item('football:b', '2026-12-26T15:00Z');
const c = item('cricket:c', '2026-12-26T20:00Z');
const d = item('football:d', '2026-12-27T02:00Z');

let out = queue([a, b, c, d], { 'football:a': { at: now - 5 * 6e4, msg: 'boom' } }, now, 12);
assert.deepEqual(out.map((x) => x.key), ['football:b', 'cricket:c', 'football:d', 'football:a'], 'a recent failure moves to the back and keeps working order elsewhere');

out = queue([a, b], { 'football:a': { at: now - 31 * 6e4, msg: 'boom' } }, now, 12);
assert.deepEqual(out.map((x) => x.key), ['football:a', 'football:b'], 'a failure older than half an hour is retried in normal order');

out = queue([a, b, c], { 'football:a': { at: now - 6e4 }, 'football:b': { at: now - 2 * 6e4 } }, now, 2);
assert.deepEqual(out.map((x) => x.key), ['cricket:c', 'football:b'], 'fresh work first, then the oldest failure');

out = queue([a, b, c, d], null, now, 2);
assert.deepEqual(out.map((x) => x.key), ['football:a', 'football:b'], 'no failures recorded means plain start order');
assert.equal(queue([a, b, c], {}, now, 12).length, 3, 'all pending items are returned under the cap');

console.log('match-queue-retry ok');
