const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const grab=(from,to)=>{const a=src.indexOf(from);assert(a>0,'missing '+from);const b=src.indexOf(to,a);assert(b>a,'missing end of '+from);return src.slice(a,b);};
const c=vm.createContext({__name:f=>f,__name2:f=>f,__name22:f=>f,__name222:f=>f,__name2222:f=>f,__name22222:f=>f,__name222222:f=>f,__name2222222:f=>f,__name22222222:f=>f});
vm.runInContext([
  grab('var SZ_MATCH_INPROGRESS_TEXT', 'function szMatchFacts('),
  grab('function szCricketInningsBreak(', 'function szCricketGroupedInnings('),
  grab('function betterScore(', 'function applyMiniScore('),
  grab('function applyMiniScore(', 'function applyHtmlScore('),
  grab('function applyHtmlScore(', '__name(applyHtmlScore'),
].join('\n'), c);

const match=()=>({id:'cbz_165471',matchType:'ODI',status:'live',statusText:'Tamil Nadu need 4 runs',
  home:{name:'Tamil Nadu',short:'TN'},away:{name:'Bihar',short:'BIH'},
  scores:[{inning:'TN 1',value:'422/6 (50)'},{inning:'BIH 1',value:'418/8 (50)'}]});

const m1=match();
c.applyMiniScore(m1,{complete:false,status:'Tamil Nadu won by 4 runs',innings:[{team:'Tamil Nadu',runs:422,wkts:6,overs:'50'},{team:'Bihar',runs:418,wkts:8,overs:'50'}]});
assert.equal(m1.status,'finished','a result line settles the match');
assert.equal(m1.statusText,'Tamil Nadu won by 4 runs','the result line is kept');

const m2=match();
c.applyMiniScore(m2,{complete:false,status:'Karnataka need 31 runs in 60 balls',innings:[{team:'Tamil Nadu',runs:422,wkts:6,overs:'50'},{team:'Bihar',runs:300,wkts:4,overs:'40'}]});
assert.equal(m2.status,'live','an in-progress line stays live');

const m3=match();
c.applyHtmlScore(m3,{scores:[{team:'Tamil Nadu',runs:422,wkts:6,overs:'50'},{team:'Bihar',runs:418,wkts:8,overs:'50'}],result:'Tamil Nadu won by 4 runs'},'ODI');
assert.equal(m3.status,'finished','the HTML path also settles');

const m4=match();
c.applyHtmlScore(m4,{scores:[{team:'Tamil Nadu',runs:422,wkts:6,overs:'50'},{team:'Bihar',runs:300,wkts:4,overs:'40'}],result:'Bihar need 45 runs'},'ODI');
assert.equal(m4.status,'live','an in-progress HTML line stays live');
console.log('4 overlay-settles-result cases passed');
