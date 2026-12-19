// Guard: a throw inside the request handler used to reach the visitor as a raw
// Cloudflare 1101 and left no trace on the site, which is how an India-only
// edge failure stayed invisible for hours. Now it serves a labelled retry page,
// records the error for /api/automation-health, and never rethrows.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
assert.ok(/resp = await this\._handle\(request, env, ctx, url\);/.test(src), 'handler call missing');
assert.ok(/resp = await szUncaughtFallback\(request, env, url, e\);/.test(src), 'handler must fall back instead of throwing');
assert.ok(/uncaught: uncaught \? \{ count: uncaught\.count/.test(src), 'health endpoint must report the record');

const start = src.indexOf('async function szUncaughtFallback');
const end = src.indexOf('import * as autopilot', start);
const block = src.slice(start, end);
assert.ok(block.length > 200, 'fallback not extractable');

function makeCtx(store) {
  const kv = {
    get: async (k) => (k in store ? JSON.parse(JSON.stringify(store[k])) : null),
    put: async (k, v) => { store[k] = JSON.parse(v); }
  };
  return vm.createContext({ console: { log: () => {} }, Response, JSON, Date, Number, String, Array, env: { SPORTS_KV: kv } });
}

(async () => {
  // 1. A page request gets a labelled retry page with a 503 and a Retry-After,
  //    and the error is recorded with its path and colo.
  {
    const store = {};
    const c = makeCtx(store);
    vm.runInContext(block, c);
    const req = { cf: { colo: 'DEL' } };
    const url = new URL('https://scorezaap.tech/sports/cricket');
    const res = await c.szUncaughtFallback(req, c.env, url, new Error('boom in board'));
    assert.equal(res.status, 503, 'a broken page must not answer 200');
    assert.equal(res.headers.get('Retry-After'), '30');
    const body = await res.text();
    assert.ok(/Refreshing the scores/.test(body), 'the page has to say what happened');
    assert.ok(/noindex/.test(body), 'a failure page must not be indexed');
    const rec = store.sz_uncaught_v1;
    assert.equal(rec.count, 1);
    assert.equal(rec.recent[0].path, '/sports/cricket');
    assert.equal(rec.recent[0].colo, 'DEL');
    assert.ok(/boom in board/.test(rec.recent[0].message));
  }

  // 2. An API request gets JSON, not HTML.
  {
    const store = {};
    const c = makeCtx(store);
    vm.runInContext(block, c);
    const res = await c.szUncaughtFallback({ cf: {} }, c.env, new URL('https://scorezaap.tech/api/scores'), new Error('x'));
    assert.equal(res.status, 503);
    assert.ok(/json/.test(res.headers.get('Content-Type')));
    const body = JSON.parse(await res.text());
    assert.equal(body.error, 'temporarily unavailable');
  }

  // 3. The recorder never becomes the failure: a KV that throws still returns a page.
  {
    const c = vm.createContext({ console: { log: () => {} }, Response, JSON, Date, Number, String, Array,
      env: { SPORTS_KV: { get: async () => { throw new Error('kv down'); }, put: async () => { throw new Error('kv down'); } } } });
    vm.runInContext(block, c);
    const res = await c.szUncaughtFallback({ cf: {} }, c.env, new URL('https://scorezaap.tech/'), new Error('y'));
    assert.equal(res.status, 503);
    assert.ok(/Refreshing the scores/.test(await res.text()));
  }

  // 4. Repeated failures count up and keep the newest entries.
  {
    const store = {};
    const c = makeCtx(store);
    vm.runInContext(block, c);
    for (let i = 0; i < 3; i++) {
      await c.szUncaughtFallback({ cf: { colo: 'BOM' } }, c.env, new URL('https://scorezaap.tech/p' + i), new Error('e' + i));
    }
    assert.equal(store.sz_uncaught_v1.count, 3);
    assert.equal(store.sz_uncaught_v1.recent[0].path, '/p2');
    assert.ok(store.sz_uncaught_v1.recent.length <= 10);
  }

  console.log('uncaught-request-fallback ok');
})().catch((e) => { console.error(e); process.exit(1); });
