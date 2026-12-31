// Guard: the football match page printed ESPN's share-style stats as raw
// fractions, so "On Target %" read 0.5 and "Pass Completion %" read 0.9 next
// to a label that already said percent (Al Hazem at Al Kholood, 2026-12-31).
// ESPN sends those as a fraction of 1 and possession as 0-100; one helper now
// formats both and feeds the cached board path and the live match endpoint.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

const start = src.indexOf('const szFbStatValue');
const end = src.indexOf('async function szFootballReconcile', start);
assert.ok(start > 0 && end > start, 'the stat helpers must sit above szFootballReconcile');
const code = src.slice(start, end);

const ctx = {};
vm.createContext(ctx);
new vm.Script(code + '\n;this.szFbStatRows = szFbStatRows;', { filename: 'fb-stats.js' }).runInContext(ctx);
const rows = ctx.szFbStatRows;

const home = [
  { name: 'foulsCommitted', label: 'Fouls', displayValue: '1' },
  { name: 'possessionPct', label: 'Possession', displayValue: '51.5' },
  { name: 'totalShots', label: 'SHOTS', displayValue: '2' },
  { name: 'shotsOnTarget', label: 'ON GOAL', displayValue: '1' },
  { name: 'shotPct', label: 'On Target %', displayValue: '0.5' },
  { name: 'accuratePasses', label: 'Accurate Passes', displayValue: '110' },
  { name: 'totalPasses', label: 'Passes', displayValue: '128' },
  { name: 'passPct', label: 'Pass Completion %', displayValue: '0.9' },
  { name: 'crossPct', label: 'Cross %', displayValue: '0.0' },
  { name: 'tacklePct', label: 'Tackle %', displayValue: '1' }
];
const away = [
  { name: 'foulsCommitted', label: 'Fouls', displayValue: '3' },
  { name: 'possessionPct', label: 'Possession', displayValue: '48.5' },
  { name: 'totalShots', label: 'SHOTS', displayValue: '2' },
  { name: 'shotsOnTarget', label: 'ON GOAL', displayValue: '1' },
  { name: 'shotPct', label: 'On Target %', displayValue: '0.5' },
  { name: 'accuratePasses', label: 'Accurate Passes', displayValue: '111' },
  { name: 'totalPasses', label: 'Passes', displayValue: '127' },
  { name: 'passPct', label: 'Pass Completion %', displayValue: '0.9' },
  { name: 'crossPct', label: 'Cross %', displayValue: '0.0' },
  { name: 'tacklePct', label: 'Tackle %', displayValue: '0.5' }
];

const out = rows(home, away);
const get = (label) => out.find((r) => r.label === label);

assert.ok(get('Fouls'), 'plain counts survive');
assert.deepEqual({ h: get('Fouls').home, a: get('Fouls').away }, { h: '1', a: '3' }, 'a count is not turned into a percent');

assert.ok(get('On Target'), 'the percent label loses its dangling % sign');
assert.equal(get('On Target').home, '50%', 'a fraction of 1 reads as a percent');
assert.equal(get('On Target').away, '50%', 'both sides are converted');

assert.equal(get('Pass Completion').home, '90%', 'pass completion reads 90%, not 0.9');
assert.equal(get('Cross').home, '0%', 'a zero share reads 0%');
assert.equal(get('Tackle').home, '100%', 'a share of exactly 1 reads 100%');
assert.equal(get('Tackle').away, '50%', 'a share below 1 is scaled');

assert.equal(get('Possession').home, '51.5%', 'possession is already 0-100 and keeps its number');
assert.equal(get('Possession').away, '48.5%', 'possession on the away side too');

// ESPN's caps labels sit beside Title Case ones; they read as one table.
assert.ok(get('Shots'), 'an all-caps provider label is title-cased');
assert.ok(get('On Goal'), 'a two-word caps label is title-cased');
assert.ok(!out.some((r) => r.label === r.label.toUpperCase() && /[A-Z]{3}/.test(r.label)),
  'no label is left shouting');

assert.ok(!get('Passes'), 'raw pass counts stay hidden');
assert.ok(!get('Accurate Passes'), 'accurate pass counts stay hidden');
assert.ok(!out.some((r) => /%$/.test(r.label)), 'no label keeps a trailing percent sign');

// Both football stat paths use the shared helper, so they cannot drift.
assert.equal((src.match(/stats = szFbStatRows\(homeStats, awayStats\);/g) || []).length, 1,
  'the cached board path formats stats through the helper');
assert.equal((src.match(/stats2 = szFbStatRows\(homeStats, awayStats\);/g) || []).length, 1,
  'the live match endpoint formats stats through the helper');
assert.ok(!/awayMap\[st\.name \|\| st\.label\] = st\.displayValue/.test(src),
  'the old raw-fraction mapping is gone from both places');

console.log('football-stat-percent: ok');
