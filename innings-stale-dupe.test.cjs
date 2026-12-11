const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
// Pull the score-cleaning chain straight out of the worker source.
const grab=(from,to)=>{const a=src.indexOf(from);assert(a>0,'missing '+from);const b=src.indexOf(to,a);assert(b>a,'missing end of '+from);return src.slice(a,b);};
const code=[
  grab('function szCricketTeamKey(', 'function szCricketProgress('),
  grab('function szCricketProgress(', 'function szDedupeCricketProgress('),
  grab('function szDedupeCricketProgress(', 'function szOlderCricketInnings('),
  grab('function szCleanCricketScores(', 'function szListCricketInnings('),
].join('\n');
const c=vm.createContext({});
vm.runInContext(code,c);

// A live second innings saved twice under two spellings of the same side: the
// provider's short name kept a stale 60/3 beside the live 192/4 reading.
const dirty=[
  {inning:'CSA Inv  1',value:'52/10 (29.3)'},
  {inning:'ENG 1',value:'369/10 (73.4)'},
  {inning:'CSA Inv  2',value:'192/4 (63)'},
  {inning:'ENG 2',value:'0/0 (0.1)'},
  {inning:'CSA Inv XI 2',value:'60/3 (21.3)'},
];
const out=c.szCleanCricketScores(dirty,'TEST');
assert.equal(out.length,4,'the stale duplicate innings is dropped');
assert.ok(!out.some(r=>r.value==='60/3 (21.3)'),'stale earlier reading gone');
assert.ok(out.some(r=>r.value==='192/4 (63)'),'live reading kept');
assert.deepEqual(out.map(r=>r.inning),['CSA Inv  1','ENG 1','CSA Inv  2','ENG 2'],'innings order untouched');

// A side's completed innings followed by its next one is not a duplicate.
const twoInnings=[
  {inning:'IND 1',value:'180/10 (48)'},
  {inning:'AUS 1',value:'200/8 (50)'},
  {inning:'IND 2',value:'40/1 (9)'},
];
assert.equal(c.szCleanCricketScores(twoInnings,'TEST').length,3,'two different innings of one side survive');

// Two separate sides whose names share a prefix keep both innings.
const twoSides=[
  {inning:'IND 1',value:'150/4 (17)'},
  {inning:'INDA 1',value:'120/6 (20)'},
];
assert.equal(c.szCleanCricketScores(twoSides,'T20').length,2,'prefix-related sides are not merged');
console.log('3 duplicate-innings cleanup cases passed');
