// Guard: the live match page rebuilds #app every four seconds, and every pane
// carries the fade-up entrance, so the scorecard dropped to opacity 0 and faded
// back in on each refresh - a visible blink while you were reading it. Sampled
// on 2027-01-01 16:09 IST at 390 wide: 1.00, 1.00, 0.31, 0.95, 1.00 every four
// seconds. The entrance now plays once; later renders paint at full opacity.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

assert.ok(src.includes('#app.nofade .fadeup{animation:none}'),
  'a re-rendered match pane must not replay the fade-up');

const renderStart = src.indexOf('function render(){');
assert.ok(renderStart > 0, 'the match renderer must exist');
const renderEnd = src.indexOf('var MATCH_LOADING', renderStart);
const render = src.slice(renderStart, renderEnd);
assert.ok(/if\(!SZ_RENDERED\)\{SZ_RENDERED=true\}else\{\$\('#app'\)\.classList\.add\('nofade'\)\}/.test(render),
  'the first render animates, every later render marks the page nofade');
assert.ok(render.indexOf('nofade') > render.indexOf("$('#app').innerHTML="),
  'the class is applied after the panes are written');

assert.ok(/var MATCH_LOADING=false,SZ_RENDERED=false;/.test(src), 'the first-render flag starts false');
assert.ok(src.includes("#scores.nofade .card{animation-name:none}"),
  'the board keeps its own no-fade rule');

// The renderer must still parse after the edit: pull the match page script and
// compile it with the globals it expects.
const scriptOpen = src.lastIndexOf('<script>', renderStart);
const scriptClose = src.indexOf('<\\/script>', renderStart);
assert.ok(scriptOpen > 0 && scriptClose > renderStart, 'the match script must close');
const block = src.slice(scriptOpen + 8, scriptClose).replace(/<\\\//g, '</');
new vm.Script(block, { filename: 'match-page.js' });

console.log('match-refresh-no-flicker: ok');
