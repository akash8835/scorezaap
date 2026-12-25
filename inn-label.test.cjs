// The board card, the match-page hero chips and the no-scorecard innings list
// all print the board's innings label ("UZ 1"). The trailing "1" says nothing
// while a side bats for the first time and next to a score it reads like a run
// total, so all three use one helper: a first innings shows the team alone, a
// later innings keeps its number, and names ending in digits ("PAKU19 1") keep
// them. This test runs the real helper out of index.js and pins that the hero
// and the fallback list call it.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function innLabel(raw){');
const end = src.indexOf('function matchCard(m,i){', start);
assert.ok(start > 0 && end > start, 'the shared innings label helper must be extractable');
const helper = src.slice(start, end);

assert.ok(src.indexOf('esc(innLabel(i.inning))') > 0, 'the match hero innings chips must use the helper');
assert.ok(src.indexOf('esc(innLabel(s&&s.inning))') > 0, 'the board card must use the helper');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(helper + '\nthis.innLabel = innLabel;', ctx);
const label = ctx.innLabel;

assert.equal(label('UZ 1'), 'UZ', 'a first innings drops the digit');
assert.equal(label('THAI 1'), 'THAI');
assert.equal(label('PAKU19 1'), 'PAKU19', 'digits inside the name survive');
assert.equal(label('IND 2'), 'IND 2', 'a later innings keeps its number');
assert.equal(label('SYP 10'), 'SYP 10', 'only a trailing 1 is dropped');
assert.equal(label(''), 'Score', 'an unlabelled innings still says Score');
assert.equal(label(null), 'Score');
assert.equal(label('1'), '1', 'a label that is only a digit is left alone');
assert.equal(label('  UZ 1  '), '  UZ 1  ', 'a label with trailing space is left alone');

console.log('inn-label ok');
