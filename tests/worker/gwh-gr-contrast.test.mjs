// L344 (GR · Ελεγκτής, 20-21 Dec 2026, 3rd time): on gearworld.gr /dora/ and /video/ the product names and the wishes
// were #f5f7fb (the light text of the dark page, legal.css) on the white cards: 1.07:1, nobody could read them, while
// the posts of the name day of Christos pointed there. A white box inside the dark page must set its own dark text, and
// every text of these pages must reach 4.5:1 (WCAG AA) on the colour behind it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderGrPage, grPageFor, GR_PAGE_SITES } from '../../sites/gwh/gr-pages.js';

function hex(c) {
  const m = String(c).trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) throw new Error(`not a colour: ${c}`);
  const h = m[1].length === 3 ? m[1].split('').map(x => x + x).join('') : m[1];
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}
function lum(c) {
  const [r, g, b] = hex(c).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const legal = readFileSync(new URL('../../sites/gwh/public/legal/legal.css', import.meta.url), 'utf8');
const vars = Object.fromEntries([...legal.matchAll(/--([a-z]+):\s*(#[0-9a-f]{3,6})/gi)].map(m => [m[1], m[2]]));
const PAGE_BG = vars.bg;
const PAGE_TEXT = vars.text;

async function giftHtml() {
  const products = [1, 2, 3, 4, 5, 6, 7, 8].map(id => ({
    id, product_name: `Προϊόν ${id}`, brand: 'Μάρκα', retailer: 'Κατάστημα GR', price: 19.9, currency: 'EUR',
    stock_status: 'in_stock', image_url: `https://img.test/${id}.jpg`, delivers_to: ['GR'], checked_at: '2026-12-11',
    product_url: `https://${GR_PAGE_SITES.mgw}/product/proion-${id}/`
  }));
  const fetcher = async () => new Response(JSON.stringify({ ok: true, products }), { headers: { 'Content-Type': 'application/json' } });
  const gift = {
    slug: 'christos', name: 'Χρήστου', day: '25 Δεκεμβρίου', title: 'Δώρο για τη γιορτή του Χρήστου',
    description: 'Ιδέες για δώρο.', intro: 'Κείμενο της GR.', items: products.map(p => ({ site: 'mgw', id: p.id })),
    choose: ['Μια συμβουλή.'], wishes: ['Για τον Χρήστο: «Χρόνια πολλά!»', 'Να τα εκατοστήσεις!']
  };
  return renderGrPage(grPageFor('/dora/christos/', [], [gift]), fetcher);
}

function rules(html) {
  const css = (html.match(/<style>([\s\S]*?)<\/style>/) || [])[1] || '';
  const out = {};
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decl = Object.fromEntries(m[2].split(';').map(d => d.split(':')).filter(d => d.length >= 2).map(([k, ...v]) => [k.trim(), v.join(':').trim()]));
    for (const sel of m[1].split(',')) out[sel.trim()] = { ...(out[sel.trim()] || {}), ...decl };
  }
  return out;
}

test('L344: every white box of the Greek pages sets its own dark text', async () => {
  const html = await giftHtml();
  assert.match(html, /class="grp-card"/);
  assert.match(html, /class="grp-wishes"/);
  assert.match(html, /class="grp-meta"/);
  const r = rules(html);
  for (const [sel, d] of Object.entries(r)) {
    if (/^#fff(fff)?$/i.test(d.background || '') && !/:hover|:focus/.test(sel)) {
      assert.ok(d.color, `${sel} has a white background and must set its own text colour (the page text is ${PAGE_TEXT})`);
    }
  }
});

test('L344: product names, wishes and the meta line reach 4.5:1', async () => {
  const r = rules(await giftHtml());
  const card = r['.grp-card'].color;
  const checks = [
    ['product name (.grp-card / .grp-name)', r['.grp-name'].color || card, '#fff'],
    ['wishes (.grp-wishes li)', r['.grp-wishes li'].color, '#fff'],
    ['wish label (.grp-wish-for)', r['.grp-wish-for']?.color || r['.grp-wishes li'].color, '#fff'],
    ['price', r['.grp-price'].color, '#fff'],
    ['price check day', r['.grp-price small'].color, '#fff'],
    ['retailer line', r['.grp-store'].color, '#fff'],
    ['brand', r['.grp-brand'].color, '#fff'],
    ['copy button', r['.grp-copy'].color, '#fff'],
    ['button «Δες το προϊόν»', r['.grp-go'].color, r['.grp-go'].background],
    ['meta line «Γιορτάζει»', r['.grp-meta'].color, PAGE_BG],
    ['page text', PAGE_TEXT, PAGE_BG]
  ];
  for (const [what, fg, bg] of checks) {
    assert.ok(fg, `${what}: no colour`);
    const c = contrast(fg, bg);
    assert.ok(c >= 4.5, `${what}: ${fg} on ${bg} is ${c.toFixed(2)}:1, needs 4.5:1`);
  }
  // The bug itself: the light page text on white.
  assert.ok(contrast(PAGE_TEXT, '#fff') < 1.2, 'the page text is light, so white boxes need their own colour');
});

test('L344: a release does not show the cached page of the hour before (the cache key has the version)', async () => {
  const { grPageResponse, GR_PAGE_CACHE_VERSION } = await import('../../sites/gwh/gr-pages.js');
  assert.equal(GR_PAGE_CACHE_VERSION, '20261223-l357'); // L357: a new version with each change of what the pages show
  const keys = [];
  const cache = { match: async (k) => { keys.push(k.url); return undefined; }, put: async () => {} };
  const fetcher = async () => new Response(JSON.stringify({ ok: true, products: [] }), { headers: { 'Content-Type': 'application/json' } });
  const gift = { slug: 'christos', name: 'Χρήστου', title: 'Δώρο', description: 'x', intro: 'x', items: [1, 2, 3, 4, 5, 6, 7, 8].map(id => ({ site: 'mgw', id })) };
  await grPageResponse(new Request('https://gearworld.gr/dora/christos/'), {}, null, true, { cache, fetcher, gifts: [gift], weeks: [] });
  assert.deepEqual(keys, ['https://gearworld.gr/__gr-page-20261223-l357/dora/christos/']);
});
