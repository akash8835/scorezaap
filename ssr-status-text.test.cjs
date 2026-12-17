const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const start=src.indexOf('function matchSSR(sport, j) {'),end=src.indexOf('__name(matchSSR, "matchSSR");',start);
assert(start>0&&end>start,'matchSSR() must be extractable');
const ssrEsc=x=>String(x==null?'':x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const szDailyTimeLabel=iso=>{const d=new Date(iso);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(d):''};
const c=vm.createContext({ssrEsc,szDailyTimeLabel,console,Date});
vm.runInContext(src.slice(start,end),c);
const ssr=(sport,detail)=>c.matchSSR(sport,{detail});

// A live first-innings match whose provider line is only the toss must not read
// as pre-match to a crawler or a reader without JS.
const live={title:'Hobart Hurricanes vs Brisbane Heat',status:'Brisbane Heat opt to bowl',started:true,ended:false,date:new Date(Date.now()-36e5).toISOString(),matchType:'T20',innings:[{inning:'Hobart Hurricanes',r:61,w:1,o:6}]};
let html=ssr('cricket',live);
assert.ok(html.includes('In progress'),'the server-rendered page says In progress');
assert.ok(!html.includes('has not started'),'and never claims the match has not started');

// A toss with nothing scored keeps the provider's own words.
html=ssr('cricket',{...live,innings:[{inning:'Hobart Hurricanes',r:0,w:0,o:0}]});
assert.ok(html.includes('Brisbane Heat opt to bowl'),'no runs yet, keep the toss');
assert.ok(!html.includes('In progress'),'and do not invent play');

// Session lines and results pass through untouched.
assert.ok(ssr('cricket',{...live,status:'Day 3: 3rd Session - Central Districts need 53 runs'}).includes('Day 3: 3rd Session - Central Districts need 53 runs'),'session line kept');
assert.ok(ssr('cricket',{...live,status:'Sydney Sixers won by 56 runs',ended:true}).includes('Sydney Sixers won by 56 runs'),'result kept');

// "Has not started" is only said while the start is genuinely ahead.
const future={...live,status:'Match starts at Dec 18, 08:15 GMT',started:false,innings:[],date:new Date(Date.now()+24*36e5).toISOString()};
assert.ok(ssr('cricket',future).includes('has not started'),'future fixture still says so');
const overdue={...live,status:'',started:false,innings:[],date:new Date(Date.now()-2*36e5).toISOString()};
assert.ok(!ssr('cricket',overdue).includes('has not started'),'a start time in the past never prints it');
console.log('ssr status text: 8 cases passed');
