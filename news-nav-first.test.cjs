const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');
const grab = (from, to) => { const a = src.indexOf(from); assert(a > 0, 'missing ' + from); const b = src.indexOf(to, a); assert(b > a, 'missing end of ' + from); return src.slice(a, b); };
const ctx = vm.createContext({ __name: (f) => f });
vm.runInContext(grab('function szInsertAfterHero(', '__name(szInsertAfterHero, "szInsertAfterHero")'), ctx);

const page = '<html><body><main class="blogwrap"><nav class="blognav" aria-label="Main navigation"><a class="brand" href="/">ScoreZaap</a></nav><section class="hero"><div class="eyebrow">SCOREZAAP NEWS</div><h1>The news.</h1></section><section class="bloggrid"><article class="postcard">Post</article></section></main></body></html>';
const block = '<section class="hero" aria-label="Latest source headlines">Headlines</section>';
const out = ctx.szInsertAfterHero(page, block);

assert.ok(out.includes('Headlines'), 'the block still renders');
assert.ok(out.indexOf('</nav>') < out.indexOf('<h1>'), 'the nav stays above the page title');
assert.ok(out.indexOf('<h1>') < out.indexOf('Headlines'), 'the late block sits below the page title');
assert.ok(out.indexOf('Headlines') < out.indexOf('class="postcard"'), 'the late block sits above the post grid');
assert.equal(out.replace(block, ''), page, 'nothing else in the page changes');

const bare = '<main class="blogwrap"><nav class="blognav"><a href="/">Live scores</a></nav><p>Body</p></main>';
const kept = ctx.szInsertAfterHero(bare, block);
assert.ok(kept.includes('Headlines'), 'the block survives a page with no hero section');
assert.ok(kept.indexOf('</nav>') < kept.indexOf('Headlines'), 'the nav still comes first there');

const noNav = '<main class="blogwrap"><section class="hero"><h1>Title</h1></section></main>';
const fallback = ctx.szInsertAfterHero(noNav, block);
assert.ok(fallback.includes('Headlines'), 'the block survives a page with no nav');
assert.ok(fallback.indexOf('<main') < fallback.indexOf('Headlines'), 'it lands inside main');

// The /news headline list goes through the helper.
assert.ok(src.includes('page2 = szInsertAfterHero(page2, block);'), 'news headlines use the helper');
// The /blog late blocks keep their guard and are inserted once, in a fixed order.
assert.ok(src.includes('if (path === "/blog" && page2 && await szAutoGet(env, "notebook")) late = '), 'the notebook block is still gated on a stored notebook');
assert.ok(src.includes('late = [matchArchive, archive].filter(Boolean).join("");'), 'both blog archives still render');
assert.ok(src.includes('if (late && page2) page2 = szInsertAfterHero(page2, late);'), 'the blog late blocks are inserted once, through the helper');
assert.ok(/notebook"\)\) late = '<section class="hero"><h2>Daily scoreboard notebook<\/h2>[\s\S]*\+ late;/.test(src), 'the notebook leads the blog late blocks');
assert.ok(!/page2\.replace\(\/<main/.test(src), 'no route injects straight after <main> any more');
console.log('news/blog block placement: 14 cases passed');
