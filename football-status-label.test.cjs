// Guard: the football match page printed the provider's own status enum in its
// Summary and Info rows, so a reader watching a live game saw "Status IN_PLAY".
// Every other surface already says "In progress" / "Half-time" / "Finished".
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

const start = src.indexOf('function footStatusLabel(status) {');
const end = src.indexOf('function footPanes(d){', start);
assert.ok(start > 0 && end > start, 'footStatusLabel() must be extractable');
const c = vm.createContext({ console });
vm.runInContext(src.slice(start, end), c);
const label = (s) => c.footStatusLabel(s);

assert.equal(label('IN_PLAY'), 'In progress', 'a live match reads as in progress');
assert.equal(label('in_play'), 'In progress', 'case does not matter');
assert.equal(label('PAUSED'), 'Half-time');
assert.equal(label('SUSPENDED'), 'Suspended');
assert.equal(label('FINISHED'), 'Finished');
assert.equal(label('AWARDED'), 'Awarded');
assert.equal(label('POSTPONED'), 'Postponed');
assert.equal(label('CANCELLED'), 'Cancelled');
assert.equal(label('TIMED'), 'Scheduled');
assert.equal(label('SCHEDULED'), 'Scheduled');
assert.equal(label('SOME_NEW_TOKEN'), 'SOME NEW TOKEN', 'an unknown enum still loses its underscores');
assert.equal(label(null), '');
assert.equal(label(undefined), '');

// Both football rows that print a status must go through the label.
const footStart = src.indexOf('function footPanes(d){');
const footEnd = src.indexOf('function espnPanes(d){', footStart);
const foot = src.slice(footStart, footEnd);
assert.ok(/irow\('Status',footStatusLabel\(d\.status\)\)/.test(foot), 'the football Summary row uses the label');
assert.ok(!/irow\('Status',d\.status\)/.test(foot), 'no football row prints the raw enum');

console.log('football status label: 15 cases passed');
