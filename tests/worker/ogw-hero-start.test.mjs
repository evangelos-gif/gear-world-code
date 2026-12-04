// The home page of Mega Stores starts with the countdown (owner, 4 Dec 2026: "I don't like the 'gift ideas first',
// remove it, go straight to Christmas: 21 days to go", lessons L279): its h1 is the small line «Stores and gift guides
// · <country>», then the buttons with the countdown first; no big title and no paragraph before them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import liveSite from '../../sites/ogw/site.config.js';
import { createGuidesWorker } from '../../src/marketplace-guides.js';

const site = { ...liveSite, hiddenNetworks: [] };
const LIVE = 'https://megastoresgearworld.com';
const ON = { AMAZON_LINKS: 'on' };
const worker = at => createGuidesWorker(site, { fetch: async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } }), cache: null, now: () => Date.parse(at) });
async function home(path, country, at = '2026-12-04T22:00:00Z') {
  const req = new Request(LIVE + path);
  Object.defineProperty(req, 'cf', { value: { country } });
  return (await worker(at).fetch(req, ON)).text();
}
const heroOf = t => (t.match(/<section class="hero">[\s\S]*?<\/section>/) || [''])[0];

test('L279: the home hero is the h1 line and then the countdown, in the UK, Greece and a country without stores', async () => {
  for (const [path, country, h1] of [['/', 'GB', 'Stores and gift guides'], ['/gr/', 'GR', 'Καταστήματα'], ['/', 'US', 'Gift guides']]) {
    const t = await home(path, country);
    const hero = heroOf(t);
    assert.ok(hero, `${path} ${country}: the hero`);
    assert.equal((t.match(/<h1[ >]/g) || []).length, 1, `${path} ${country}: one h1`);
    assert.match(hero, /<div class="wrap hero-grid hero-start">\s*<h1 class="eyebrow">/, `${path} ${country}: the h1 comes first`);
    assert.ok(hero.includes(h1), `${path} ${country}: ${h1}`);
    assert.ok(!/Gift ideas first|Πρώτα ιδέες|class="lede"|hero-text/.test(hero), `${path} ${country}: no big title or paragraph`);
    // Right after the h1: the buttons, the countdown first and full width.
    const after = hero.slice(hero.indexOf('</h1>') + 5).trimStart();
    assert.ok(after.startsWith('<nav class="hero-jump"'), `${path} ${country}: the buttons right after the h1`);
    assert.match(after, /^<nav class="hero-jump"[^>]*><ul class="jumps"><li class="jump-wide"><a class="jump jump-bf"/, `${path} ${country}: the countdown first`);
  }
  const uk = heroOf(await home('/', 'GB'));
  assert.match(uk, /Christmas: 21 days to go/, 'Friday 4 December: 21 days to Christmas');
  const gr = heroOf(await home('/gr/', 'GR'));
  assert.match(gr, /Χριστούγεννα/, 'in Greek on /gr/');
});

test('L279: after Christmas the hero still starts with its h1 and the buttons, with no empty countdown', async () => {
  const t = heroOf(await home('/', 'GB', '2026-12-27T12:00:00Z'));
  assert.ok(!/jump-wide/.test(t), 'no countdown after Christmas Day');
  assert.match(t, /<\/h1>\s*<nav class="hero-jump"/);
});

test('L279: the CSS puts the buttons across the page, three per row on a computer', () => {
  const css = readFileSync(new URL('../../sites/ogw/public/assets/ogw.css', import.meta.url), 'utf8');
  assert.match(css, /\.hero-start h1\.eyebrow \{ max-width: none; margin: 0;/);
  assert.match(css, /@media \(min-width: 900px\) \{ \.hero-grid\.hero-start \{ grid-template-columns: minmax\(0, 1fr\);[^}]*\} \.hero-start \.jumps \{ grid-template-columns: repeat\(3, minmax\(0, 1fr\)\); \} \}/);
});
