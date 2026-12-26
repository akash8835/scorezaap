// The sport page prints the board's innings label beside the score ("AUS 1
// 81/3 (29)"), where the trailing 1 reads like a run total. It now uses the same
// rule the cards and match page got: a first innings shows the team alone, a
// later innings keeps its number, and names ending in digits are left alone.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function szInnLabel(raw) {');
const end = src.indexOf('function szMatchFacts(', start);
assert.ok(start > 0 && end > start, 'szInnLabel must be extractable');
const helper = src.slice(start, end);

assert.ok(
  src.indexOf('szInnLabel(s.inning)') > 0,
  'the sport page row must use the innings label rule'
);

const ctx = { __name: (f) => f };
vm.createContext(ctx);
vm.runInContext(helper + '\nthis.szInnLabel = szInnLabel;', ctx);
const label = ctx.szInnLabel;

assert.equal(label('AUS 1'), 'AUS', 'a first innings drops the digit');
assert.equal(label('IND 2'), 'IND 2', 'a later innings keeps its number');
assert.equal(label('PAKU19 1'), 'PAKU19', 'digits inside the name survive');
assert.equal(label('SYP 10'), 'SYP 10', 'only a trailing 1 is dropped');
assert.equal(label(''), 'Score', 'an unlabelled innings still says Score');
assert.equal(label(null), 'Score');
assert.equal(label('1'), '1', 'a label that is only a digit is left alone');

console.log('sport-row-innings-label ok');
