const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const start=src.indexOf('function matchSSR(sport, j) {'),end=src.indexOf('__name(matchSSR, "matchSSR");',start);
assert(start>0&&end>start,'matchSSR() must be extractable');
const ssrEsc=x=>String(x==null?'':x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// The site's own IST formatter, so the test fails if the header stops using it.
const szDailyTimeLabel=iso=>{const d=new Date(iso);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(d):''};
const c=vm.createContext({ssrEsc,szDailyTimeLabel,console});
// matchSSR now labels football statuses through this helper, so it has to be
// in the context with it.
const hStart=src.indexOf('function szFootStatusWord(status, compact) {');
const hEnd=src.indexOf('\n}\n',hStart)+3;
assert(hStart>0&&hEnd>hStart,'szFootStatusWord() must be extractable');
vm.runInContext(src.slice(hStart,hEnd),c);
vm.runInContext(src.slice(start,end),c);

// The server-rendered header used to print the provider's raw ISO stamp.
const html=c.matchSSR('cricket',{detail:{title:'Australia vs New Zealand',status:'Day 3: Lunch Break',date:'2026-12-09T02:20:00.000Z'}});
assert(html.includes('<h1>Australia vs New Zealand</h1>'),'title still renders');
assert(!html.includes('2026-12-09T02:20:00.000Z'),'raw ISO start time must not reach the page');
assert(html.includes('IST'),'start time is labelled in IST');
assert(/\b9 Dec 2026\b/.test(html),'start date reads as a date');

// No start time in the payload means no stray label.
let h2=c.matchSSR('football',{detail:{title:'A at B',status:'FT'}});
assert(!h2.includes('IST')&&!h2.includes('Invalid'),'no date line without a date');

// An unparseable date is dropped rather than printed raw.
h2=c.matchSSR('cricket',{detail:{title:'A vs B',date:'not-a-date'}});
assert(!h2.includes('not-a-date'),'unparseable date is not printed');
console.log('3 match SSR date cases passed');
