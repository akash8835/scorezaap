// Guard: the football match page was built from the provider's own match feed,
// which trails its scoreboard by minutes on live games. Sunderland v Crystal
// Palace read "1 - 2, Live now" on /match/football/560697 while the board and
// ESPN both had 2-2, and minutes later ESPN had it full time at 2-2. The detail
// now takes its score from the same ESPN summary the board reads.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function szEspnFootballScore(sum)');
const end = src.indexOf('async function espnGenericDetail(env, id) {', start);
assert.ok(start > 0 && end > start, 'the ESPN football score helpers must be extractable');
const c = vm.createContext({ String, Number });
vm.runInContext(src.slice(start, end), c);

const summary = (hs, as, state, completed) => ({
  header: { competitions: [{
    status: { displayClock: "90'+6'", type: { state, completed } },
    competitors: [
      { homeAway: 'home', score: hs, team: { displayName: 'Sunderland' } },
      { homeAway: 'away', score: as, team: { displayName: 'Crystal Palace' } }
    ]
  }] }
});

// 1. A live ESPN summary yields both scores and the state.
{
  const sc = c.szEspnFootballScore(summary('2', '2', 'in', false));
  assert.deepEqual({ ...sc }, { home: 2, away: 2, state: 'in', completed: false, clock: "90'+6'" });
}

// 2. The stale live detail is corrected from it.
{
  const stale = { status: 'IN_PLAY', halfTime: '0 - 2', fullTime: '1 - 2', home: 'Sunderland AFC', away: 'Crystal Palace FC', winner: null };
  const fixed = c.szApplyEspnFootballScore(stale, c.szEspnFootballScore(summary('2', '2', 'in', false)));
  assert.equal(fixed.fullTime, '2 - 2', 'the match page must show the score the board shows');
  assert.equal(fixed.status, 'IN_PLAY');
  assert.equal(fixed.halfTime, '0 - 2', 'half-time stays as the provider reported it');
  assert.equal(fixed.winner, null, 'no winner while in play');
}

// 3. ESPN reaching full time settles the page even if the feed still says IN_PLAY.
{
  const stale = { status: 'IN_PLAY', fullTime: '1 - 2', home: 'Sunderland AFC', away: 'Crystal Palace FC', winner: null };
  const fixed = c.szApplyEspnFootballScore(stale, c.szEspnFootballScore(summary('2', '2', 'post', true)));
  assert.equal(fixed.status, 'FINISHED');
  assert.equal(fixed.fullTime, '2 - 2');
  assert.equal(fixed.winner, 'Draw');
}

// 4. A settled result is never overwritten by a lagging feed.
{
  const done = { status: 'FINISHED', fullTime: '3 - 1', home: 'A', away: 'B', winner: 'A' };
  const out = c.szApplyEspnFootballScore(done, c.szEspnFootballScore(summary('2', '2', 'in', false)));
  assert.equal(out, done, 'a FINISHED detail is returned untouched');
  assert.equal(out.fullTime, '3 - 1');
}

// 5. A scheduled match with no ESPN score is left alone, and empty scores never
//    collapse to 0 - 0.
{
  const pre = { status: 'TIMED', fullTime: null, home: 'A', away: 'B' };
  assert.equal(c.szEspnFootballScore(summary('', '', 'pre', false)), null, 'empty scores are not a result');
  assert.equal(c.szApplyEspnFootballScore(pre, c.szEspnFootballScore(summary('', '', 'pre', false))), pre);
  assert.equal(c.szEspnFootballScore({ header: {} }), null);
  assert.equal(c.szApplyEspnFootballScore(pre, null), pre);
}

// 6. Kick-off lag: the feed still says TIMED while ESPN is in play.
{
  const late = { status: 'TIMED', fullTime: null, home: 'A', away: 'B' };
  const fixed = c.szApplyEspnFootballScore(late, c.szEspnFootballScore(summary('1', '0', 'in', false)));
  assert.equal(fixed.status, 'IN_PLAY');
  assert.equal(fixed.fullTime, '1 - 0');
}

console.log('football-detail-live-score: ok');
