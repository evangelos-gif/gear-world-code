// L336 (18 Dec 2026, owner's «ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ», plan block of chat 1): our sites are "sites"
// ("ιστοσελίδες" in Greek), never "Gear Worlds", "worlds" or «κόσμοι». The names stay as they are (Gear World, Home Gear
// World, Gear World Hub), and "around the world" (the globe, «όλου του κόσμου») is not about our sites.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// English: the plural, which only ever meant our sites. Greek: «κόσμοι», «κόσμους», «κόσμων» and «κόσμο» as a word of
// its own, except «όλο τον κόσμο» (the globe); other languages: the plural name "Gear Worlds" in any case.
const EN = /\bworlds\b|\b(every|each|any|another|other) Gear World\b(?! (Hub|site|sites|app|network|Group)\b)/i;
const EL = /(?<!\p{L})(κόσμοι|κόσμους|κόσμων|κόσμο)(?!\p{L})|κάθε Gear World(?! (Hub|app))/u;
const GLOBE = /όλο τον κόσμο(?!\p{L})/gu;
const bad = s => EN.test(s) || EL.test(String(s).replace(GLOBE, ''));

const CODES = readdirSync('sites').filter(d => existsSync(`sites/${d}/public/assets/i18n`) && d !== 'gwh');

test('L336: no dictionary of the 13 sites says "Gear Worlds", "worlds" or «κόσμοι», in its keys or its words', () => {
  let files = 0;
  for (const c of CODES) {
    for (const f of readdirSync(`sites/${c}/public/assets/i18n`)) {
      const d = JSON.parse(readFileSync(`sites/${c}/public/assets/i18n/${f}`, 'utf8').replace(/^\uFEFF/, ''));
      for (const [k, v] of Object.entries(d)) assert.ok(!bad(k) && !bad(v), `${c}/${f}: "${k}" => "${v}"`);
      files++;
    }
  }
  assert.equal(files, 143);
});

test('L336: the pages of the sites and of the Group say "our other sites": the sign-up box in every language', () => {
  for (const f of ['src/pages/layout.js', 'src/pages/home.js', 'src/group.js', ...readdirSync('src/pages').map(x => `src/pages/${x}`)]) {
    // Texts only: the code may still call a site a "world" in its comments and names.
    const texts = [...readFileSync(f, 'utf8').matchAll(/tr\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1]);
    for (const t of texts) assert.ok(!bad(t), `${f}: "${t}"`);
  }
  const KEY = 'Product picks and retailer codes from {0} and our other sites, about once a week. Free, and you can unsubscribe any time.';
  for (const f of ['src/pages/layout.js', 'src/pages/home.js']) assert.ok(readFileSync(f, 'utf8').includes(`tr('${KEY}'`), f);
  const el = JSON.parse(readFileSync('sites/hgw/public/assets/i18n/el-GR.json', 'utf8'));
  assert.equal(el[KEY], 'Επιλεγμένα προϊόντα και κωδικοί καταστημάτων από το {0} και τις άλλες ιστοσελίδες μας, περίπου μία φορά την εβδομάδα. Δωρεάν, και μπορείτε να διαγραφείτε όποτε θέλετε.');
  const de = JSON.parse(readFileSync('sites/tgw/public/assets/i18n/de-DE.json', 'utf8'));
  assert.match(de[KEY], /unseren anderen Websites/);
  // The globe stays: "around the world" is not one of our sites.
  assert.ok(!bad('Gym equipment from retailers around the world') && !bad('από καταστήματα όλου του κόσμου') && !bad('από όλο τον κόσμο'));
  assert.ok(bad('the other Gear Worlds') && bad('Διαλέξτε κόσμο') && bad('13 κόσμοι') && bad('τους άλλους κόσμους'));
  // "Every Gear World" counts our sites as worlds too (L336, 19 Dec 2026: the app line); "every Gear World site" names them.
  assert.ok(bad('Search every Gear World from your phone.') && bad('Αναζητήστε σε κάθε Gear World από το κινητό σας.') && !bad('every Gear World site') && !bad('the Gear World app'));
});

test('L336: a Greek text names our sites and the retailers\' sites «ιστοσελίδα», never the English "site" (all 13 sites)', () => {
  for (const c of CODES) {
    const d = JSON.parse(readFileSync(`sites/${c}/public/assets/i18n/el-GR.json`, 'utf8').replace(/^\uFEFF/, ''));
    for (const [k, v] of Object.entries(d)) assert.ok(!/\bsites?\b/i.test(v), `${c}: "${k}" => "${v}"`);
    assert.equal(d['About this site'], 'Σχετικά με την ιστοσελίδα', c);
    assert.equal(d['Using the site'], 'Χρήση της ιστοσελίδας', c);
  }
});
