const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');

function load(startMarker, endMarker) {
  const c = vm.createContext({ Set, String, Array, __name: (f) => f });
  vm.runInContext(src.slice(src.indexOf(startMarker), src.indexOf(endMarker)), c);
  return c;
}

// ESPN publishes the same tennis event under both the atp and the wta board, so
// merging the two paths put every match on the live board twice (2027-01-02:
// ten of forty rows were exact duplicates, each with an atp: and a wta: id).
const D = load('function szTennisDedupe', 'function espnTennisToMatches').szTennisDedupe;

const rows = [
  { id: 'atp:188987', title: 'Justina Mikulskyte vs Emiliana Arango', status: 'live' },
  { id: 'wta:188987', title: 'Justina Mikulskyte vs Emiliana Arango', status: 'live' },
  { id: 'atp:188962', title: 'Maria Timofeeva vs Jil Teichmann', status: 'live' },
  { id: 'atp:188963', title: 'Zhang Shuai vs Elizara Yaneva', status: 'live' },
  { id: 'wta:188962', title: 'Maria Timofeeva vs Jil Teichmann', status: 'live' },
  { id: 'wta:188963', title: 'Zhang Shuai vs Elizara Yaneva', status: 'live' },
];
const out = D(rows);
assert.equal(out.length, 3, 'each event id keeps one row');
assert.equal(out.map((m) => m.id).join(','), 'atp:188987,atp:188962,atp:188963');
assert.equal(out[0].title, 'Justina Mikulskyte vs Emiliana Arango');

// Distinct events survive untouched, whatever their tour prefix.
assert.equal(D([{ id: 'atp:1' }, { id: 'wta:2' }]).length, 2);
// Rows without an id are dropped rather than collapsing into one another.
assert.equal(D([{ id: '' }, {}, { id: 'atp:9' }]).length, 1);
assert.equal(D([]).length, 0);
assert.equal(D(null).length, 0);

console.log('tennis board dedupe ok');
