// A completed innings sometimes reached the match page with no overs figure, so
// the page printed "KAR: 371/5 ( overs)" - an empty slot where a reader expects
// "50". Two things had to hold: the server-rendered line must not print an empty
// slot, and a row that arrives without overs must keep the figure the board or
// the previous detail copy already had.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');

// 1. The overs-recovery helper.
{
  const start = src.indexOf('function szFillInningsOvers(');
  assert.ok(start > 0, 'szFillInningsOvers missing');
  const end = src.indexOf('\n}', start) + 2;
  const ctx = { szCricketSameSide: (a, b) => {
    const key = (x) => String(x || '').toLowerCase().replace(/\s+\d+$/, '').trim();
    return key(a) === key(b);
  } };
  vm.createContext(ctx);
  vm.runInContext(src.slice(start, end) + '\nthis.szFillInningsOvers = szFillInningsOvers;', ctx);
  const fill = ctx.szFillInningsOvers;

  const rows = [
    { inning: 'KAR', r: 371, w: 5, o: null },
    { inning: 'PDC', r: 74, w: 0, o: 15 }
  ];
  const board = [{ inning: 'KAR 1', r: 371, w: 5, o: '50' }];
  const out = fill(rows, [board, [{ inning: 'PDC', r: 60, w: 0, o: 12 }]]);
  assert.equal(out[0].o, '50', 'a missing overs figure comes from the board row: ' + JSON.stringify(out[0]));
  assert.equal(out[1].o, 15, 'a known figure is never replaced');

  // A row with no source stays without overs rather than inventing one.
  const lonely = fill([{ inning: 'XYZ', r: 10, w: 1, o: null }], [[], []]);
  assert.equal(lonely[0].o, null, 'no invented overs');

  // Overs of 0 are a real value, not a missing one.
  const zero = fill([{ inning: 'KAR', r: 0, w: 0, o: '0' }], [board]);
  assert.equal(zero[0].o, '0', 'a zero-over row is left alone');
}

// 2. The server-rendered innings list must not print an empty slot.
{
  const start = src.indexOf('d.innings.map((i) => "<li>"');
  assert.ok(start > 0, 'SSR innings list missing');
  const end = src.indexOf('.join("") + "</ul>"', start);
  const line = src.slice(src.lastIndexOf('h += "<ul>"', start), end + 20);
  const ssrEsc = (s) => String(s == null ? '' : s);
  const ctx = { ssrEsc };
  vm.createContext(ctx);
  vm.runInContext('const d = { innings: [{ inning: "KAR", r: 371, w: 5, o: null }, { inning: "PDC", r: 74, w: 0, o: 15 }] }; let h = ""; ' + line + '; this.h = h;', ctx);
  assert.ok(ctx.h.indexOf('( overs)') < 0, 'no empty overs slot: ' + ctx.h);
  assert.ok(ctx.h.indexOf('KAR: 371/5<') >= 0, 'the innings without overs still prints its score');
  assert.ok(ctx.h.indexOf('PDC: 74/0 (15 overs)') >= 0, 'a known figure still prints');
}

console.log('innings-overs-slot ok');
