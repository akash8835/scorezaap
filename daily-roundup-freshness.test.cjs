// Guard: the daily roundup decides which score feeds it may build a post from.
// It used to read the snapshot's `at`, which only moves when a feed's content
// CHANGES - so a quiet overnight feed (MLB off-season, F1 between races, tennis
// between sessions) looked stale for days, the roundup deferred, and
// /api/automation-health reported the whole site degraded while the boards
// themselves were current. Freshness now means "we read this feed recently",
// taken from a per-feed read heartbeat, and falls back to the snapshot time.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('async function szFeedSeenMark(env, keys, nowMs) {');
const end = src.indexOf('async function szDailyPublish(env, nowMs = Date.now()) {', start);
assert.ok(start > 0 && end > start, 'the freshness helpers must be extractable');
const c = vm.createContext({ Number, Date, String, JSON, Object, Array, Math, Promise, console, __name: (fn) => fn });
vm.runInContext(src.slice(start, end), c);

const MIN = 60 * 1000;
const NOW = Date.parse('2026-12-22T00:20:00Z');

// 1. A snapshot whose content has not moved for a day, but which we read a
// minute ago, is fresh: the data we hold is the provider's current data.
assert.equal(c.szFeedSnapshotFresh(NOW - 26 * 60 * MIN, NOW - 1 * MIN, NOW), true);

// 2. No heartbeat and an old snapshot is stale.
assert.equal(c.szFeedSnapshotFresh(NOW - 26 * 60 * MIN, 0, NOW), false);

// 3. A fresh snapshot with no heartbeat stays fresh, exactly as before.
assert.equal(c.szFeedSnapshotFresh(NOW - 2 * MIN, 0, NOW), true);

// 4. The heartbeat cannot rescue a snapshot that is still within the window but
// whose read itself is old.
assert.equal(c.szFeedSnapshotFresh(NOW - 3 * 60 * MIN, NOW - 3 * 60 * MIN, NOW), false);

// 5. The window is two hours by default, and a clock skew further than five
// minutes into the future is not trusted.
assert.equal(c.szFeedSnapshotFresh(NOW - 119 * MIN, 0, NOW), true);
assert.equal(c.szFeedSnapshotFresh(NOW - 121 * MIN, 0, NOW), false);
assert.equal(c.szFeedSnapshotFresh(NOW + 10 * MIN, 0, NOW), false);
assert.equal(c.szFeedSnapshotFresh(NOW - 119 * MIN, 0, NOW, 3 * 36e5), true);

// 6. Missing or unusable values never count as fresh.
assert.equal(c.szFeedSnapshotFresh(0, 0, NOW), false);
assert.equal(c.szFeedSnapshotFresh(null, undefined, NOW), false);
assert.equal(c.szFeedSnapshotFresh('nope', 'nope', NOW), false);

// 7. Marking merges into the existing heartbeat, keeps feeds this pass did not
// read, and does not write on every pass once the stamps are recent.
async function heartbeatChecks() {
  const store = new Map();
  const puts = [];
  const env = {
    SPORTS_KV: {
      get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null),
      put: async (k, v) => { puts.push(k); store.set(k, v); }
    }
  };
  const t0 = NOW;
  await c.szFeedSeenMark(env, ['cricket', 'espn_nba'], t0);
  assert.equal(puts.length, 1, 'first mark writes once');
  let blob = JSON.parse(store.get('feed_seen'));
  assert.equal(blob.feeds.cricket, t0);
  assert.equal(blob.feeds.espn_nba, t0);

  await c.szFeedSeenMark(env, ['football'], t0 + 1 * MIN);
  blob = JSON.parse(store.get('feed_seen'));
  assert.equal(blob.feeds.football, t0 + 1 * MIN, 'a later pass adds its own feed');
  assert.equal(blob.feeds.cricket, t0, 'and keeps the feeds it did not read');

  const before = puts.length;
  await c.szFeedSeenMark(env, ['cricket', 'espn_nba'], t0 + 5 * MIN);
  assert.equal(puts.length, before, 'recent stamps skip the write');
  blob = JSON.parse(store.get('feed_seen'));
  assert.equal(blob.feeds.cricket, t0, 'and leave the old stamp in place');

  await c.szFeedSeenMark(env, ['espn_tennis'], t0 + 6 * MIN);
  assert.equal(puts.length, before + 1, 'a feed not yet stamped still writes');

  await c.szFeedSeenMark(env, ['cricket'], t0 + 40 * MIN);
  assert.equal(puts.length, before + 2, 'a stale heartbeat is refreshed');
  assert.equal(JSON.parse(store.get('feed_seen')).feeds.cricket, t0 + 40 * MIN);

  const failed = { SPORTS_KV: { get: async () => { throw new Error('kv down'); }, put: async () => { throw new Error('kv down'); } } };
  await c.szFeedSeenMark(failed, ['cricket'], t0);
  await c.szFeedSeenMark(env, [], t0);
  await c.szFeedSeenMark({}, ['cricket'], t0);
}

// 8. The roundup and the score passes are actually wired to the helpers.
assert.match(src.slice(end), /szFeedSnapshotFresh\(at, seenAt, nowMs, 2 \* 36e5\)/, 'szDailyPublish must decide freshness on snapshot plus heartbeat');
assert.match(src, /szFeedSeenMark\(env, seenKeys, Date\.now\(\)\)/, 'the score pass must stamp the feeds it read');
assert.match(src, /szFeedSeenMark\(env, \["football"\], Date\.now\(\)\)/, 'the football pass must stamp its feed');

heartbeatChecks().then(() => {
  console.log('daily-roundup-freshness: ok');
}, (e) => {
  console.error(e);
  process.exit(1);
});

