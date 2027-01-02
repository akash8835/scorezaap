// The live publish path had no competition rule: any match the watcher saw go
// live -> finished became a post. On 2027-01-02 that published two Vijay
// Hazare quarter-finals, the same domestic class the ten 2027-01-02 00:05Z
// backfill posts belonged to. Main's 2027-01-02 00:59 rule stands: a cricket
// post only for a Test or an international, and nothing domestic.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');

const c = vm.createContext({ __name: (f) => f, console: { log: () => {} } });
const startAt = src.indexOf('const SZ_MATCH_BACKFILL_RE');
const endAt = src.indexOf('async function szMatchWatchCandidates');
assert.ok(startAt > 0 && endAt > startAt, 'eligibility block missing');
vm.runInContext(src.slice(startAt, endAt) + '\nthis.__E = szMatchPostEligible;', c);
const E = c.__E;

const cricket = { sport: 'cricket' };
const foot = { sport: 'football' };

// The two that published today, and the ten before them.
assert.equal(E(cricket, { title: 'Chhattisgarh vs Vidarbha, 1st Quarter-Final (A1 v C2), Vijay Hazare Trophy Elite 2026-27', series: 'Vijay Hazare Trophy Elite 2026-27', matchType: 'ODI' }), false);
assert.equal(E(cricket, { title: 'Uttar Pradesh vs Mumbai, 2nd Quarter-Final (B1 v D2), Vijay Hazare Trophy Elite 2026-27', series: 'Vijay Hazare Trophy Elite 2026-27', matchType: 'ODI' }), false);
assert.equal(E(cricket, { title: 'Wellington vs Otago, 9th Match, Super Smash 2026-27', series: 'Super Smash 2026-27', matchType: 'T20' }), false);
assert.equal(E(cricket, { title: 'Sydney Thunder vs Perth Scorchers, 21st Match, Big Bash League 2026-27', series: 'Big Bash League 2026-27', matchType: 'T20' }), false);

// Internationals still publish, including a bare ODI on a tour.
assert.equal(E(cricket, { title: 'India vs Zimbabwe, 1st ODI, Zimbabwe tour of India 2027', series: 'Zimbabwe tour of India 2027', matchType: 'ODI' }), true);
assert.equal(E(cricket, { title: 'South Africa vs England, 3rd Test, England tour of South Africa 2027', series: 'England tour of South Africa 2027', matchType: 'TEST' }), true);
assert.equal(E(cricket, { title: 'India vs Australia, 2nd T20I, Australia tour of India 2027', series: 'Australia tour of India 2027', matchType: 'T20I' }), true);
assert.equal(E(cricket, { title: 'Pakistan vs New Zealand, 12th Match, ICC World Cup 2027', series: 'ICC World Cup 2027', matchType: 'ODI' }), true);

// Other sports keep publishing every finished match.
assert.equal(E(foot, { title: 'Sydney FC at Brisbane Roar', series: 'A-League Men' }), true);
assert.equal(E({ sport: 'tennis' }, { title: 'A vs B' }), true);
// Missing context never turns a cricket match into a post.
assert.equal(E(cricket, {}), false);
assert.equal(E(cricket, null), false);

// The live queue uses it.
assert.ok(src.includes('x.candidate && x.facts && szMatchPostEligible(x.spec, x.entry && x.entry.match)'),
  'the live publish queue applies the competition rule');

console.log('live match post eligibility ok');
