const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const start=src.indexOf('function cardStatusText('),end=src.indexOf('\nfunction matchCard(',start);
assert(start>0&&end>start,'cardStatusText must be extractable');
const c=vm.createContext({});
vm.runInContext(src.slice(start,end),c);
const t=(m)=>c.cardStatusText(m);

// A toss-only status with runs on the board reads as the state of play.
assert.equal(t({sport:'cricket',status:'live',statusText:'Karnataka opt to bowl',scores:[{inning:'BEN 1',value:'105/1 (16)'}]}),'In progress','toss line with runs becomes In progress');
assert.equal(t({sport:'cricket',status:'live',statusText:'Uttar Pradesh opt to bat',scores:[{value:'52/2 (17)'}]}),'In progress','bat phrasing too');

// A toss with nothing scored keeps its own honest status.
assert.equal(t({sport:'cricket',status:'live',statusText:'Puducherry opt to bowl',scores:[]}),'Puducherry opt to bowl','no runs yet, keep the toss');
assert.equal(t({sport:'cricket',status:'live',statusText:'Puducherry opt to bowl',scores:null}),'Puducherry opt to bowl','missing scores array');

// Status lines that already describe play are untouched.
assert.equal(t({sport:'cricket',status:'live',statusText:'Day 2: 3rd Session - Canterbury opt to bowl',scores:[{value:'288/9 (99)'}]}),'Day 2: 3rd Session - Canterbury opt to bowl','session line kept');
assert.equal(t({sport:'cricket',status:'live',statusText:'Match reduced to 45 overs due to rain - Australia Women opt to bowl',scores:[{value:'192/10 (43.5)'}]}),'Match reduced to 45 overs due to rain - Australia Women opt to bowl','rain line kept');
assert.equal(t({sport:'cricket',status:'live',statusText:'Innings Break',scores:[{value:'177/4 (20)'}]}),'Innings Break','innings break kept');
assert.equal(t({sport:'cricket',status:'live',statusText:'India Women won by 5 wickets',scores:[{value:'150/5 (20)'}]}),'India Women won by 5 wickets','result kept');

// Other sports and other states pass straight through.
assert.equal(t({sport:'football',status:'live',statusText:'IN_PLAY',scores:[{value:'1 - 0'}]}),'IN_PLAY','football untouched');
assert.equal(t({sport:'cricket',status:'finished',statusText:'Auckland won by 5 wickets',scores:[{value:'147/10'}]}),'Auckland won by 5 wickets','finished untouched');

// The card and the page hero must agree, and the block must survive the page's
// JS-string embedding (no backslash escapes, no control characters).
const block=src.slice(start,end);
assert.ok(!/\\/.test(block),'no backslash escapes in the card rule');
assert.ok(!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(block),'no control characters in the card rule');
assert.ok(src.includes("esc(cardStatusText(m))"),'the card uses the shared rule');
console.log('card status text: 13 cases passed');
