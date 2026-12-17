const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
function slice(a,b){const s=src.indexOf(a),e=src.indexOf(b,s);assert(s>0&&e>s,'cannot extract '+a);return src.slice(s,e);}
const c=vm.createContext({__name:()=>{},__name2:()=>{}});
vm.runInContext(slice('function szFootballMatchState(','async function fetchFootball('),c);
const fb=c.szFootballMatchState, fbText=c.szFootballStatusText, espn=c.szEspnStatusState;

// football-data.org words.
assert.equal(fb('IN_PLAY'),'live','in play');
assert.equal(fb('PAUSED'),'live','half-time');
assert.equal(fb('SUSPENDED'),'live','suspended play is not a fixture still to come');
assert.equal(fb('FINISHED'),'finished','finished');
assert.equal(fb('AWARDED'),'finished','awarded result is settled');
assert.equal(fb('TIMED'),'upcoming','timed');
assert.equal(fb('POSTPONED'),'upcoming','postponed');
assert.equal(fb('CANCELLED'),'upcoming','cancelled');
assert.equal(fbText('PAUSED'),'Half-time','half-time label');
assert.equal(fbText('SUSPENDED'),'Suspended','suspended label');
assert.equal(fbText('IN_PLAY'),'IN PLAY','raw words still shown for the rest');

// ESPN's pre/in/post plus description.
assert.equal(espn({state:'in',description:'In Progress'}),'live','in progress');
assert.equal(espn({state:'post',completed:true,description:'Final'}),'finished','final');
assert.equal(espn({state:'post',completed:false,description:'Postponed'}),'upcoming','postponed is not a result');
assert.equal(espn({state:'post',completed:false,description:'Suspended'}),'live','suspended post game is live');
assert.equal(espn({state:'post',completed:false,description:'Delayed'}),'live','delayed post game is live');
assert.equal(espn({state:'pre',description:'Scheduled'}),'upcoming','scheduled');
assert.equal(espn({state:'pre',completed:false,description:'Canceled'}),'upcoming','canceled');
console.log('sport state mapping: 19 cases passed');
