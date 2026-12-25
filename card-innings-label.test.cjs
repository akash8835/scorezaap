// A cricket card prints the innings label from the board ("PUN 1") next to the
// team code, where the trailing digit reads like a score of one run. The number
// only means something once a side bats again, so a first innings drops it and
// a later innings keeps it. Names that contain digits ("PAKU19 1") keep them.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const helperStart = src.indexOf('function innLabel(raw){');
const helperEnd = src.indexOf('function matchCard(m,i){', helperStart);
assert.ok(helperStart > 0 && helperEnd > helperStart, 'the shared innings label helper must be extractable');
const helper = src.slice(helperStart, helperEnd);
const start = src.indexOf('function matchCard(m,i){');
const end = src.indexOf('function allMatches(){', start);
assert.ok(start > 0 && end > start, 'matchCard must be extractable');
const body = src.slice(start, end);
assert.ok(body.indexOf('innLabel(') > 0, 'card must use the shared innings label helper');

const ctx = {
  esc: (s) => String(s == null ? '' : s),
  localTime: () => '7:30 PM',
  cardStatusText: (m) => m.statusText || '',
  teamRow: () => '',
  __name: (f) => f,
  __name2: (f) => f
};
vm.createContext(ctx);
vm.runInContext(helper + '\n' + body + '\nthis.matchCard = matchCard; this.innLabel = innLabel;', ctx);
const card = ctx.matchCard;

const cricket = (scores) => ({
  sport: 'cricket', status: 'live', statusText: 'Punjab opt to bat',
  home: { name: 'Punjab', short: 'PUN' }, away: { name: 'Chandigarh', short: 'CDG' },
  start: '2026-12-24T04:00:00Z', scores
});

const one = card(cricket([{ inning: 'PUN 1', value: '33/2 (10.2)' }]), 0);
assert.ok(one.includes('<span>PUN</span>'), 'first innings shows the team only: ' + one);
assert.ok(one.includes('33/2 (10.2)'));

const two = card(cricket([{ inning: 'IND 1', value: '245/8 (50)' }, { inning: 'IND 2', value: '12/0 (3)' }]), 1);
assert.ok(two.includes('<span>IND</span>'), 'first innings keeps no digit');
assert.ok(two.includes('<span>IND 2</span>'), 'a second innings keeps its number: ' + two);

const club = card(cricket([{ inning: 'PAKU19 1', value: '88/4 (20)' }]), 2);
assert.ok(club.includes('<span>PAKU19</span>'), 'digits inside the name survive: ' + club);

const fallback = card(cricket([{ value: '0/0' }]), 3);
assert.ok(fallback.includes('<span>Score</span>'), 'an unlabelled innings still says Score');

console.log('card-innings-label ok');
