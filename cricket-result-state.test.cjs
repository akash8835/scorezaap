const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const grab=(from,to)=>{const a=src.indexOf(from);assert(a>0,'missing '+from);const b=src.indexOf(to,a);assert(b>a,'missing end of '+from);return src.slice(a,b);};
const c=vm.createContext({__name:f=>f,__name2:f=>f});
vm.runInContext([
  grab('var SZ_MATCH_INPROGRESS_TEXT', 'function szMatchFacts('),
  grab('function szCricketMatchState(', 'async function cbzFreeList()'),
].join('\n'), c);

// The provider left a finished match in its live state, but its own line said
// the result. The result line wins.
assert.equal(c.szCricketMatchState('In Progress', 'Rajasthani Yodhas won by 9 wkts'),'finished','won by settles a live match');
assert.equal(c.szCricketMatchState('Live', 'Chola Kings won by 4 runs'),'finished','live state with a result is finished');
assert.equal(c.szCricketMatchState('', 'Match drawn'),'finished','drawn is conclusive');
assert.equal(c.szCricketMatchState('', 'No result'),'finished','no result is conclusive');
assert.equal(c.szCricketMatchState('In Progress', 'Rain delay'),'live','a rain delay stays live');

// Ordinary live and scheduled lines are untouched.
assert.equal(c.szCricketMatchState('In Progress', 'Day 4: Stumps - Australia lead by 84 runs'),'live','stumps stays live');
assert.equal(c.szCricketMatchState('In Progress', 'India Women need 45 runs in 60 balls'),'live','a chase stays live');
assert.equal(c.szCricketMatchState('In Progress', 'Innings Break'),'live','innings break stays live');
assert.equal(c.szCricketMatchState('Preview', 'Match yet to begin'),'upcoming','preview is upcoming');
assert.equal(c.szCricketMatchState('', ''),'upcoming','no state and no text is upcoming');

// A provider completion flag still wins on its own.
assert.equal(c.szCricketMatchState('Complete', ''),'finished','complete state is finished');
assert.equal(c.szCricketMatchState('Complete', 'Day 2: Stumps'),'finished','complete beats an in-progress line');
console.log('11 cricket match-state cases passed');
