const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const start=src.indexOf('function hero(d){'),end=src.indexOf('\nfunction batTable(',start);
assert(start>0&&end>start,'hero renderer not found');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const c=vm.createContext({SPORT:'cricket',esc,isLive:d=>d.started&&!d.ended,enrichStrip:()=>''});
vm.runInContext(src.slice(src.indexOf('function innLabel(raw){'),src.indexOf('function matchCard(m,i){'))+src.slice(start,end),c);

let html=c.hero({title:'Australia Women vs India Women, 1st ODI',status:'Australia Women opt to field',started:true,ended:false,innings:[{inning:'INDW',r:42,w:1,o:8}]});
assert.ok(html.includes('<div class="status live">In progress</div>'),'the hero leads with the state of play');
assert.ok(html.includes('class="statusnote"'),'the toss line is kept as a note');
assert.ok(html.includes('Australia Women opt to field'),'the toss line is still readable');

html=c.hero({title:'Auckland vs Central Districts, 10th Match',status:'Day 1: 3rd Session - Canterbury opt to bowl',started:true,ended:false,innings:[{inning:'AKL',r:147,w:10,o:47.4}]});
assert.ok(html.includes('Day 1: 3rd Session - Canterbury opt to bowl'),'session lines render unchanged');
assert.ok(!html.includes('class="statusnote"'),'no note when the status already describes play');

html=c.hero({title:'A vs B, 3rd T20I',status:'Bangladesh Women opt to bowl',started:true,ended:false,innings:[]});
assert.ok(html.includes('>Bangladesh Women opt to bowl</div>'),'a scoreless toss keeps its own status');
assert.ok(!html.includes('class="statusnote"'),'no note without runs');

html=c.hero({title:'A vs B, 3rd T20I',status:'India Women won by 5 wickets',started:true,ended:true,innings:[{inning:'INDW',r:150,w:5,o:20}]});
assert.ok(html.includes('India Women won by 5 wickets'),'results are untouched');
assert.ok(!html.includes('class="statusnote"'),'no note on a finished match');

c.SPORT='football';
html=c.hero({title:'A vs B',status:'IN_PLAY',started:true,ended:false});
assert.ok(!html.includes('In progress'),'football keeps its own wording');

assert.ok(src.includes('<h1>ICC Player Rankings</h1>'),'rankings page has an h1');
assert.ok(src.includes('h1,h2{font:700 20px Space Grotesk;margin:8px 2px 4px}'),'the h1 keeps the page heading style');
console.log('match hero toss note + rankings heading: 11 cases passed');

// The match page embeds this code inside a JS string, so a backslash escape in a
// regex would reach the browser as a control character and the rule would never
// fire (a real regression: the word-boundary escape arrived as a backspace).
const block = src.slice(src.indexOf('let tossNote='), src.indexOf(' let sb=', src.indexOf('let tossNote=')));
assert.ok(!/\\[bdsw]/.test(block), 'the toss rule carries no backslash escapes: ' + (block.match(/\\[bdsw]/) || [''])[0]);
assert.ok(/\/opt\(\?:ed\)\? to \(\?:bowl\|bat\|field\)\/i/.test(block), 'the toss phrase is matched literally');
assert.ok(/day \[0-9\]/.test(block), 'the day-of-match guard uses a literal digit class');
assert.ok(!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(block), 'no control characters in the source block');
console.log('toss rule carries no escapes: 4 cases passed');
