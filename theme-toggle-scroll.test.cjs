// Guard: the floating theme button sat on top of the match stats table on a
// phone - at 390 wide its 38px circle covered the right-hand value column
// (measured x 334-372 over values ending at 368), hiding a real number at that
// scroll position. It now steps out of the way while the reader scrolls down
// and comes back on the first scroll up, so the control is still one gesture
// away and never covers a score.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

const styleBlocks = src.split('<style>#thbtn{').length - 1;
assert.ok(styleBlocks >= 5, 'every page template still ships the theme button style');
const away = src.split('#thbtn.szaway{opacity:0;transform:translateY(8px);pointer-events:none}').length - 1;
assert.equal(away, styleBlocks, 'every theme button style hides the button while scrolling');
assert.ok(/opacity:\.92;transition:opacity \.18s ease,transform \.18s ease\}/.test(src),
  'the button fades instead of disappearing between frames');

const scripts = src.split('<script>(function(){var b=document.getElementById(\'thbtn\')').length - 1;
assert.ok(scripts >= 5, 'every page template still wires the theme button');
const listeners = src.split("window.addEventListener('scroll',function(){var y=window.scrollY||document.documentElement.scrollTop||0;").length - 1;
assert.equal(listeners, scripts, 'every theme button follows the scroll');
assert.equal(src.split("if(y>ly+8&&y>120){b.classList.add('szaway')}else if(y<ly-8||y<80){b.classList.remove('szaway')}ly=y},{passive:true})").length - 1,
  scripts, 'a downward scroll hides it and any upward scroll brings it back');
assert.ok(/var b=document\.getElementById\('thbtn'\),ly=0;/.test(src), 'the last scroll position is remembered per page');

// Each emitted theme script must still parse: pull every block and compile it.
let from = 0;
let checked = 0;
for (;;) {
  const open = src.indexOf("<script>(function(){var b=document.getElementById('thbtn')", from);
  if (open < 0) break;
  const close = src.indexOf('<\\/script>', open);
  assert.ok(close > open, 'the theme script must close');
  const block = src.slice(open + 8, close).replace(/<\\\//g, '</');
  new vm.Script(block, { filename: 'theme-' + checked + '.js' });
  checked++;
  from = close + 1;
}
assert.ok(checked >= 5, 'every theme script was compiled');

console.log('theme-toggle-scroll: ok');
