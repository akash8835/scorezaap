// Guard: ESPN's all-leagues board carries the league per event, not per response.
// Every row from it used to be labelled "Football", so a Women's Super League
// match appeared as "Tottenham Hotspur at Manchester United" with no league hint,
// and /schedule printed "Football · Football" on those rows.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function szEspnEventLeague(e) {');
const end = src.indexOf('function espnEventToMatch(sport, leagueLabel, icon, e, extraLeague) {', start);
assert.ok(start > 0 && end > start, 'szEspnEventLeague must be extractable');
const c = vm.createContext({ String, Array });
vm.runInContext(src.slice(start, end), c);

// 1. altGameNote names the competition.
assert.equal(c.szEspnEventLeague({ competitions: [{ altGameNote: "Women's Super League" }] }), "Women's Super League");

// 2. notes[].headline is the next source.
assert.equal(c.szEspnEventLeague({ competitions: [{ notes: [{ headline: 'UEFA Champions League' }] }] }), 'UEFA Champions League');

// 3. The season slug is the fallback when the event carries no note.
assert.equal(
  c.szEspnEventLeague({ season: { slug: '2026-27-english-womens-super-league' } }),
  'English Womens Super League'
);

// 4. Nothing to go on stays empty, so no label repeats the sport.
assert.equal(c.szEspnEventLeague({}), '');
assert.equal(c.szEspnEventLeague(null), '');
assert.equal(c.szEspnEventLeague({ competitions: [{ altGameNote: '   ' }] }), '');

console.log('espn-event-league: ok');
