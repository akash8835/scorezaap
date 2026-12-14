const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync('index.js', 'utf8');
const grab = (from, to) => { const a = src.indexOf(from); assert(a > 0, 'missing ' + from); const b = src.indexOf(to, a); assert(b > a, 'missing end of ' + from); return src.slice(a, b); };
const c = vm.createContext({ __name: f => f, __name2: f => f });
vm.runInContext(grab('var SZ_PHOTO_SPORT_ANY', 'async function szCommonsSearch('), c);

const page = (over = {}) => ({
  title: over.title || 'File:Jeremiah Smith (NYPL b13049824-424695).jpg',
  imageinfo: [{
    mime: 'image/jpeg', width: 900, thumbwidth: 800, thumbheight: 640,
    thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/x/900px-a.jpg',
    descriptionurl: 'https://commons.wikimedia.org/wiki/File:a.jpg',
    extmetadata: {
      LicenseShortName: { value: over.lic || 'Public domain' },
      LicenseUrl: { value: over.licUrl || '' },
      Artist: { value: over.artist || 'Some Artist' },
      ObjectName: { value: over.objectName || '' },
      ImageDescription: { value: over.desc || '' },
      Categories: { value: over.cats || '' },
      Restrictions: { value: '' },
      UsageTerms: { value: '' },
    },
  }],
});

// A namesake archival scan must never stand in for a named sportsperson.
const archival = page({ cats: 'Jeremiah Smith|Images uploaded by Fæ|PD-scan (PD-old-70)|Images from the New York Public Library|CC-PD-Mark' });
assert.equal(c.szVerifyCommons(archival, ['jeremiah', 'smith'], c.SZ_PHOTO_SPORT_ANY, true), null, 'archival scan is rejected for a subject claim');
assert.ok(c.szVerifyCommons(archival, ['jeremiah', 'smith'], null, false), 'the same file is still usable as a generic fallback');

// A modern sport photo with a CC0 licence served over http must be accepted.
const modern = page({ title: 'File:Jeremiah Smith 2024.jpg', lic: 'CC0', licUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en', cats: 'CC-Zero|2024 Ohio State Buckeyes football team|Jeremiah Smith (American football)' });
const ok = c.szVerifyCommons(modern, ['jeremiah', 'smith'], c.SZ_PHOTO_SPORT_ANY, true);
assert.ok(ok, 'CC0 photo with an http licence url is accepted');
assert.match(ok.licenceUrl, /^https:\/\/creativecommons\.org\//, 'licence url is normalised to https');

// A subject photo has to be sport-tagged at all, so a namesake with no sport term is skipped.
const nonSport = page({ cats: 'Jeremiah Smith|Prosecutors' });
assert.equal(c.szVerifyCommons(nonSport, ['jeremiah', 'smith'], c.SZ_PHOTO_SPORT_ANY, true), null, 'no sport term means no subject photo');

// Plain sport photos are unaffected.
const cricket = page({ title: 'File:Cricket 6.jpg', lic: 'CC BY-SA 4.0', licUrl: 'https://creativecommons.org/licenses/by-sa/4.0', cats: 'Shubman Gill|Cricket World Cup 2023' });
assert.ok(c.szVerifyCommons(cricket, ['shubman', 'gill'], ['cricket'], true), 'a real cricket photo still passes');
console.log('5 subject-photo cases passed');

// Descriptor and place phrases are not people, so they must not become a
// "File photo of X" credit or pull a club photo in place of the named person.
const c2 = vm.createContext({ __name: f => f, __name2: f => f });
vm.runInContext(grab('var SZ_NAME_STOP', 'function szCandidates(') + grab('function szCandidates(', 'var SZ_LICENCE_OK'), c2);
assert.ok(!c2.szCandidates('Former LSU coach Brian Kelly takes over at Western Michigan on five-year contract').includes('Former LSU'), 'a descriptor phrase is not a name');
assert.ok(c2.szCandidates('Former LSU coach Brian Kelly takes over at Western Michigan on five-year contract').includes('Brian Kelly'), 'the real name survives');
assert.ok(!c2.szCandidates('Ohio State receiver Jeremiah Smith sweeps Heisman voting regions').includes('Ohio State'), 'a school name is not a name');
assert.ok(c2.szCandidates('Ohio State receiver Jeremiah Smith sweeps Heisman voting regions').includes('Jeremiah Smith'), 'the player name survives');
console.log('4 candidate-name cases passed');

// A country or a national side is not a person, so it cannot own a subject photo.
assert.ok(!c2.szCandidates('Sri Lanka name squad for the Asia Cup opener').includes('Sri Lanka'), 'a country is not a name');
assert.ok(!c2.szCandidates('South Africa clinch the series in Cape Town').includes('South Africa'), 'another country is not a name');
assert.ok(!c2.szCandidates('West Indies Women win the third T20I').includes('West Indies'), 'a side is not a name');
assert.ok(c2.szCandidates('Michael Jordan returns to the court').includes('Michael Jordan'), 'a surname that is also a country name still counts');
console.log('4 place-name cases passed');

// A stored subject label that is now known to be wrong is re-checked first,
// instead of waiting for a pass over the whole feed.
const c3 = vm.createContext({ __name: f => f, __name2: f => f });
vm.runInContext(grab('var SZ_PHOTO_SPORT_ANY', 'async function szCommonsSearch(') + grab('var SZ_NAME_STOP', 'var SZ_LICENCE_OK') + grab('function szBadSubjectLabel(', 'var SZ_LICENCE_OK'), c3);
assert.equal(c3.szBadSubjectLabel({ kind: 'subject', label: 'Sri Lanka' }), true, 'a country label is stale');
assert.equal(c3.szBadSubjectLabel({ kind: 'subject', label: 'Former LSU' }), true, 'a descriptor label is stale');
assert.equal(c3.szBadSubjectLabel({ kind: 'subject', label: 'Brian Kelly' }), false, 'a person label is fine');
assert.equal(c3.szBadSubjectLabel({ kind: 'sport', label: 'cricket match' }), false, 'illustrative labels are not affected');
assert.equal(c3.szBadSubjectLabel(null), false, 'no photo is not stale');
console.log('5 stale-label cases passed');

// A subject photo has to carry a Commons category for that person, so a club,
// a ground or any other namesake cannot stand in for them.
assert.equal(c.szCommonsCategoryNamesPerson('Nottingham Forest F.C.|The City Ground', 'Nottingham Forest'), false, 'a club category is not a person');
assert.equal(c.szCommonsCategoryNamesPerson('Jeremiah Smith (American football)|2024 Ohio State Buckeyes football team', 'Jeremiah Smith'), true, 'a disambiguated person category counts');
assert.equal(c.szCommonsCategoryNamesPerson('Virat Kohli|Cricket', 'Virat Kohli'), true, 'a plain person category counts');
const clubPage = page({ title: 'File:City Ground.jpg', cats: 'Nottingham Forest F.C.|The City Ground', lic: 'CC BY-SA 4.0', licUrl: 'https://creativecommons.org/licenses/by-sa/4.0' });
assert.equal(c.szVerifyCommons(clubPage, ['nottingham', 'forest'], ['football'], 'Nottingham Forest'), null, 'a club photo is rejected as a subject');
const personPage = page({ title: 'File:Jeremiah Smith 2024.jpg', cats: 'Jeremiah Smith (American football)|CC-Zero', lic: 'CC0', licUrl: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en' });
assert.ok(c.szVerifyCommons(personPage, ['jeremiah', 'smith'], ['football'], 'Jeremiah Smith'), 'a real person photo still passes');
console.log('5 category-identity cases passed');

// A stop word anywhere in the phrase rules it out, not only in a two-word name.
assert.ok(!c2.szCandidates('Vijay Hazare Trophy round-up as teams chase semis').includes('Vijay Hazare Trophy'), 'a tournament name is not a person');
assert.ok(c2.szCandidates('Shedeur Sanders throws for three touchdowns').includes('Shedeur Sanders'), 'a plain two-word name survives');
assert.equal(c3.szBadSubjectLabel({ kind: 'subject', label: 'Vijay Hazare Trophy' }), true, 'a stored tournament label is stale');
assert.equal(c3.szBadSubjectLabel({ kind: 'subject', label: 'Deion Sanders' }), false, 'a stored person label is fine');
console.log('4 multi-word cases passed');
