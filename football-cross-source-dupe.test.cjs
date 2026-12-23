// Guard: the same fixture arrives from two feeds with different ids and
// different spellings ("FC Bayern München vs SV Werder Bremen" from
// football-data, "Werder Bremen at Bayern Munich" from ESPN), so matching ids
// alone put one match on the board twice. These are the pairs that were really
// duplicated on the live board and on /sports/football, plus the near misses
// that must stay separate.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const src = fs.readFileSync('index.js', 'utf8');
// The helpers live inside fetchFootball so the other football tests, which
// extract that function on its own, keep working.
const block = src.slice(src.indexOf('function szFootNameText'), src.indexOf('const df = new Date(Date.now() - 2 * 864e5)'));
assert.ok(block.includes('function szFootDropCrossSourceDupes'), 'dedupe helpers missing');
assert.ok(src.indexOf('async function fetchFootball(') < src.indexOf('function szFootNameText'), 'helpers belong inside fetchFootball');
const c = vm.createContext({ console: { log: () => {} }, Set, String, Array, Date, isFinite, Math, __name: (f) => f, __name2: (f) => f });
vm.runInContext(block, c);

const fd = (id, home, away, start, status, score) => ({
  id: String(id), sport: 'football', title: home + ' vs ' + away,
  home: { name: home, short: 'H' }, away: { name: away, short: 'A' },
  status, statusText: status === 'live' ? "48'" : 'FT', scores: score ? [{ inning: '', value: score }] : [],
  start
});
const espn = (id, home, away, start, status, score) => ({
  id: 'soccer/all:' + id, sport: 'football', title: away + ' at ' + home,
  home: { name: home, short: 'H' }, away: { name: away, short: 'A' },
  status, statusText: status === 'live' ? "48'" : 'FT', scores: score ? [{ inning: '', value: score }] : [],
  start
});

// 1. The pairs seen on the live board must collapse to one row each.
{
  const rows = [
    fd(558794, 'Telstar 1963', 'Willem II Tilburg', '2026-12-18T19:00:00Z', 'live', '2 - 0'),
    espn(401875503, 'Telstar', 'Willem II', '2026-12-18T19:00Z', 'live', 'TEL 2 - 0 WIL'),
    fd(565894, 'FC Bayern M\u00fcnchen', 'SV Werder Bremen', '2026-12-18T19:30:00Z', 'live', '1 - 0'),
    espn(401884700, 'Bayern Munich', 'Werder Bremen', '2026-12-18T19:30Z', 'live', 'BAY 1 - 0 BRE'),
    fd(558486, 'US Lecce', 'FC Internazionale Milano', '2026-12-18T19:45:00Z', 'upcoming', ''),
    espn(401874996, 'Lecce', 'Internazionale', '2026-12-18T19:45Z', 'live', 'LEC 0 - 0 INT'),
    fd(562021, 'West Bromwich Albion FC', 'Sheffield United FC', '2026-12-18T20:00:00Z', 'upcoming', ''),
    espn(401880078, 'West Bromwich Albion', 'Sheffield United', '2026-12-18T20:00Z', 'upcoming', '')
  ];
  const out = c.szFootDropCrossSourceDupes(rows);
  assert.equal(out.length, 4, 'four fixtures, got ' + out.length + ': ' + out.map((m) => m.title).join(' | '));
  const tel = out.filter((m) => /Telstar|Willem/.test(m.title));
  assert.equal(tel.length, 1, 'one Telstar card');
  // 2. A live reading wins over the other feed's stale upcoming row.
  const lec = out.filter((m) => /Lecce|Internazionale/.test(m.title));
  assert.equal(lec.length, 1);
  assert.equal(lec[0].status, 'live', 'the live row is the one kept');
}

// 3. Two different fixtures kicking off together must both survive: Manchester
//    United and Manchester City both play Liverpool at 15:00.
{
  const rows = [
    fd(1, 'Manchester United FC', 'Liverpool FC', '2026-12-19T15:00:00Z', 'upcoming', ''),
    fd(2, 'Manchester City FC', 'Liverpool FC', '2026-12-19T15:00:00Z', 'upcoming', ''),
    espn(11, 'Manchester United', 'Liverpool', '2026-12-19T15:00Z', 'upcoming', ''),
    espn(12, 'Manchester City', 'Liverpool', '2026-12-19T15:00Z', 'upcoming', '')
  ];
  const out = c.szFootDropCrossSourceDupes(rows);
  assert.equal(out.length, 2, 'two distinct fixtures survive, got ' + out.length);
  assert.ok(out.some((m) => /United/.test(m.title)));
  assert.ok(out.some((m) => /City/.test(m.title)));
}

// 4. Same club name, different fixture: Jong AZ and Jong Ajax at the same time.
{
  const rows = [
    espn(21, 'Jong AZ', 'Helmond Sport', '2026-12-18T19:00Z', 'live', 'AZ 1 - 0 HEL'),
    espn(22, 'Jong Ajax', 'RKC Waalwijk', '2026-12-18T19:00Z', 'live', 'AJA 0 - 0 RKC'),
    fd(21, 'Jong AZ', 'Helmond Sport', '2026-12-18T19:00:00Z', 'live', '1 - 0')
  ];
  const out = c.szFootDropCrossSourceDupes(rows);
  assert.equal(out.length, 2, 'only the real duplicate pair merges');
}

// 5. Rows from the same feed are never merged with each other, and kickoffs
//    more than twenty minutes apart are different matches.
{
  const rows = [
    fd(31, 'Arsenal FC', 'Chelsea FC', '2026-12-19T15:00:00Z', 'upcoming', ''),
    fd(32, 'Arsenal FC', 'Chelsea FC', '2026-12-19T18:00:00Z', 'upcoming', ''),
    espn(31, 'Arsenal', 'Chelsea', '2026-12-19T21:00Z', 'upcoming', '')
  ];
  const out = c.szFootDropCrossSourceDupes(rows);
  assert.equal(out.length, 3, 'different kickoff times stay separate');
}

// 5b. A two-letter club name is still a name: AZ Alkmaar and AZ are one club.
{
  const rows = [
    fd(558800, 'SBV Excelsior', 'AZ', '2026-12-19T15:30:00Z', 'live', '0 - 1'),
    espn(401875511, 'Excelsior', 'AZ Alkmaar', '2026-12-19T15:30Z', 'live', 'EXC 0 - 1 AZ')
  ];
  const out = c.szFootDropCrossSourceDupes(rows);
  assert.equal(out.length, 1, 'Excelsior-AZ must merge, got ' + out.map((m) => m.title).join(' | '));
}

// 6. Diacritics and club words do not block a merge.
{
  assert.ok(c.szFootSameTeam('FC Bayern M\u00fcnchen', 'Bayern Munich'));
  assert.ok(c.szFootSameTeam('West Bromwich Albion FC', 'West Bromwich Albion'));
  assert.ok(!c.szFootSameTeam('Manchester United', 'Manchester City'));
  assert.ok(!c.szFootSameTeam('Real Madrid', 'Real Sociedad'));
}

// 7. One feed shortens a club to its initials: football-data said "Sporting
//    Clube de Portugal vs GD Estoril Praia", ESPN said "Estoril at Sporting
//    CP", and both cards went up for the same 20:45 kickoff.
{
  const rows = [
    fd(567385, 'Sporting Clube de Portugal', 'GD Estoril Praia', '2026-12-22T20:45:00Z', 'finished', '3 - 1'),
    espn(401885358, 'Sporting CP', 'Estoril', '2026-12-22T20:45Z', 'finished', 'SCP 3 - 1 EPF')
  ];
  const out = c.szFootDropCrossSourceDupes(rows);
  assert.equal(out.length, 1, 'one Sporting-Estoril card, got ' + out.map((m) => m.title).join(' | '));
  assert.ok(c.szFootSameTeam('Sporting CP', 'Sporting Clube de Portugal'));
}

// 8. Initials must not merge different clubs, and a bare abbreviation is not
//    enough on its own to call two rows the same fixture.
{
  assert.ok(!c.szFootSameTeam('Sporting CP', 'Sporting Kansas City'));
  assert.ok(!c.szFootSameTeam('AZ', 'Almere City'));
  const rows = [
    fd(41, 'Sporting Kansas City', 'Portland Timbers', '2026-12-20T01:00:00Z', 'finished', '1 - 0'),
    espn(51, 'Sporting CP', 'Estoril', '2026-12-20T01:00Z', 'finished', 'SCP 2 - 0 EPF')
  ];
  const out = c.szFootDropCrossSourceDupes(rows);
  assert.equal(out.length, 2, 'two different Sporting fixtures stay separate');
}

console.log('football-cross-source-dupe ok');
