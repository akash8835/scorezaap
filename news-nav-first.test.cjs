const fs = require('node:fs'), assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');
const lines = src.split('\n').filter((l) => l.includes('page2 = page2.includes("</nav>")'));
assert.equal(lines.length, 2, 'both late blocks (news headlines, blog notebook) anchor on the nav');

// Run the statement as written against a page shaped like the real templates:
// <main class="blogwrap"><nav ...></nav><section class="hero">editorial</section></main>
const page = '<html><body><main class="blogwrap"><nav class="blognav" aria-label="Main navigation"><a class="brand" href="/">ScoreZaap</a><a href="/">Live scores</a></nav><section class="hero" id="editorial">Editorial</section></main></body></html>';
const run = (stmt, block) => Function('page2', 'block', stmt + '; return page2;')(page, block);

const newsStmt = lines[0].trim();
const news = run(newsStmt, '<section class="hero" aria-label="Latest source headlines" id="headlines">Headlines</section>');
assert.ok(news.includes('id="headlines"'), 'the headline block still renders');
assert.ok(news.indexOf('</nav>') < news.indexOf('id="headlines"'), 'the site nav stays above the headline block');
assert.ok(news.indexOf('id="headlines"') < news.indexOf('id="editorial"'), 'headlines sit above the editorial list');
assert.ok(news.indexOf('<main') < news.indexOf('</nav>'), 'the nav is still the first thing in main');

const blogStmt = lines[1].trim();
const blog = run(blogStmt, '');
assert.ok(blog.includes('Daily scoreboard notebook'), 'the notebook block still renders');
assert.ok(blog.indexOf('</nav>') < blog.indexOf('Daily scoreboard notebook'), 'the site nav stays above the notebook block');
assert.ok(blog.indexOf('Daily scoreboard notebook') < blog.indexOf('id="editorial"'), 'the notebook sits above the editorial list');

// A page without a nav keeps the old top-of-main placement instead of losing the block.
const bare = '<main class="blogwrap"><section class="hero" id="editorial">Editorial</section></main>';
const kept = Function('page2', 'block', newsStmt + '; return page2;')(bare, '<section id="headlines">Headlines</section>');
assert.ok(kept.includes('id="headlines"'), 'the block survives a template without a nav');
console.log('news/blog nav placement: 9 cases passed');
