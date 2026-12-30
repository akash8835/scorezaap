// Guard: a team page for an NBA, MLB, NHL, tennis or F1 team always said
// "No recent or upcoming matches found". /api/scores carries those sports
// under `espn`, but the team-page script read j.nba / j.mlb / j.nhl / j.tennis
// / j.f1, which are undefined, so the list was always empty. The same rows
// printed the football provider's raw "FINISHED" next to a result.
const fs = require('node:fs');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

// The team page reads the five ESPN sports from the payload's espn object.
assert.ok(/const E=j\.espn\|\|\{\};/.test(src), 'the team page takes the espn object');
for (const k of ['nba', 'mlb', 'nhl', 'tennis', 'f1']) {
  assert.ok(new RegExp(`${k}:E\\.${k}\\|\\|\\[\\]`).test(src), `the team page reads espn.${k}`);
  assert.ok(!new RegExp(`${k}:j\\.${k}\\|\\|\\[\\]`).test(src), `the team page no longer reads the missing top-level ${k}`);
}
assert.ok(/cricket:j\.cricket\|\|\[\]/.test(src) && /football:j\.football\|\|\[\]/.test(src),
  'cricket and football still come from the top level, where they live');

// A finished football row says FT, not the provider enum, like every other list.
assert.ok(/m\.sport==='football'&&\/\^finished\$\/i\.test\(m\.statusText\|\|''\)\?'FT'/.test(src),
  'the team-page row maps a finished football status to FT');

// The emitted client script must stay valid JavaScript: pull the script block
// that carries the team page and parse it.
const start = src.indexOf('const lists={cricket:j.cricket');
assert.ok(start > 0, 'the team page script must exist');
const open = src.lastIndexOf('<script>', start);
const close = src.indexOf('<\\/script>', start);
assert.ok(close > start, 'the team page script must close');
const block = src.slice(open + 8, close);
new (require('node:vm').Script)(block, { filename: 'team-page.js' });

console.log('team-page-espn-lists: ok');
