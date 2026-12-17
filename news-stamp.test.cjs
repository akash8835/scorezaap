const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const grab=(from,to)=>{const a=src.indexOf(from);assert(a>0,'missing '+from);const b=src.indexOf(to,a);assert(b>a,'missing end of '+from);return src.slice(a,b);};
const szBlogEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const szDailyTimeLabel=iso=>{const d=new Date(iso);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(d):''};
const szItemCredit=()=>'Source: example';
const c=vm.createContext({szBlogEsc,szDailyTimeLabel,szItemCredit,__name:f=>f,__name2:f=>f});
vm.runInContext(grab('function szIstStamp(', 'async function szNotebookPage('),c);

// A headline row must read as a time, not as the feed's ISO stamp.
const html=c.szHeadlineBlock({items:[{link:'https://example.com/a',title:'Joshua beats Fury',published:'2026-12-12T04:32:38.000Z'}]},{});
assert.ok(html.includes('IST'),'headline shows an IST time');
assert.ok(!html.includes('2026-12-12T04:32:38.000Z</'),'raw ISO is not the visible text');
assert.ok(html.includes('datetime="2026-12-12T04:32:38.000Z"'),'raw stamp stays in datetime');
assert.ok(/12 Dec 2026/.test(html),'date reads normally');

// A row without a usable stamp shows no empty time element.
const bare=c.szHeadlineBlock({items:[{link:'https://example.com/b',title:'No stamp'}]},{});
assert.ok(!bare.includes('<time'),'no empty time element');
assert.ok(bare.includes('No stamp'),'headline still renders');

// An unparseable stamp is dropped rather than printed raw.
const bad=c.szHeadlineBlock({items:[{link:'https://example.com/c',title:'Bad stamp',published:'not-a-date'}]},{});
assert.ok(!bad.includes('not-a-date'),'unparseable stamp is not printed');

// The stamp helper itself.
assert.equal(c.szIstStamp('2026-12-12T04:32:38.000Z'),'12 Dec 2026, 10:02 am IST');
assert.equal(c.szIstStamp(''),'');
assert.equal(c.szIstStamp('nope'),'');
console.log('4 readable-stamp cases passed');
