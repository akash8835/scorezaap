// Regression: one innings saved under two spellings of the same side.
// cbz_176459 (2026-12-10) showed "CSA Inv  1" and "CSA Inv XI 1" both as
// 52/10 (29.3) on the match page and in /api/scores: the provider scorecard
// carries one innings, the list had grown a second label for the same side,
// and the alias keys never shared a dedupe group so the phantom survived.
// Exact-figure copies of a prefix-related side collapse; genuinely different
// readings and super overs (<=6 balls) are kept.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');
const stub = 'const __name=__name2=__name22=__name222=__name2222=__name22222=__name222222=__name2222222=__name22222222=(f)=>f;';
const c = vm.createContext({});
const top = src.slice(0, src.indexOf('// KV quota fix:'));
const a = src.indexOf('function betterScore');
const end = src.indexOf('\n', src.lastIndexOf('(applyHtmlScore, "applyHtmlScore");')) + 1;
assert(a > 0 && end > a, 'could not slice betterScore/applyMiniScore');
vm.runInContext(top + stub + src.slice(a, end), c);
vm.runInContext(src.slice(src.indexOf('var SZ_MATCH_INPROGRESS_TEXT'),src.indexOf('function szMatchFacts(')),c);
let n = 0;

// 1 the live shape: one innings under two spellings collapses to one row
{
  const scores = [
    { inning: 'CSA Inv  1', value: '52/10 (29.3)' },
    { inning: 'ENG 1', value: '232/6 (46)' },
    { inning: 'CSA Inv XI 1', value: '52/10 (29.3)' }];
  const out = c.szCleanCricketScores(scores, 'TEST');
  assert.deepEqual(out.map((s) => s.inning), ['CSA Inv  1', 'ENG 1'], JSON.stringify(out));
  n++;
}

// 2 different sides whose names share a prefix keep their own figures
{
  const scores = [
    { inning: 'India 1', value: '250/10 (90)' },
    { inning: 'India A 1', value: '251/10 (91)' }];
  const out = c.szCleanCricketScores(scores, 'TEST');
  assert.equal(out.length, 2, JSON.stringify(out));
  n++;
}

// 3 a super over is never collapsed away even when the figures match
{
  const scores = [
    { inning: 'ENG 1', value: '5/1 (0.4)' },
    { inning: 'ENG XI 1', value: '5/1 (0.4)' }];
  const out = c.szCleanCricketScores(scores, 'T20');
  assert.equal(out.length, 2, JSON.stringify(out));
  n++;
}

// 4 a team's two real innings with different figures stay
{
  const scores = [
    { inning: 'NSW 1', value: '204/10 (47.2)' },
    { inning: 'SAUS 1', value: '325/10 (82.5)' },
    { inning: 'NSW 2', value: '410/10 (118.5)' },
    { inning: 'SAUS 2', value: '50/2 (11.4)' }];
  const out = c.szCleanCricketScores(scores, 'TEST');
  assert.equal(out.length, 4, JSON.stringify(out));
  n++;
}

// 5 a saved phantom is healed on the next merge with the provider scorecard
{
  const lm = {
    status: 'live', matchType: 'TEST',
    home: { name: 'Cricket South Africa Invitation XI', short: 'CSA Inv XI' },
    away: { name: 'England', short: 'ENG' },
    scores: [
      { inning: 'CSA Inv  1', value: '52/10 (29.3)' },
      { inning: 'ENG 1', value: '232/6 (46)' },
      { inning: 'CSA Inv XI 1', value: '52/10 (29.3)' }] };
  const changed = c.applyMiniScore(lm, {
    status: 'Day 1: Stumps - England lead by 180 runs', complete: false,
    innings: [
      { team: 'Cricket South Africa Invitation XI', runs: 52, wkts: 10, overs: 29.3 },
      { team: 'England', runs: 232, wkts: 6, overs: 46 }] });
  assert.equal(changed, true);
  assert.equal(lm.scores.length, 2, JSON.stringify(lm.scores));
  assert.equal(lm.scores.filter((s) => s.value === '52/10 (29.3)').length, 1, JSON.stringify(lm.scores));
  n++;
}

// 6 the kept row adopts the provider label, so it sorts in innings order
// instead of trailing as an unknown row (ENG listed before CSA, 2026-12-10)
{
  const lm = {
    status: 'live', matchType: 'TEST',
    home: { name: 'Cricket South Africa Invitation XI', short: 'CSA Inv XI' },
    away: { name: 'England', short: 'ENG' },
    scores: [
      { inning: 'CSA Inv  1', value: '52/10 (29.3)' },
      { inning: 'ENG 1', value: '232/6 (46)' }] };
  const changed = c.applyMiniScore(lm, {
    status: 'Day 1: Stumps - England lead by 180 runs', complete: false,
    innings: [
      { team: 'Cricket South Africa Invitation XI', runs: 52, wkts: 10, overs: 29.3 },
      { team: 'England', runs: 232, wkts: 6, overs: 46 }] });
  assert.equal(changed, true);
  assert.deepEqual(lm.scores.map((s2) => s2.inning), ['CSA Inv XI 1', 'ENG 1'], JSON.stringify(lm.scores));
  n++;
}

console.log('innings-alias-dupe ok:', n, 'checks');
