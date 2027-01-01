// Guard: /api/automation-health flagged the football board stale every few
// minutes because it compared every board against a flat five-minute ceiling.
// Football is written on the 1,21,41 cron, so up to twenty minutes between
// writes is normal - on 2027-01-01 06:18Z it reported board_stale ['football']
// at age 219 s while the board was fresh by the site's own rule. A health
// signal that cries wolf stops being read.
const fs = require('node:fs');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

const marker = 'const boardCeil = { football: 22 * 60 };';
assert.ok(src.includes(marker), 'each board carries the ceiling its refresh interval implies');

const line = src.split('\n').find((l) => l.includes('boardStale = Object.keys(liveBoard.stale)')) || '';
assert.ok(line.includes('(boardCeil[bk] || 300)'), 'a board without its own ceiling keeps the five-minute rule');
assert.ok(!line.includes('> 300));'), 'the flat five-minute comparison is gone');
assert.ok(line.includes('liveBoard.stale[bk] ||'), 'a board the site itself calls stale is still reported');

const ceil = Number(/football: (\d+) \* 60/.exec(marker)[1]);
assert.ok(ceil * 60 > 20 * 60, 'the football ceiling is longer than its twenty-minute refresh interval');
assert.ok(ceil * 60 <= 30 * 60, 'but not so long that a genuinely stopped football job hides');

console.log('board-stale-ceiling: ok');
