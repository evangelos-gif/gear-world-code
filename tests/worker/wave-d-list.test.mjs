// «Αχρησιμοποίητα 29-11» (the owner, 29 Nov 2026 ~23:00: the unused feeds of the PC in one big import on Mon 30 Nov 2026
// 22:00; chat 3, lessons L165, L199, L253): the list tools/massive/wave-d-1130.json and its delivery lines
// (sites/_shared/wave-d.js WAVE_D) stay honest: every line has real countries (never GB or WORLD) and a language spoken
// there, a name that is new on its site and that its import really writes (sources.json of a new-engine site, a
// tools/import-rules/wd-*.mjs of an older one, in the pairs file tools/massive/wave-d-1130.txt), and with every line no
// site passes 10 view groups (L199). No line for a shop that is not imported.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { countryGroups, viewGroupLimit } from '../../src/lib/visibility.js';
import { FEED_LANGUAGES, COUNTRY_NAMES } from '../../src/lib/delivery.js';
import { LEGACY_SITES, LEGACY_NAME } from '../../sites/_shared/wave-a.js';
import { WAVE_D } from '../../sites/_shared/wave-d.js';
import { withoutWaveA } from './without-wave-a.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const LIST = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-d-1130.json'), 'utf8'));
const PAIRS = readFileSync(join(ROOT, 'tools/massive/wave-d-1130.txt'), 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const SITES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const sources = s => JSON.parse(readFileSync(join(ROOT, `sites/${s}/sources.json`), 'utf8')).sources;
// The retailer names an older site's pairs of this wave write (the rules files of the pairs file).
async function legacyNames(site) {
  const names = new Set();
  for (const p of PAIRS) {
    const [key, s] = p.split(':');
    if (s !== site) continue;
    const m = await import(`../../tools/import-rules/${key}.mjs`);
    names.add(m.RULES.retailer);
  }
  return names;
}

test('L253: WAVE_D is exactly the lines of the list, each shop once', () => {
  const key = e => `${e.site}|${e.retailer}|${e.countries.join(',')}|${e.language || ''}`;
  assert.deepEqual(WAVE_D.map(key).sort(), LIST.lines.map(key).sort());
  const names = [...LIST.lines, ...LIST.noLine].map(e => `${e.site} ${e.retailer}`);
  assert.equal(new Set(names).size, names.length, 'each shop once');
  for (const l of LIST.lines) assert.ok(l.evidence && Number.isInteger(l.feedRows) && Number.isInteger(l.wouldImport), `${l.retailer}: evidence and numbers`);
  for (const l of LIST.out) assert.ok(l.why, `${l.retailer}: out, with the reason`);
  for (const l of LIST.waiting) assert.ok(l.waits, `${l.retailer}: waits, with the reason`);
});

test('L165, L253: every line has real countries (never GB or WORLD), a language spoken there, and a new name on its site', () => {
  for (const l of WAVE_D) {
    assert.ok(SITES.includes(l.site), `${l.retailer}: site`);
    assert.ok(l.countries.length > 0, `${l.retailer}: countries`);
    for (const cc of l.countries) assert.ok(cc !== 'GB' && cc !== 'WORLD' && Object.prototype.hasOwnProperty.call(COUNTRY_NAMES, cc), `${l.retailer}: ${cc}`);
    if (l.language) {
      assert.ok(Object.prototype.hasOwnProperty.call(FEED_LANGUAGES, l.language), `${l.retailer}: language ${l.language}`);
      assert.ok(l.countries.every(cc => FEED_LANGUAGES[l.language].includes(cc)), `${l.retailer}: ${l.language} is spoken in ${l.countries}`);
    }
    if (LEGACY_SITES.includes(l.site)) assert.match(l.retailer, LEGACY_NAME, `${l.retailer}: a name the older sites take`);
    const before = withoutWaveA(l.site, config[l.site]).deliversTo.retailers || {};
    assert.ok(!Object.prototype.hasOwnProperty.call(before, l.retailer), `${l.site} ${l.retailer}: a new name on its site`);
    // The line is live in the site's config (waveDelivery of sites/_shared/wave-a.js).
    assert.deepEqual(config[l.site].deliversTo.retailers[l.retailer], [...l.countries], `${l.site} ${l.retailer}: in deliversTo`);
    assert.equal((config[l.site].deliversTo.languages || {})[l.retailer], l.language, `${l.site} ${l.retailer}: its language`);
  }
});

test('L253: every shop of the list is really imported under that name (sources.json or a wd- rules file of the pairs file)', async () => {
  for (const l of [...LIST.lines, ...LIST.noLine]) {
    if (LEGACY_SITES.includes(l.site)) {
      assert.ok((await legacyNames(l.site)).has(l.retailer), `${l.site} ${l.retailer}: a pair of tools/massive/wave-d-1130.txt writes this name`);
    } else {
      const src = sources(l.site).filter(s => s.retailer === l.retailer && s.approved);
      assert.equal(src.length, 1, `${l.site} ${l.retailer}: one approved source`);
      assert.equal(Math.abs(src[0].advertiserId), l.id, `${l.site} ${l.retailer}: its programme`);
      if (l.language) assert.equal(src[0].language, l.language, `${l.site} ${l.retailer}: the language of the source`);
      if (src[0].feedIds) assert.equal(src[0].feedIds.length, 1, `${l.site} ${l.retailer}: one feed per retailer and country`);
    }
  }
  // Each pair of the file is a shop of the list.
  const listed = new Set([...LIST.lines, ...LIST.noLine].map(l => `${l.site} ${l.retailer}`));
  for (const p of PAIRS) {
    const [key, site] = p.split(':');
    const m = await import(`../../tools/import-rules/${key}.mjs`);
    assert.ok(listed.has(`${site} ${m.RULES.retailer}`), `${p}: in the list`);
  }
  // A shop left out or waiting has no line.
  for (const l of [...LIST.out, ...LIST.waiting]) assert.ok(!WAVE_D.some(e => e.retailer === l.retailer), `${l.retailer}: no line`);
});

test('L199, L253: with every line of the wave, no site passes 10 view groups', () => {
  for (const s of SITES) {
    const n = countryGroups(config[s]).list.length;
    assert.ok(n <= viewGroupLimit(s), `${s}: ${n} view groups`);
  }
});
