const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const start=src.indexOf('function innChipLabel('),end=src.indexOf('\nfunction cricScorecard(',start);
assert(start>0&&end>start,'innChipLabel must be extractable');
const c=vm.createContext({});
vm.runInContext(src.slice(start,end),c);
const f=c.innChipLabel;

// A two-innings-a-side scorecard numbers both sides' tabs.
const four=[{team:'Auckland'},{team:'Central Districts'},{team:'Auckland'},{team:'Central Districts'}];
assert.equal(f(four,0),'Auckland 1st','first innings of the side batting twice');
assert.equal(f(four,1),'Central Districts 1st','second team first innings');
assert.equal(f(four,2),'Auckland 2nd','second innings');
assert.equal(f(four,3),'Central Districts 2nd','fourth innings');

// A side that bats once keeps its plain name, as it always read.
const two=[{team:'India'},{team:'Sri Lanka'}];
assert.equal(f(two,0),'India','single innings keeps the plain name');
assert.equal(f(two,1),'Sri Lanka','other side plain too');

// Ordinals past the second.
assert.equal(f([{team:'A'},{team:'B'},{team:'A'},{team:'B'},{team:'A'}],4),'A 3rd','third innings ordinal');

// Degenerate input never throws or prints "undefined".
assert.equal(f([],0),'','empty innings');
assert.equal(f([{}],0),'','missing team name');

// The tabs must use the label, and the block must survive the page's JS-string
// embedding (no backslash escapes, no control characters).
assert.ok(src.includes('esc(innChipLabel(SCARD.innings,x))'),'the scorecard tabs use the label');
const block=src.slice(start,end);
assert.ok(!/\\/.test(block),'no backslash escapes in the label helper');
assert.ok(!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(block),'no control characters in the label helper');
console.log('innings chip labels: 10 cases passed');
