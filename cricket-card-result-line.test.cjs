// Guard: a finished cricket card used to print the FT pill, both innings and the
// venue, leaving the reader to work out who won by comparing totals - even though
// the provider's own status already says "Thailand won by 20 runs". The card now
// carries that line. It must never invent one: a live match, a bare "Finished"
// status, or another sport gets no result line at all.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
const start = src.indexOf('function matchCard(m,i){');
const end = src.indexOf('function szTidyTitle(t){', start);
assert.ok(start > 0 && end > start, 'matchCard must be extractable');
const code = src.slice(src.indexOf('function innLabel(raw){'),src.indexOf('function matchCard(m,i){')) + src.slice(start, end);

const c = vm.createContext({
  String,
  Math,
  Date,
  Number,
  esc: (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])),
  localTime: () => '7:30 PM',
  cardStatusText: (m) => m.statusText || '',
  teamRow: (t, score) => '<div class="tm">' + String((t && (t.short || t.name)) || '') + (score ? ':' + score : '') + '</div>'
});
vm.runInContext(code, c);
const card = (over) => c.matchCard({
  id: 'cbz_1',
  sport: 'cricket',
  status: 'finished',
  statusText: 'Thailand won by 20 runs',
  home: { short: 'THAI' },
  away: { short: 'PHI' },
  scores: [{ inning: 'THAI 1', value: '152/7 (20)' }, { inning: 'PHI 1', value: '132/8 (20)' }],
  venue: 'Terddhai Cricket Ground',
  ...over
}, 0);

// 1. A finished cricket result is stated on the card, above the venue.
{
  const html = card();
  assert.match(html, /<div class="res">Thailand won by 20 runs<\/div>/);
  assert.ok(html.indexOf('class="res"') < html.indexOf('class="venue"'), 'the result sits above the venue');
  assert.ok(html.indexOf('152/7 (20)') < html.indexOf('class="res"'), 'and below both innings');
}

// 2. A tie and a no-result read the same way; they are results too.
assert.match(card({ statusText: 'Match tied' }), /<div class="res">Match tied<\/div>/);
assert.match(card({ statusText: 'No result' }), /<div class="res">No result<\/div>/);

// 3. A bare status is not a result sentence, so nothing is added.
for (const bare of ['Finished', 'FT', 'Result', 'Abandoned', '  finished  ']) {
  assert.doesNotMatch(card({ statusText: bare }), /class="res"/, 'no result line for "' + bare + '"');
}
assert.doesNotMatch(card({ statusText: '' }), /class="res"/);
assert.doesNotMatch(card({ statusText: null }), /class="res"/);

// 4. A live match keeps its existing status line and gains no result line.
{
  const html = card({ status: 'live', statusText: 'Thailand need 20 off 12' });
  assert.doesNotMatch(html, /class="res"/);
  assert.match(html, /class="stxt">Thailand need 20 off 12/);
}

// 5. Another sport's finished card is untouched: "FT" on football says nothing more.
{
  const html = card({ sport: 'football', statusText: 'FT', scores: [{ value: '1 - 2' }] });
  assert.doesNotMatch(html, /class="res"/);
}

// 6. The text is escaped, so a provider string cannot inject markup.
{
  const html = card({ statusText: 'Thailand won <script>alert(1)</script>' });
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.match(html, /&lt;script&gt;/);
}
