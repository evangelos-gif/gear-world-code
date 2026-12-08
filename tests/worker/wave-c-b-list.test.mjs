// Priority B of «Λείπουν 28-11» (chat 7 and the owner, 28 Nov 2026: «να μπουν Α και Β»; chat 3's list, lessons L165,
// L199, L234, L238, L247): the feeds in another language than English, in tools/massive/wave-c-1128.json partB. These
// tests keep the list honest before its lines are written into sites/_shared/wave-c.js (Tue 1 Dec 2026, with the rules
// and the section maps per language): every line has real countries (never GB or WORLD) and a language that is spoken
// there; no line repeats a name the site already has; and with every line of B in its site (the WGW ones too, once
// chat 4's «one hidden list per statement» lets them in), no site passes 10 view groups (L199), while each shop left
// out "for the view limit" would really make the 11th.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { countryGroups, viewGroupLimit } from '../../src/lib/visibility.js';
import { FEED_LANGUAGES, COUNTRY_NAMES } from '../../src/lib/delivery.js';
import { LEGACY_SITES, LEGACY_NAME } from '../../sites/_shared/wave-a.js';
import { withoutWaveA } from './without-wave-a.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const LIST = JSON.parse(readFileSync(join(ROOT, 'tools/massive/wave-c-1128.json'), 'utf8'));
const B = LIST.partB;
const SITES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const config = {};
for (const s of SITES) config[s] = (await import(`../../sites/${s}/site.config.js`)).default;
const ready = () => [...B.lines, ...B.waitingLines].sort((a, b) => a.row - b.row);
// The site with these lines added to its deliversTo (a copy: the real config is never changed).
function withLines(site, lines) {
  const c = config[site];
  const retailers = { ...c.deliversTo.retailers };
  const languages = { ...(c.deliversTo.languages || {}) };
  for (const l of lines) {
    retailers[l.retailer] = [...l.countries];
    if (l.language) languages[l.retailer] = l.language;
  }
  return { ...c, deliversTo: { ...c.deliversTo, retailers, languages } };
}
const groupsOf = (site, lines) => countryGroups(withLines(site, lines)).list.length;

test('L247 B: the list has its parts, each shop once, with its row of the sheet and a reason where it waits or stays out', () => {
  for (const k of ['lines', 'waitingLines', 'waiting', 'out']) assert.ok(Array.isArray(B[k]), k);
  const all = [...B.lines, ...B.waitingLines, ...B.waiting, ...B.out];
  const keys = all.map(l => `${l.site} ${l.retailer}`);
  assert.equal(new Set(keys).size, keys.length, 'each shop once');
  for (const l of all) {
    assert.ok(SITES.includes(l.site), `${l.retailer}: site ${l.site}`);
    assert.ok(Number.isInteger(l.row) && (l.row === 130 || (l.row >= 154 && l.row <= 255)), `${l.retailer}: row ${l.row}`);
    assert.ok(['awin', 'cj', 'daisycon'].includes(l.network), `${l.retailer}: network`);
  }
  // Every row 154-255 of the sheet is in the list.
  const rows = new Set(all.map(l => l.row));
  for (let r = 154; r <= 255; r++) assert.ok(rows.has(r), `row ${r}`);
  for (const l of B.waitingLines) assert.ok(l.waits && l.site === 'wgw', `${l.retailer}: a WGW line that waits for chat 4`);
  for (const l of B.waiting) assert.ok(l.waits, `${l.retailer}: waits, with the reason`);
  for (const l of B.out) assert.ok(l.why, `${l.retailer}: out, with the reason`);
  // Part A's lines and part B's never share a shop.
  for (const l of all) assert.ok(!LIST.lines.some(a => a.site === l.site && a.retailer === l.retailer), `${l.retailer}: not in part A`);
});

test('L165, L247 B: every line has real countries (never GB or WORLD), a language spoken there, and a name the import accepts', () => {
  for (const l of ready()) {
    assert.ok(l.countries.length > 0, `${l.retailer}: countries`);
    for (const cc of l.countries) {
      assert.ok(cc !== 'GB' && cc !== 'WORLD' && Object.prototype.hasOwnProperty.call(COUNTRY_NAMES, cc), `${l.retailer}: ${cc}`);
    }
    if (l.language) {
      assert.ok(Object.prototype.hasOwnProperty.call(FEED_LANGUAGES, l.language), `${l.retailer}: language ${l.language}`);
      assert.ok(l.countries.every(cc => FEED_LANGUAGES[l.language].includes(cc)), `${l.retailer}: ${l.language} is spoken in ${l.countries}`);
    }
    if (LEGACY_SITES.includes(l.site)) assert.match(l.retailer, LEGACY_NAME, `${l.retailer}: a name the older sites take`);
    // A new name on its site: only its own B line (WAVE_C_B, 29 Nov 2026) gives it a place, nothing before it.
    const before = withoutWaveA(l.site, config[l.site]).deliversTo.retailers || {};
    assert.ok(!Object.prototype.hasOwnProperty.call(before, l.retailer), `${l.site} ${l.retailer}: a new name on its site`);
    assert.ok(Number.isInteger(l.feedProducts) && l.feedProducts >= 0, `${l.retailer}: feedProducts`);
  }
});

test('L199, L247 B: with every line of B, no site passes 10 view groups; each shop out for the view limit would be the 11th', () => {
  const lines = ready();
  for (const s of SITES) {
    const mine = lines.filter(l => l.site === s);
    assert.ok(groupsOf(s, mine) <= viewGroupLimit(s), `${s}: ${groupsOf(s, mine)} view groups`);
  }
  const over = B.out.filter(l => /view group/.test(l.why));
  assert.ok(over.length >= 4, `${over.length} out for the view limit`);
  for (const l of over) {
    const mine = lines.filter(x => x.site === l.site);
    assert.ok(groupsOf(l.site, [...mine, l]) > 10, `${l.site} ${l.retailer}: would make the 11th view group`);
  }
});
