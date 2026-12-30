// Guards for the three copy fixes on 30 Dec:
//  1. a football result post said "Football final: 0 - 1. FINISHED." - no team
//     names and the provider's enum as the status;
//  2. the roundup called a three-week-old F1 snapshot "fresh";
//  3. a sport hub and the archives page opened on a bare list with no summary.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

function sliceFn(name) {
  const at = src.indexOf('function ' + name + '(');
  assert.ok(at > 0, name + ' must exist in index.js');
  let i = src.indexOf('{', at);
  let depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) return src.slice(at, i + 1); }
  }
  throw new Error(name + ' body did not close');
}

const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const szMatchDateTime = (iso) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
const c = vm.createContext({ console, szMatchDateTime, szBlogEsc: esc, szAuditEsc: esc });
vm.runInContext(sliceFn('szFootStatusWord'), c);
vm.runInContext(sliceFn('szSportNowLine'), c);
vm.runInContext(sliceFn('szSnapshotAgeLabel'), c);

// ---- 1. football result facts --------------------------------------------
// szMatchFacts gates on the shared status regexes, so load them too.
const regexLines = src.split('\n').filter((l) => l.startsWith('var SZ_MATCH_INPROGRESS_TEXT =') || l.startsWith('var SZ_MATCH_RESULT_TEXT =')).join('\n');
vm.runInContext(regexLines + '\n' + sliceFn('szMatchStatusConclusive') + '\n' + sliceFn('szMatchFacts'), c);
const footballSpec = { sport: 'football', label: 'Football' };
const NOW = Date.parse('2026-12-30T05:00:00Z');
const SNAP = new Date(NOW - 60 * 1000).toISOString();
const footballMatch = {
  id: '567397', status: 'finished', statusText: 'FINISHED', title: 'Sport Lisboa e Benfica vs Sporting Clube de Portugal',
  start: '2026-12-29T20:45:00Z', scores: [{ inning: '', value: '3 - 1' }],
  home: { name: 'Sport Lisboa e Benfica', short: 'BEN' }, away: { name: 'Sporting Clube de Portugal', short: 'SPO' }
};
const facts = c.szMatchFacts(footballSpec, footballMatch, Date.parse(SNAP), NOW);
assert.equal(facts.scores.length, 1);
assert.equal(facts.scores[0].value, 'Sport Lisboa e Benfica 3 - 1 Sporting Clube de Portugal', 'the post names both sides');
assert.equal(facts.final_status, 'Full time', 'the raw FINISHED enum becomes a reader word');

// Long club names fall back to the short codes rather than a 70-character line.
const longNames = { ...footballMatch, home: { name: 'Club Atletico Rosario Central de Santa Fe', short: 'CAR' }, away: { name: 'Asociacion Atletica Estudiantes de La Plata', short: 'EST' } };
assert.equal(c.szMatchFacts(footballSpec, longNames, Date.parse(SNAP), NOW).scores[0].value, 'CAR 3 - 1 EST');

// A football row without team objects keeps the bare score.
const bare = { ...footballMatch, home: null, away: null };
assert.equal(c.szMatchFacts(footballSpec, bare, Date.parse(SNAP), NOW).scores[0].value, '3 - 1');

// Other sports are untouched: a cricket result keeps its provider status text.
const cricketSpec = { sport: 'cricket', label: 'Cricket' };
const cricketFacts = c.szMatchFacts(cricketSpec, { id: 'cbz_1', status: 'finished', statusText: 'Wellington won by 5 wkts', title: 'Otago vs Wellington, 5th Match', start: '2026-12-30T03:20:00Z', scores: [{ inning: 'OTG 1', value: '156/9 (20)' }, { inning: 'WEL 1', value: '158/5 (18.1)' }] }, Date.parse(SNAP), NOW);
assert.equal(cricketFacts.final_status, 'Wellington won by 5 wkts');
assert.equal(cricketFacts.scores[0].value, '156/9 (20)', 'cricket scores keep their innings lines');

// ---- 2. roundup snapshot ages -------------------------------------------
const pub = Date.parse('2026-12-29T18:45:00Z');
assert.equal(c.szSnapshotAgeLabel('2026-12-29T18:40:00Z', pub), '5 minutes old');
assert.equal(c.szSnapshotAgeLabel('2026-12-29T17:45:00Z', pub), '60 minutes old');
assert.equal(c.szSnapshotAgeLabel('2026-12-29T16:45:00Z', pub), '2 hours old');
assert.equal(c.szSnapshotAgeLabel('2026-12-28T18:45:00Z', pub), '24 hours old');
assert.equal(c.szSnapshotAgeLabel('2026-12-29T18:00:00Z', pub), '45 minutes old');
assert.equal(c.szSnapshotAgeLabel('2026-12-20T17:30:00Z', pub), '9 days old', 'a quiet feed says how old its data is');
assert.equal(c.szSnapshotAgeLabel('nope', pub), '');
assert.equal(c.szSnapshotAgeLabel('2026-12-29T18:40:00Z', NaN), '');
assert.ok(!src.includes('Fresh feed snapshots included: '), 'the roundup no longer calls every snapshot fresh');
assert.ok(src.includes('Feed snapshots used: '), 'and says what the ages mean instead');
assert.ok(src.includes('szSnapshotAgeLabel(x.snapshot_at, pubMs)'), 'each feed is labelled with its age');

// ---- 3. sport hub "right now" line --------------------------------------
const liveRow = { status: 'live', title: 'Australia vs New Zealand, 3rd Test', statusText: 'Day 5: 2nd Session', scores: [{ value: '228/10 (75.4)' }] };
const soonRow = { status: 'upcoming', title: 'Perth Glory FC vs Brisbane Roar FC', start: new Date(Date.now() + 3 * 36e5).toISOString(), scores: [] };
const postponedRow = { status: 'upcoming', title: 'Wellington Phoenix at Melbourne Victory', statusText: 'Postponed', start: '2026-12-29T05:15:00Z', scores: [] };
const doneRow = { status: 'finished', title: 'Otago vs Wellington, 5th Match', statusText: 'Wellington won by 5 wkts', start: '2026-12-30T03:20:00Z', scores: [{ value: '156/9 (20)' }, { value: '158/5 (18.1)' }] };

const hub = c.szSportNowLine([liveRow, soonRow, postponedRow, doneRow]);
assert.ok(!/Postponed/.test(hub) && !/Wellington Phoenix/.test(hub), 'a postponed fixture with a past kick-off is not "next up"');
assert.ok(hub.startsWith('<p>') && hub.endsWith('</p>'), 'the line is a paragraph');
assert.ok(hub.includes('1 match is live: Australia vs New Zealand, 3rd Test (Day 5: 2nd Session)'), 'says what is live now');
assert.ok(/Next up Perth Glory FC vs Brisbane Roar FC at .+ IST/.test(hub), 'and what comes next, in IST, as its own sentence');

const quiet = c.szSportNowLine([doneRow]);
assert.ok(quiet.includes('No match is in play right now; the latest result is Otago vs Wellington, 5th Match 156/9 (20)'), 'a quiet hub leads with the latest result');
assert.ok(quiet.includes('Wellington won by 5 wkts'), 'and keeps the provider result text');

// The football feed carries one fixture from two sources; a live match must not
// also be offered as next up under its other id.
const dupLive = { status: 'live', title: 'Perth Glory at Brisbane Roar', statusText: "90'+5'" };
const dupSoon = { status: 'upcoming', title: 'Perth Glory FC at Brisbane Roar FC', start: new Date(Date.now() + 36e5).toISOString() };
const otherSoon = { status: 'upcoming', title: 'Wellington Phoenix FC vs Melbourne Victory FC', start: new Date(Date.now() + 2 * 36e5).toISOString() };
const deduped = c.szSportNowLine([dupLive, dupSoon, otherSoon]);
assert.ok(!/Perth Glory FC/.test(deduped), 'the same fixture is not listed twice');
assert.ok(/Next up Wellington Phoenix FC/.test(deduped), 'the next distinct fixture is offered instead');

const tennisDone = { status: 'finished', title: 'Ekaterina Alexandrova vs Joanna Garland', statusText: 'Final · Finished', start: '2026-12-20T15:00:00Z', scores: [{ value: '7 4 6 | 6 6 3' }] };
const tennisQuiet = c.szSportNowLine([tennisDone], 'tennis');
assert.ok(tennisQuiet.includes('the latest result is Ekaterina Alexandrova vs Joanna Garland.'), 'tennis names the result without the set string');
assert.ok(!/7 4 6/.test(tennisQuiet) && !/Final · Finished/.test(tennisQuiet), 'and drops the raw sets and duplicated status');

// A fixture that already has a finished row for the same day is not next up.
const doneDup = { status: 'finished', title: 'Perth Glory at Brisbane Roar', statusText: 'FT', start: new Date(Date.now() - 4 * 36e5).toISOString(), scores: [{ value: 'BRI 0 - 1 PER' }] };
const soonDup = { status: 'upcoming', title: 'Perth Glory FC at Brisbane Roar FC', start: new Date(Date.now() + 2 * 36e5).toISOString() };
const soonLater = { status: 'upcoming', title: 'Sydney FC vs Melbourne City FC', start: new Date(Date.now() + 5 * 36e5).toISOString() };
const guarded = c.szSportNowLine([doneDup, soonDup, soonLater]);
assert.ok(!/Perth Glory FC/.test(guarded), 'a fixture the snapshot already has a result for is not next up');
assert.ok(/Next up Sydney FC/.test(guarded), 'the next distinct fixture is offered instead');

// A men's and a women's fixture between the same clubs are two matches: the
// finished women's game must not hide the men's fixture from "next up".
const womenDone = { status: 'finished', title: 'Perth Glory at Brisbane Roar', statusText: 'FT', matchType: 'A-League Women', start: new Date(Date.now() - 3 * 36e5).toISOString(), scores: [{ value: 'BRI 0 - 1 PER' }] };
const menSoon = { status: 'upcoming', title: 'Perth Glory FC at Brisbane Roar FC', matchType: 'A-League Men', start: new Date(Date.now() + 2 * 36e5).toISOString() };
assert.ok(/Next up Perth Glory FC/.test(c.szSportNowLine([womenDone, menSoon])), 'a different competition is a different fixture');
const menSoonNoComp = { status: 'upcoming', title: 'Perth Glory FC at Brisbane Roar FC', start: new Date(Date.now() + 2 * 36e5).toISOString() };
assert.ok(!/Perth Glory FC/.test(c.szSportNowLine([womenDone, menSoonNoComp])), 'without a competition to tell them apart, the played match still wins');

assert.equal(c.szSportNowLine([]), '', 'nothing to say on an empty board');
assert.equal(c.szSportNowLine(null), '', 'and nothing on a missing board');
const escaped = c.szSportNowLine([{ status: 'live', title: 'A <b> vs B', statusText: 'x' }]);
assert.ok(escaped.includes('A &lt;b&gt; vs B') && !escaped.includes('<b>'), 'the title is escaped');

// ---- wiring --------------------------------------------------------------
assert.ok(src.includes('const nowLine = szSportNowLine(matches, sport);'), 'the sport hub renders the line');
assert.ok(/results in one view\.<\/p>' \+ freshLine \+ nowLine \+/.test(src), 'and places it under the freshness line');
assert.ok(src.includes('finished matches in this snapshot'), 'the archives page carries a summary');
assert.ok(src.includes("szFootStatusWord(m.statusText || m.status, true)"), 'archives rows label the football enum');

console.log('copy fixes: football post facts, roundup ages, hub and archives summaries');
