// Guard: the football match page opened on a Summary tab that held one Status
// row and a pointer to the Timeline. A reader arriving from the board had to
// switch tabs to find the kick-off, the ground or the competition.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function footPanes(d){');
const end = src.indexOf('function espnPanes(d){', start);
assert.ok(start > 0 && end > start, 'footPanes must be extractable');
const block = src.slice(start, end);

function load(tab) {
  const c = vm.createContext({
    CTAB: tab,
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])),
    dt: (d) => 'formatted:' + d,
    irow: (k, v) => (v ? '<div class="irow"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>' : ''),
    timelinePane: () => '<div>timeline</div>',
    statsPane: () => '<div>stats</div>'
  });
  vm.runInContext(block, c);
  return c;
}

// 1. A live match: the summary carries status plus kick-off, venue and competition.
{
  const c = load('Summary');
  const html = c.footPanes({ status: 'IN_PLAY', halfTime: null, date: '2026-12-20T15:00Z', venue: 'Sky Stadium', competition: 'Eredivisie' });
  assert.ok(/Kick-off/.test(html) && /formatted:2026-12-20T15:00Z/.test(html), 'kick-off belongs on the summary');
  assert.ok(/Venue/.test(html) && /Sky Stadium/.test(html), 'venue belongs on the summary');
  assert.ok(/Competition/.test(html) && /Eredivisie/.test(html), 'competition belongs on the summary');
  assert.ok(/Status/.test(html) && /IN_PLAY/.test(html), 'status stays');
  assert.ok(/Timeline/.test(html), 'the pointer to the timeline stays');
}

// 2. A finished match keeps full-time and result, and gains the same details.
{
  const c = load('Summary');
  const html = c.footPanes({ status: 'FINISHED', fullTime: '2 - 1', winner: 'Ajax', date: '2026-12-19T19:00Z', venue: 'Johan Cruijff ArenA', competition: 'Eredivisie' });
  assert.ok(/Full-time/.test(html) && /2 - 1/.test(html));
  assert.ok(/Result/.test(html) && /Ajax/.test(html));
  assert.ok(/Kick-off/.test(html) && /Venue/.test(html));
}

// 3. Unknown venue and competition leave no empty rows behind.
{
  const c = load('Summary');
  const html = c.footPanes({ status: 'IN_PLAY', venue: null, competition: '', date: '2026-12-20T15:00Z' });
  assert.ok(!/Venue/.test(html), 'no empty venue row');
  assert.ok(!/Competition/.test(html), 'no empty competition row');
  assert.ok(/Kick-off/.test(html), 'kick-off still shown');
}

// 4. The Info tab keeps the fuller set it already had.
{
  const c = load('Info');
  const html = c.footPanes({ status: 'IN_PLAY', stage: 'REGULAR SEASON', matchday: 22, date: '2026-12-20T15:00Z', venue: 'Sky Stadium', competition: 'Eredivisie' });
  assert.ok(/Stage/.test(html) && /Matchday/.test(html), 'info keeps stage and matchday');
}

console.log('football-summary-details ok');
