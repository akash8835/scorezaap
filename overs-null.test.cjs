const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const start=src.indexOf('function hero(d){'),end=src.indexOf('\nfunction batTable(',start);
assert(start>0&&end>start,'hero() must be extractable');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const c=vm.createContext({SPORT:'cricket',esc,isLive:d=>d.started&&!d.ended,enrichStrip:()=>''});
vm.runInContext(src.slice(src.indexOf('function innLabel(raw){'),src.indexOf('function matchCard(m,i){'))+src.slice(start,end),c);

// A provider innings can arrive with no over count; the hero must not print "null ov".
let html=c.hero({title:'Sydney Sixers vs Brisbane Heat, 2nd Match',status:'Live now',started:true,ended:false,
  innings:[{inning:'SYS',r:225,w:4,o:null},{inning:'BRH',r:65,w:2,o:7}]});
assert.ok(!/null ov/.test(html),'no null overs in the hero');
assert.ok(!/undefined ov/.test(html),'no undefined overs either');
assert.ok(html.includes('SYS</b> 225/4'),'the score still renders');
assert.ok(html.includes('65/2 <small style="opacity:.7">7 ov</small>'),'a real over count still renders');

// An innings with no overs and no score must not invent either.
html=c.hero({title:'A vs B, 3rd T20I',status:'Live now',started:true,ended:false,innings:[{inning:'A',r:0,w:0,o:null}]});
assert.ok(!/null/.test(html),'a blank innings stays blank');

// The source no longer formats overs straight from the raw value.
assert.ok(!/esc\(String\(i\.o\)\)\+' ov/.test(src),'hero and fallback innings drop a missing over count');
assert.ok(!/esc\(String\(inn\.overs\)\)\+' ov/.test(src),'the scorecard innings header drops a missing over count');
console.log('overs rendering: 8 cases passed');
