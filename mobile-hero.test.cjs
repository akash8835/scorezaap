// On a phone the scoreboard hero was a squeeze: the heading shared one row with
// two right-aligned snippets, so "Live scores. Every sport." and the board age
// wrapped into three narrow lines each. The tagline repeats the header's own
// subtitle, so on a small screen it is dropped and the hero stacks, leaving the
// age line on its own full-width row. Desktop keeps both.
const fs = require('node:fs');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('const SZ_PREMIUM_CSS = "');
assert.ok(start > 0, 'premium CSS not found');
const end = src.indexOf('";\n', start);
const css = src.slice(start, end);

const m = /@media\(max-width:640px\)\{\.score-intro\{flex-direction:column[^}]*\}[^}]*\}[^}]*\}[^}]*\}[^}]*\}/.exec(css);
assert.ok(m, 'mobile hero rule missing');

const rule = m[0];
assert.ok(/\.score-intro>p:not\(#szAge\)\{display:none\}/.test(rule), 'the tagline is the paragraph that gets dropped, not the age line');
assert.ok(/\.score-intro\{flex-direction:column/.test(rule), 'the hero stacks on small screens');
assert.ok(/text-align:left/.test(rule), 'the age line is no longer right-aligned in a narrow column');

// The age element the script appends keeps its id, so the selector still targets it.
assert.ok(src.includes("el.id='szAge'"), 'szAge element missing');
// Desktop keeps the tagline: the hide rule only ever appears inside a max-width block.
const hide = css.indexOf('.score-intro>p:not(#szAge){display:none}');
const mediaBefore = css.lastIndexOf('@media(max-width:640px)', hide);
assert.ok(mediaBefore > 0 && hide > mediaBefore, 'hide rule must sit inside the mobile media query');

console.log('mobile-hero ok');
