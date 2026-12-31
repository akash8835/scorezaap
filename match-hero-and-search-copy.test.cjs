// Guard: two readability defects a visitor actually meets.
// 1. On a phone the match hero printed the score at a fixed 30px between two
//    44px logos, so "PHX 121 - 117 PHI" broke across two lines mid-score. The
//    score now scales with the viewport, never breaks, and the logos shrink on
//    narrow screens.
// 2. The header search suggestion printed the football provider's raw
//    "FINISHED" beside a finished football result; every other surface says FT.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

// 1. The hero score is fluid and does not wrap inside a score.
const big = /\.bigscore\{([^}]*)\}/.exec(src);
assert.ok(big, '.bigscore must be styled');
assert.ok(/clamp\(19px,5\.6vw,30px\)/.test(big[1]), 'the score scales with the viewport');
assert.ok(/white-space:nowrap/.test(big[1]), 'the score never breaks mid-score');
assert.ok(!/font:700 30px/.test(big[1]), 'the fixed 30px size is gone');
assert.ok(/@media\(max-width:420px\)\{\.scoreblock\{gap:9px\}\.scoreblock img\{width:34px;height:34px\}\}/.test(src),
  'narrow screens shrink the gap and the logos so the score fits one line');

// 2. The search suggestion speaks the same words as the rest of the site.
const start = src.indexOf("r.innerHTML=ms.slice(0,6)");
assert.ok(start > 0, 'the search suggestion renderer must exist');
const line = src.slice(start, src.indexOf("}).join('');", start));
assert.ok(/var st=String\(m\.statusText\|\|m\.status\|\|''\);/.test(line), 'the suggestion reads the status once');
assert.ok(/if\(m\.sport==='football'\)\{var u=st\.toUpperCase\(\);/.test(line),
  'a football suggestion translates the provider enum');
assert.ok(/if\(u==='FINISHED'\|\|u==='FT'\)st='FT';/.test(line), 'a finished football suggestion says FT');
assert.ok(/u==='TIMED'\|\|u==='SCHEDULED'\|\|u==='NS'\)st='Scheduled'/.test(line),
  'a not-yet-started football suggestion says Scheduled, not TIMED');
assert.ok(/u==='IN_PLAY'\|\|u==='LIVE'\)st='Live'/.test(line), 'an in-play suggestion says Live');
assert.ok(/<small>'\+st\+'<\/small>/.test(line), 'and prints the normalised word');

// The emitted search script must still parse: pull the block and run it.
const scriptOpen = src.lastIndexOf('<script>', start);
const scriptClose = src.indexOf('</script>', start);
assert.ok(scriptOpen > 0 && scriptClose > start, 'the search script must close');
const block = src.slice(scriptOpen + 8, scriptClose);
new vm.Script(block, { filename: 'search.js' });

console.log('match-hero-and-search-copy: ok');
