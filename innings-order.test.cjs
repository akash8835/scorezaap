const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const grab=(from,to)=>{const a=src.indexOf(from);assert(a>0,'missing '+from);const b=src.indexOf(to,a);assert(b>a,'missing end of '+from);return src.slice(a,b);};
const code=[
  grab('function szCricketTeamKey(', 'function szCricketProgress('),
  grab('function szCricketGroupedInnings(', 'function szListCricketInnings('),
].join('\n');
const c=vm.createContext({});
vm.runInContext(code,c);
const vals=(rows)=>JSON.stringify(rows.map(r=>r.value));
const inns=(rows)=>JSON.stringify(rows.map(r=>r.inning));

// A finished match whose list-feed rows are grouped by side (A1, A2, B1, B2).
const grouped=[
  {inning:'CSA Inv XI 1',value:'52/10 (29.3)'},
  {inning:'CSA Inv XI 2',value:'192/4 (63)'},
  {inning:'ENG 1',value:'369/10 (73.4)'},
  {inning:'ENG 2',value:'186/4 (36.5)'},
];
assert.equal(c.szCricketGroupedInnings(grouped),true,'grouped rows are detected');
// The scorecard names sides in full, the card carries the site's short labels.
const innings=[
  {team:'Cricket South Africa Invitation XI',runs:52,wkts:10,overs:29.3},
  {team:'England',runs:369,wkts:10,overs:73.4},
  {team:'Cricket South Africa Invitation XI',runs:192,wkts:4,overs:63},
  {team:'England',runs:186,wkts:4,overs:36.5},
];
const home={name:'Cricket South Africa Invitation XI',short:'CSA Inv XI'};
const away={name:'England',short:'ENG'};
const ordered=c.szOrderCricketScores(grouped,innings,home,away);
assert.equal(vals(ordered),JSON.stringify(['52/10 (29.3)','369/10 (73.4)','192/4 (63)','186/4 (36.5)']),'scorecard order wins');
assert.equal(inns(ordered),JSON.stringify(['CSA Inv XI 1','ENG 1','CSA Inv XI 2','ENG 2']),'labels travel with their row');

// Rows saved under the site's own short spelling still find their innings.
const aliased=[
  {inning:'CSA Inv  1',value:'52/10 (29.3)'},
  {inning:'CSA Inv  2',value:'192/4 (63)'},
  {inning:'ENG 1',value:'369/10 (73.4)'},
  {inning:'ENG 2',value:'186/4 (36.5)'},
];
assert.equal(vals(c.szOrderCricketScores(aliased,innings,home,away)),JSON.stringify(['52/10 (29.3)','369/10 (73.4)','192/4 (63)','186/4 (36.5)']),'alias spelling still maps');

// A card already in the right order is left exactly as it was.
assert.equal(c.szOrderCricketScores(ordered,innings,home,away),ordered,'no rewrite when already ordered');
assert.equal(c.szCricketGroupedInnings(ordered),false,'ordered rows are not flagged');

// A follow-on card (B1, B2 back to back) is worth a scorecard check.
const followOn=[
  {inning:'IND 1',value:'300/10 (90)'},
  {inning:'AUS 1',value:'150/10 (40)'},
  {inning:'AUS 2',value:'180/10 (55)'},
  {inning:'IND 2',value:'31/0 (8)'},
];
assert.equal(c.szCricketGroupedInnings(followOn),true,'follow-on rows are worth a scorecard check');
console.log('5 innings-order cases passed');
