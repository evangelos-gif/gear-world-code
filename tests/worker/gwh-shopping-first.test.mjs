// L312 (owner, 13/12/2026): Gear World is a shopping and price-comparison site first; gift ideas are one topic,
// never the identity. The Hub and gearworld.gr say so in their titles, descriptions, share images and the Christmas banner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GR_TITLE, GR_DESCRIPTION, GR_OG_IMAGE_ALT } from '../../sites/gwh/worker.js';

const read = p => readFileSync(new URL(`../../sites/gwh/${p}`, import.meta.url), 'utf8');
const HOME = read('public/index.html');
const meta = (html, attr, name) => (html.match(new RegExp(`<meta ${attr}="${name}" content="([^"]*)">`)) || [])[1] || '';

test('L312: the Hub title, description and share tags speak of comparing prices, not of gift ideas', () => {
  assert.match(HOME, /<title>Gear World Hub – Compare Prices Across Every Gear World<\/title>/);
  for (const [attr, name] of [['name', 'description'], ['property', 'og:title'], ['property', 'og:description'], ['property', 'og:image:alt'], ['name', 'twitter:title'], ['name', 'twitter:description']]) {
    const v = meta(HOME, attr, name);
    assert.ok(v, name);
    assert.match(v, /[Cc]ompare [Pp]rices/, name);
    assert.ok(!/Gift Ideas From|gift ideas for everyone|gift ideas and useful/i.test(v), name);
  }
});

test('L312: gearworld.gr title, description and image text compare prices; no gift identity', () => {
  assert.equal(GR_TITLE, 'Gear World – Σύγκριση τιμών για ό,τι ψάχνετε');
  assert.match(GR_DESCRIPTION, /^Αναζητήστε και συγκρίνετε τιμές/);
  assert.match(GR_OG_IMAGE_ALT, /σύγκριση τιμών/);
  for (const s of [GR_TITLE, GR_DESCRIPTION, GR_OG_IMAGE_ALT]) assert.ok(!/δώρ/.test(s), s);
});

test('L312: the Christmas banner is "Compare prices, for you or as a gift" and opens the 13 Gear Worlds; the gift guides stay', () => {
  const js = read('public/hub-v2.js');
  const xmas = JSON.parse(js.match(/\n\s+xmasTitle: (\[[^\n]+\]),/)[1]);
  assert.equal(xmas.length, 12);
  assert.equal(xmas[0], 'Compare prices, for you or as a gift');
  assert.equal(xmas[1], 'Συγκρίνετε τιμές, για εσάς ή για δώρο');
  assert.match(js, /\{ id: "christmas", start: "2026-11-01", end: "2026-12-24", art: "christmas", eyebrow: "xmasEyebrow", title: "xmasTitle", text: "allText", cta: "allCta", href: "#worlds" \}/);
  assert.match(js, /\$\{season\.gifts \|\| season\.worlds\n\s+\? `<a class="gwh2-btn" href="#worlds" data-gwh2-jump="#worlds">\$\{esc\(tx\("allCta"\)\)\}<\/a>`/);
  assert.match(js, /season\.gifts(?: && guideButtons\(\))? \? `<nav class="gwh2-strip-guides"/, 'the 5 gift guides stay as one topic');
});

test('L312: the home page description in 12 languages compares prices', () => {
  const tr = read('public/translations.js');
  const block = tr.slice(tr.indexOf('metaDesc: ['), tr.indexOf('],', tr.indexOf('metaDesc: [')));
  const list = [...block.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(m => m[1]);
  assert.equal(list.length, 12);
  for (const d of list) {
    assert.ok([...d].length >= 120 && [...d].length <= 160, d);
    assert.match(d, /compare|συγκρίνετε|vergleichen|comparez|confronta|compara|compare|vergelijk|krahasoni|comparați|сравнивайте|porównuj/i, d);
  }
  assert.equal(list[1], GR_DESCRIPTION, 'the Greek one is the gearworld.gr description');
});
