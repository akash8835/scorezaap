const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
function slice(a,b){const s=src.indexOf(a),e=src.indexOf(b,s);assert(s>0&&e>s,'cannot extract '+a);return src.slice(s,e);}
const code=[
  slice('var SZ_MATCH_INPROGRESS_TEXT','__name(szMatchStatusConclusive'),
  slice('function szCricketMatchState(','__name(szCricketMatchState')
].join('\n');
const c=vm.createContext({Date});
vm.runInContext(code,c);
const state=c.szCricketMatchState;
const past=new Date(Date.now()-3*36e5).toISOString();
const future=new Date(Date.now()+3*36e5).toISOString();

// The provider's own words win while they describe a state we understand.
assert.equal(state('In Progress','Karnataka need 42 runs',past),'live','in progress is live');
assert.equal(state('Innings Break','Innings Break',past),'live','innings break is live');
assert.equal(state('Stumps','Day 2: Stumps',past),'live','stumps is live');
assert.equal(state('Complete','Karnataka won by 5 wkts',past),'finished','complete is finished');
assert.equal(state('Preview','Match starts at Dec 18, 08:15 GMT',future),'upcoming','preview before the start stays upcoming');
assert.equal(state('Preview','Match starts at Dec 18, 08:15 GMT',past),'upcoming','a delayed fixture keeps the provider word');

// Words the first keyword list missed must not leave a match scheduled.
assert.equal(state('Tea','Day 3: Tea',past),'live','tea is live');
assert.equal(state('Lunch','Day 1: Lunch',past),'live','lunch is live');
assert.equal(state('Interval','Interval',past),'live','interval is live');

// An unrecognised state falls back to the clock instead of "upcoming" forever.
assert.equal(state('Coverage','Some new provider wording',past),'live','unknown state past its start is live');
assert.equal(state('','',past),'live','empty state past its start is live');
assert.equal(state('Coverage','Some new provider wording',future),'upcoming','unknown state before its start is upcoming');

// A result line settles the match even from an unrecognised state, and the
// scheduled-row-with-runs repair is in the list assembly.
assert.equal(state('Coverage','Sydney Sixers won by 56 runs',past),'finished','result line wins');
assert.ok(/m\.status === "upcoming" && sc\.length && Number\.isFinite\(t0\) && Date\.now\(\) >= t0\) m\.status = "live"/.test(src),'a scheduled row that already carries runs is promoted to live');
console.log('cricket state machine: 14 cases passed');
