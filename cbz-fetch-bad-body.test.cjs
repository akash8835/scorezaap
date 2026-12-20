// Guard: the provider sometimes answers 200 with an empty or cut-off body.
// Parsing it used to throw "Unexpected end of JSON input" out of /api/player,
// which reached a visitor in Johannesburg as a 503 (recorded by the new
// uncaught counter at 02:24Z on 20 Dec). Unparseable has to mean "no data".
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('async function cbzFetch(env, path)');
const end = src.indexOf('__name(cbzFetch', start);
assert.ok(start > 0 && end > start, 'cbzFetch must be extractable');
const block = src.slice(start, end);

function load(responseFactory) {
  const store = {};
  const c = vm.createContext({
    console: { log: () => {} },
    Date, JSON, String, Number, Array, Response, Promise,
    fetch: async () => responseFactory(),
    __name: (f) => f, __name2: (f) => f, __name22: (f) => f, __name222: (f) => f,
    __name2222: (f) => f, __name22222: (f) => f, __name222222: (f) => f, __name2222222: (f) => f, __name22222222: (f) => f,
    cbzBudgetOk: async () => true,
    CBZ_API: 'https://example.test',
    env: { SPORTS_KV: { get: async (k) => store[k] ?? null, put: async (k, v) => { store[k] = v; } }, RAPIDAPI_KEY: 'k' }
  });
  vm.runInContext(block, c);
  return c;
}

(async () => {
  // 1. Empty body: no throw, just null.
  {
    const c = load(() => new Response('', { status: 200, headers: { 'content-type': 'application/json' } }));
    const out = await c.cbzFetch(c.env, '/stats/v1/player/1');
    assert.equal(out, null, 'an empty provider body must read as no data');
  }
  // 2. Truncated JSON: same.
  {
    const c = load(() => new Response('{"name":"Tom La', { status: 200, headers: { 'content-type': 'application/json' } }));
    assert.equal(await c.cbzFetch(c.env, '/x'), null);
  }
  // 3. A good body still parses.
  {
    const c = load(() => new Response('{"name":"Tom Latham"}', { status: 200, headers: { 'content-type': 'application/json' } }));
    const out = await c.cbzFetch(c.env, '/x');
    assert.equal(out.name, 'Tom Latham');
  }
  // 4. A non-200 still short-circuits to null without parsing.
  {
    const c = load(() => new Response('oops', { status: 500 }));
    assert.equal(await c.cbzFetch(c.env, '/x'), null);
  }
  console.log('cbz-fetch-bad-body ok');
})().catch((e) => { console.error(e); process.exit(1); });
