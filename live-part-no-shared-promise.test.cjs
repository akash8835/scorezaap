// Guard: a fetch that is still running when its request ends must never be
// handed to another request. Awaiting a promise created by an ended request
// throws, so a single slow upstream call used to turn every following request
// in that isolate into a Cloudflare 1101 on the home board, /sports/* and
// /api/scores. The shared part is now a marker plus last-good data, not a
// promise, and one upstream call per gate window still holds.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
assert.ok(!src.includes('SZ_LIVE_PENDING'), 'the cross-request promise map must be gone');
assert.ok(src.includes('SZ_LIVE_TRY'), 'the in-flight marker must exist');

const block = src.slice(src.indexOf('var SZ_LIVE_GATES'), src.indexOf('function szAgeText'));
assert.ok(block.includes('async function szLivePart'), 'szLivePart not in the sliced block');

function load() {
  const c = vm.createContext({
    console: { log: () => {} },
    Date, Promise, JSON, setTimeout, Array, Number, String, Math,
    __name: (f) => f, __name2: (f) => f, __name22: (f) => f, __name222: (f) => f,
    __name2222: (f) => f, __name22222: (f) => f, __name222222: (f) => f, __name2222222: (f) => f, __name22222222: (f) => f
  });
  vm.runInContext(block, c);
  return c;
}
function kvStub(store) {
  return {
    get: async (k) => (k in store ? JSON.parse(JSON.stringify(store[k])) : null),
    put: async (k, v) => { store[k] = JSON.parse(v); }
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // 1. A request that arrives while another request's fetch is still running
  //    gets the last good part immediately instead of awaiting that promise.
  {
    const c = load();
    const store = {};
    const env = { SPORTS_KV: kvStub(store) };
    let calls = 0;
    const hung = () => { calls++; return new Promise(() => {}); };   // never settles
    const p1 = c.szLivePart(env, 'cricket', hung, { at: 0, matches: [] });
    await sleep(30);
    const snap = { at: Date.now() - 240e3, matches: [{ id: 'cbz_1' }] };
    const t0 = Date.now();
    const r2 = await c.szLivePart(env, 'cricket', hung, snap);
    const waited = Date.now() - t0;
    assert.ok(waited < 600, 'second request must not wait on the other request, waited ' + waited + 'ms');
    assert.equal(r2.live, false, 'data served mid-fetch is labelled not-live');
    assert.deepEqual(r2.matches, [{ id: 'cbz_1' }], 'last good snapshot is served');
    assert.equal(calls, 1, 'no second upstream call while one is in flight');
    void p1;
  }

  // 2. A cold isolate with two visitors at once: the second waits briefly for
  //    the fetch already running here rather than calling upstream again.
  {
    const c = load();
    const store = {};
    const env = { SPORTS_KV: kvStub(store) };
    let calls = 0;
    const slow = () => { calls++; return sleep(300).then(() => [{ id: 'cbz_2' }]); };
    const p1 = c.szLivePart(env, 'cricket', slow, { at: 0, matches: [] });
    await sleep(30);
    const r2 = await c.szLivePart(env, 'cricket', slow, { at: 0, matches: [] });
    assert.deepEqual(r2.matches, [{ id: 'cbz_2' }], 'cold isolate still returns real data');
    assert.equal(calls, 1, 'cold isolate makes one upstream call, not two');
    const r1 = await p1;
    assert.equal(r1.live, true);
  }

  // 3. A part another isolate just wrote to KV is reused without an upstream call.
  {
    const c = load();
    const store = { live_part_football: { at: Date.now() - 20e3, matches: [{ id: 'f1' }] } };
    const env = { SPORTS_KV: kvStub(store) };
    let calls = 0;
    const r = await c.szLivePart(env, 'football', () => { calls++; return [{ id: 'fresh' }]; }, { at: 0, matches: [] });
    assert.equal(calls, 0, 'fresh KV part means no upstream call');
    assert.equal(r.live, true);
    assert.deepEqual(r.matches, [{ id: 'f1' }]);
  }

  // 4. Sequential calls inside the gate window reuse the in-isolate part.
  {
    const c = load();
    const store = {};
    const env = { SPORTS_KV: kvStub(store) };
    let calls = 0;
    const loader = () => { calls++; return [{ id: 'nba1' }]; };
    const a = await c.szLivePart(env, 'nba', loader, { at: 0, matches: [] });
    const b = await c.szLivePart(env, 'nba', loader, { at: 0, matches: [] });
    assert.equal(calls, 1, 'one upstream call per gate window');
    assert.deepEqual(a.matches, b.matches);
    assert.equal(store.live_part_nba.matches[0].id, 'nba1', 'fresh part is shared through KV');
  }

  // 5. Provider pushback: the last good snapshot is served, marked stale, with
  //    its real age - never an exception and never a fake "live".
  {
    const c = load();
    const store = {};
    const env = { SPORTS_KV: kvStub(store) };
    const at = Date.now() - 600e3;
    const r = await c.szLivePart(env, 'tennis', () => { throw new Error('429'); }, { at, matches: [{ id: 't1' }] });
    assert.equal(r.live, false);
    assert.equal(r.at, at, 'age is the snapshot age');
    assert.deepEqual(r.matches, [{ id: 't1' }]);
  }

  console.log('live-part-no-shared-promise ok');
})().catch((e) => { console.error(e); process.exit(1); });
