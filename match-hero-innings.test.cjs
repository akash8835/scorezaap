const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const start=src.indexOf('function hero(d){'),end=src.indexOf('\nfunction batTable(',start);
assert(start>0&&end>start,'hero() must be extractable');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const c=vm.createContext({SPORT:'cricket',esc,isLive:d=>d.started&&!d.ended,enrichStrip:()=>''});
vm.runInContext(src.slice(src.indexOf('function innLabel(raw){'),src.indexOf('function matchCard(m,i){'))+src.slice(start,end),c);

// A cricket hero must carry the innings totals, in the order the match played them.
let html=c.hero({title:'Australia vs New Zealand',started:true,ended:false,status:'Day 3: Lunch Break - New Zealand trail by 172 runs',
  innings:[{inning:'Australia',r:379,w:10,o:112.5},{inning:'New Zealand',r:207,w:4,o:85}]});
assert(html.includes('class="estrip hinn"'),'cricket hero lists innings');
const a=html.indexOf('Australia'),n=html.indexOf('New Zealand');
assert(a>0&&n>a,'innings appear in match order');
assert(html.includes('379/10'),'first innings total shown');
assert(html.includes('207/4'),'second innings total shown');
assert(html.includes('112.5 ov'),'overs shown');
assert(!html.includes('class="bigscore"'),'cricket still uses innings rows, not the ball-sport big score');

// A third innings (follow-on / second innings) must not be dropped.
html=c.hero({title:'CSA Inv XI vs England',started:true,ended:false,status:'Stumps',
  innings:[{inning:'Cricket South Africa Invitation XI',r:52,w:10,o:29.3},{inning:'England',r:369,w:10,o:73.4},{inning:'Cricket South Africa Invitation XI',r:60,w:3,o:21.3}]});
assert((html.match(/class="echip"/g)||[]).length===3,'every innings row renders');
assert(html.indexOf('369/10')<html.lastIndexOf('60/3'),'third innings stays last');

// No innings yet (not started, or a provider gap) means no empty strip.
html=c.hero({title:'A vs B',started:false,ended:false,status:'Match yet to begin',innings:[]});
assert(!html.includes('estrip hinn'),'no innings strip without innings');
html=c.hero({title:'A vs B',started:true,ended:false,status:'Live now'});
assert(!html.includes('estrip hinn'),'no innings strip when detail carries none');

// Other sports keep their own score block and never grow innings chips.
c.SPORT='football';
html=c.hero({title:'A at B',status:'IN_PLAY',fullTime:'1 - 0',innings:[{inning:'A',r:1,w:0,o:0}]});
assert(html.includes('class="bigscore">1 - 0</span>'),'football keeps the big score');
assert(!html.includes('echip'),'football never shows cricket innings chips');
console.log('4 cricket hero innings cases passed');
