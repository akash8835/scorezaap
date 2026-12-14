const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('index.js','utf8');
const grab=(from,to)=>{const a=src.indexOf(from);assert(a>0,'missing '+from);const b=src.indexOf(to,a);assert(b>a,'missing end of '+from);return src.slice(a,b);};
const szBlogEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const szIstStamp=()=>'';
const szItemCredit=()=>'Source: example';
const c=vm.createContext({szBlogEsc,szIstStamp,szItemCredit,__name:f=>f,__name2:f=>f});
vm.runInContext(grab('function szHeadlineBlock(', '__name(szHeadlineBlock, "szHeadlineBlock")'), c);

const items=[1,2,3,4].map(i=>({link:'https://example.com/'+i,title:'Story '+i,published:'2026-12-14T04:00:00.000Z'}));
const html=c.szHeadlineBlock({items},{});
assert.ok(/@media\(min-width:1080px\)/.test(html),'wide screens get the two-column rule');
assert.ok(/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(html),'the headline list becomes two columns');
assert.ok(html.includes('section.hero li figure img{max-width:100%!important}'),'hero images shrink to the column');
for (const i of [1,2,3,4]) assert.ok(html.includes('Story '+i),'every headline still renders');
assert.ok(html.includes('<section class="hero" aria-label="Latest source headlines">'),'the hero section is unchanged');
const empty=c.szHeadlineBlock({items:[]},{});
assert.ok(!empty.includes('grid-template-columns'),'the waiting state carries no layout rule');
console.log('5 hero-column cases passed');
