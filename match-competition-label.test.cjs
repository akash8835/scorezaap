// Guard: ESPN's all-leagues board carries no competition name, so the football
// row fell back to the sport's own name and every such match page printed
// "IN_PLAY - Football - Sky Stadium" plus "Competition: Football" in its info
// tab. A label that only repeats the sport tells a reader nothing; a real
// competition has to survive.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function szCompetitionLabel');
const end = src.indexOf('\n}', start) + 2;
assert.ok(start > 0, 'szCompetitionLabel missing');
const c = vm.createContext({ String });
vm.runInContext(src.slice(start, end), c);

// The sport echo is dropped for every sport.
for (const [sport, value] of [['football', 'Football'], ['cricket', 'Cricket'], ['tennis', 'tennis'], ['nba', 'NBA Basketball']]) {
  assert.equal(c.szCompetitionLabel(sport, value), '', sport + ' echo must be dropped');
}

// Real competitions stay exactly as the provider wrote them.
assert.equal(c.szCompetitionLabel('football', 'Championship'), 'Championship');
assert.equal(c.szCompetitionLabel('football', 'UEFA Nations League'), 'UEFA Nations League');
assert.equal(c.szCompetitionLabel('cricket', 'TEST'), 'TEST');
assert.equal(c.szCompetitionLabel('cricket', 'ODI'), 'ODI');
assert.equal(c.szCompetitionLabel('tennis', 'Wimbledon'), 'Wimbledon');

// Missing and whitespace-only values collapse to nothing.
assert.equal(c.szCompetitionLabel('football', ''), '');
assert.equal(c.szCompetitionLabel('football', '   '), '');
assert.equal(c.szCompetitionLabel('football', null), '');
assert.equal(c.szCompetitionLabel('football', undefined), '');

// The detail builder uses it, so both the hero line and the info tab agree.
assert.ok(/competition: szCompetitionLabel\(/.test(src), 'detail builder must use the label helper');

console.log('match-competition-label ok');
