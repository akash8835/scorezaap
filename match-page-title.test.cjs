// Regression: a finished match drops out of the live snapshot, so its page had
// no title of its own and every such URL served the same generic
// "Live score - ScoreZaap" title with a cricket-only description
// (match/football/soccer%2Ffifa.friendly%3A401936213, 2026-12-10). The page
// already loads /api/match for its server-rendered body, so the title,
// description and event facts now come from the match itself.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');
const stub = 'const __name=__name2=__name22=__name222=__name2222=__name22222=__name222222=__name2222222=__name22222222=(f)=>f;';
const c = vm.createContext({});
const top = src.slice(0, src.indexOf('// KV quota fix:'));
vm.runInContext(top + stub, c);
let n = 0;

// 1 finished football: teams from the match, score and Final state in the blurb
{
  const t = c.szMatchApiTitle('football', { detail: {
    title: 'Panama at Peru', home: 'Peru', away: 'Panama',
    status: 'FINISHED', fullTime: '4 - 0', venue: null } });
  assert.equal(t.title, 'Panama at Peru');
  assert.equal(t.desc, 'Final \xB7 4 - 0 on ScoreZaap.');
  assert.equal(t.home, 'Peru');
  assert.equal(t.away, 'Panama');
  n++;
}

// 2 upcoming ESPN match: object teams, tip-off time and venue
{
  const t = c.szMatchApiTitle('nba', { detail: {
    title: 'New York Knicks at Charlotte Hornets',
    home: { name: 'Charlotte Hornets', short: 'CHA' },
    away: { name: 'New York Knicks', short: 'NY' },
    status: '12/10 - 7:00 PM EST', scores: [], venue: 'Spectrum Center', state: 'upcoming' } });
  assert.equal(t.title, 'New York Knicks at Charlotte Hornets');
  assert.equal(t.desc, '12/10 - 7:00 PM EST \xB7 Spectrum Center on ScoreZaap.');
  assert.equal(t.venue, 'Spectrum Center');
  n++;
}

// 3 F1: the event name is the title, the circuit is the venue
{
  const t = c.szMatchApiTitle('f1', { detail: {
    title: 'Etihad Airways Abu Dhabi Grand Prix',
    home: { name: 'Yas Marina Circuit', short: 'GP' }, away: { name: '', short: '' },
    status: 'Final', scores: [], venue: 'Yas Marina Circuit', state: 'finished' } });
  assert.equal(t.title, 'Etihad Airways Abu Dhabi Grand Prix');
  assert.equal(t.desc, 'Final \xB7 Yas Marina Circuit on ScoreZaap.');
  n++;
}

// 4 cricket: innings lines carry into the blurb when there is no fullTime
{
  const t = c.szMatchApiTitle('cricket', { detail: {
    title: 'Cricket South Africa Invitation XI vs England, 2 Days Warm-Up Match',
    status: 'Day 1: Stumps - England lead by 180 runs', venue: 'Kingsmead, Durban',
    scores: null,
    innings: [{ inning: 'CSA Inv  1', r: 52, w: 10, o: '29.3' }, { inning: 'ENG 1', r: 232, w: 6, o: '46' }] } });
  assert.equal(t.title, 'Cricket South Africa Invitation XI vs England, 2 Days Warm-Up Match');
  assert.equal(t.desc, 'Day 1: Stumps - England lead by 180 runs \xB7 Kingsmead, Durban on ScoreZaap.');
  n++;
}

// 5 no usable detail: nothing to say, so the caller keeps its own fallback
{
  assert.equal(c.szMatchApiTitle('football', null), null);
  assert.equal(c.szMatchApiTitle('football', {}), null);
  assert.equal(c.szMatchApiTitle('football', { detail: { home: 'Peru' } }), null);
  n++;
}

// 6 provider status codes read as plain words
{
  assert.equal(c.szMatchStatusLabel('TIMED'), 'Upcoming');
  assert.equal(c.szMatchStatusLabel('Scheduled'), 'Upcoming');
  assert.equal(c.szMatchStatusLabel('FT'), 'Final');
  assert.equal(c.szMatchStatusLabel('FT-Pens'), 'Final (penalties)');
  assert.equal(c.szMatchStatusLabel('FINISHED'), 'Final');
  assert.equal(c.szMatchStatusLabel('Day 1: Stumps - England lead by 180 runs'), 'Day 1: Stumps - England lead by 180 runs');
  assert.equal(c.szMatchStatusLabel(''), '');
  n++;
}

// 7 a finished soccer match names its winner instead of always saying Draw
{
  const home = { score: '4', team: { displayName: 'Peru' } };
  const away = { score: '0', team: { displayName: 'Panama' } };
  assert.equal(c.szSoccerWinner(home, away, true), 'Peru');
  assert.equal(c.szSoccerWinner({ ...home, score: '0' }, { ...away, score: '2' }, true), 'Panama');
  assert.equal(c.szSoccerWinner({ ...home, score: '1' }, { ...away, score: '1' }, true), 'Draw');
  assert.equal(c.szSoccerWinner({ ...home, score: '1', shootoutScore: '4' }, { ...away, score: '1', shootoutScore: '3' }, true), 'Peru');
  assert.equal(c.szSoccerWinner(home, away, false), null);
  assert.equal(c.szSoccerWinner({ score: null }, { score: null }, true), null);
  n++;
}

console.log('match-page-title ok:', n, 'checks');
