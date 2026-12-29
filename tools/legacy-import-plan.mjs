#!/usr/bin/env node
// Import PLAN for a new retailer on the older Gear World sites (MGW, WGW, ...), which keep the database
// layout written by the Hub import router. READ-ONLY: it reads the Awin feed on this PC and writes a report
// plus the SQL that an import WOULD run. Nothing is sent to any database (lessons L14, L19).
//
// Usage: node tools/legacy-import-plan.mjs --archive <dir> --retailer coes --out <dir>
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { basename, join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readCsvRecords, cleanText, parsePrice } from './tgw-import-plan.mjs';
import { networkOf } from './network-links.mjs';
import { groupLimit, shopLimit } from './import-rules/lib/limits.mjs';
import { realImage, extraImages, encodeImages, EXTRA_IMAGE_COLUMNS } from '../src/lib/photos.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const AWIN_PUBLISHER_ID = 3057233;
const ROWS_PER_INSERT = 80;   // at most 80 rows per statement ...
// ... and never more than 90 KB: D1 refuses a statement over 100 KB ("statement too long: SQLITE_TOOBIG", House of
// Sneakers on MGW, 12 Nov 2026: 80 rows with long picture lists made 104 KB). A batch that is too big is split in two.
export const MAX_STATEMENT_BYTES = 90000;
const ROWS_PER_FILE = 1000;
// KGW, HGW and GGW keep products with no UNIQUE on awin_product_id: there the unique key is (retailer, merchant_product_id)
// for a non-empty merchant id (index ux_products_refresh_stable_key, checked on the live databases 21 Oct 2026).
// MGW and WGW have awin_product_id UNIQUE. The SQL must name the key the table really has.
// CGW has BOTH (awin_product_id UNIQUE and ux_products_refresh_stable_key_global on (retailer, merchant_product_id), checked
// 12 Nov 2026): Tooled Up's plumbing tools stopped with "UNIQUE constraint failed: products.retailer,
// products.merchant_product_id", because 346 of them were already there under other Awin ids (lessons L119). There the SQL
// names both keys, so a product already on the site is updated whichever key it matches.
export const STABLE_KEY_SITES = new Set(['kgw', 'hgw', 'ggw', 'cgw']);
export const AWIN_UNIQUE_TOO = new Set(['cgw']);

// Prices in the plan are in the shop's own currency (dry run of 25 Oct 2026: GRABO's US dollars and 100% PURE's euros were
// printed with "£", lessons L63).
const CURRENCY_SIGN = { GBP: '£', EUR: '€', USD: '$' };
export const money = (currency, v) => `${CURRENCY_SIGN[currency] || (currency ? `${currency} ` : '£')}${v}`;

export async function loadRules(key) {
  if (!/^[a-z0-9-]{2,40}$/.test(String(key || ''))) throw new Error('bad retailer key');
  return import(pathToFileURL(join(HERE, 'import-rules', `${key}.mjs`)).href);
}

async function foreignMarkersFor(site) {
  try {
    const mod = await import(pathToFileURL(join(HERE, '..', 'sites', site, 'site.config.js')).href);
    const cfg = mod.default || mod.SITE || mod.site || {};
    const own = String(site).toUpperCase();
    return (cfg.foreignMarkers || []).filter(m => m !== own);
  } catch { return []; }
}

const markerHit = (text, markers) => markers.find(mk => (/^[A-Z]{3}$/.test(mk)
  ? new RegExp(`\\b${mk}\\b`) : new RegExp('(?<![A-Za-z])' + mk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')).test(text));

function productPage(url) {
  try { const u = new URL(url); return `${u.origin}${u.pathname}`; } catch { return ''; }
}

// The in_stock column of an Awin feed: true (in stock), false (sold out) or null (not given or not readable).
export function stockFlag(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === '') return null;
  if (/^\d+$/.test(s)) return Number(s) > 0;
  if (/^(yes|y|true|in stock|in_stock|instock|available|limited stock|limited_stock)$/.test(s)) return true;
  if (/^(no|n|false|out of stock|out_of_stock|outofstock|sold out|discontinued)$/.test(s)) return false;
  return null;
}

// The product picture (lessons L38): realImage() takes the first real picture of a value, unwraps the Awin resize proxy to
// the full-size image and never takes the placeholder; a product without a picture is left out ("no image"). It lives in
// src/lib/photos.js since lessons L206 (the sites judge the extra photos with the same rules) and is exported here too.
// The main photo's columns. Awin's alternate_image ... alternate_image_four are never the main photo (lessons L206: since the
// downloads ask for them they are full, and an extra shot must not become a card's photo); they are extra photos only.
const IMAGE_COLUMNS = ['merchant_image_url', 'large_image', 'merchant_thumb_url', 'aw_image_url', 'aw_thumb_url', 'image_link'];
export { realImage };
export function pickImage(get) {
  for (const c of IMAGE_COLUMNS) { const u = realImage(get(c)); if (u) return u; }
  return '';
}
// The extra photos of a product (lessons L206): the rest of a comma list in the column the main picture came from (House of
// Sneakers, L117), then Awin's alternate_image ... alternate_image_four; real full-size pictures only (realImage), never the
// main one again, at most 4 (src/lib/photos.js). Thumbnails and large_image are never extra photos: they are usually the
// main photo at another size.
export function pickExtraImages(get, main = pickImage(get)) {
  const from = IMAGE_COLUMNS.find(c => realImage(get(c)));
  return extraImages(main, [from ? get(from) : '', ...EXTRA_IMAGE_COLUMNS.map(c => get(c))]);
}

// Read the feed and join the rows of one product (one row per size) into one product.
// A shop's rules may say where its feed is (rules.feedFiles: full paths, e.g. a Google-format feed saved in Downloads)
// and how its columns map to the Awin names used below (rules.field). Without them: AWIN_<id>_<feed>.csv(.gz) in the archive.
// A shop of another network (rules.RULES.network 'cj', 'rakuten' or 'daisycon', lessons L86, L128): <NETWORK>_<advertiser>.csv(.gz),
// written by that network's download tool (tools/network-links.mjs).
export function feedPaths({ archive, rules }) {
  if (typeof rules.feedFiles === 'function') return rules.feedFiles(archive).filter(f => existsSync(f)).sort();
  const net = networkOf(rules);
  const name = net ? new RegExp(`^${net.file}_${rules.RULES.advertiserId}\\.csv(\\.gz)?$`, 'i')
    : new RegExp(`^AWIN_${rules.RULES.advertiserId}_\\d+\\.csv(\\.gz)?$`, 'i');
  return readdirSync(archive).filter(f => name.test(f)).sort().map(f => join(archive, f));
}

// Feed files downloaded more than maxAgeHours before now (lessons L236), with their download time (UTC, minutes).
export function staleFeedFiles(paths, maxAgeHours, now = new Date()) {
  const limit = now.getTime() - maxAgeHours * 3600 * 1000;
  return paths.map(f => { let m = NaN; try { m = statSync(f).mtimeMs; } catch { m = NaN; } return { file: basename(f), m }; })
    .filter(o => !(o.m >= limit))
    .map(o => ({ file: o.file, at: Number.isFinite(o.m) ? new Date(o.m).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : 'άγνωστο' }));
}

export async function readProducts({ archive, rules }) {
  const paths = feedPaths({ archive, rules });
  const files = paths.map(f => basename(f));
  const groups = new Map();
  let rows = 0;
  // rules.rowStamp (bol.com, lessons L204): the freshness date of each row (its download time), and the oldest per file.
  const fileStamps = {};
  for (const f of paths) {
    let mtime = NaN;
    try { mtime = statSync(f).mtimeMs; } catch { mtime = NaN; }
    const raw = createReadStream(f);
    const stream = /\.gz$/i.test(f) ? raw.pipe(createGunzip()) : raw;
    let h = null;
    // photosKnown (lessons L206): this file has Awin's extra photo columns, so it says which extra photos each product has
    // NOW (empty = none). A file without them (an older download, Rakuten, Linkwise, bol.com) says nothing about them: the
    // import then leaves the product's extra photos as they are.
    let photosKnown = false;
    for await (const rec of readCsvRecords(stream)) {
      if (!h) { h = rec.map(x => String(x).trim().toLowerCase().replace(/^﻿/, '')); photosKnown = EXTRA_IMAGE_COLUMNS.some(c => h.includes(c)); continue; }
      if (rec.length < 3) continue;
      rows++;
      const column = c => { const i = h.indexOf(c); return i >= 0 ? String(rec[i] ?? '').trim() : ''; };
      const get = typeof rules.field === 'function' ? (c => String(rules.field(c, column) ?? '').trim()) : column;
      const link = get('merchant_deep_link');
      const page = productPage(link);
      // A shop's rules can choose the product id (e.g. the id an older import already used for the same products).
      const key = (typeof rules.productKey === 'function' && rules.productKey(get)) || get('parent_product_id') || page || get('merchant_product_id') || get('aw_product_id');
      if (!key) continue;
      const qtyRaw = get('stock_quantity');
      let qty = qtyRaw === '' ? null : Number(qtyRaw);
      // Many Awin feeds give the stock only as in_stock (1/0) and leave stock_quantity empty (lessons L37).
      if (qty === null || !Number.isFinite(qty)) { const flag = stockFlag(get('in_stock')); if (flag !== null) qty = flag ? 1 : 0; }
      const price = parsePrice(get('search_price') || get('store_price'));
      const fresh = typeof rules.rowStamp === 'function' ? String(rules.rowStamp(get, mtime) || '') : '';
      if (fresh) { const k = basename(f); if (!fileStamps[k] || fresh < fileStamps[k]) fileStamps[k] = fresh; }
      let g = groups.get(key);
      if (!g) {
        const image = pickImage(get);
        // altOnly: a photo only in the extra photo columns, never taken as the main one (the product is left out, "no image").
        const altOnly = !image && EXTRA_IMAGE_COLUMNS.some(c => realImage(get(c)));
        g = { key, name: cleanText(get('product_name')), brand: cleanText(get('brand_name')), feedCategory: cleanText(get('merchant_category')),
          awinCategory: cleanText(get('category_name')),
          link, page, image, altOnly, extras: pickExtraImages(get, image), photosKnown, firstVariant: get('merchant_product_id'), tracked: get('aw_deep_link'),
          variants: 0, inStockVariants: 0, unknownStock: 0, prices: [], currency: get('currency').toUpperCase(), ean: get('ean') || get('product_gtin'),
          // rules.rowInfo (lessons L161): more columns for the rules, e.g. where a CJ search product is sold and sent. The file
          // name too (bol.com, L204: BOL_0_NL-<search>.csv.gz says which search the row came from).
          info: typeof rules.rowInfo === 'function' ? rules.rowInfo(get, basename(f)) : null, fresh };
        groups.set(key, g);
      }
      if (fresh && (!g.fresh || fresh < g.fresh)) g.fresh = fresh;
      // Two feeds of one shop can list the same product, only one with categories (100% PURE, 25 Oct 2026, lessons L63).
      if (!g.feedCategory) g.feedCategory = cleanText(get('merchant_category'));
      if (!g.awinCategory) g.awinCategory = cleanText(get('category_name'));
      if (rules.RULES.commonVariantName && (g.names ||= new Set()).size < 200) g.names.add(cleanText(get('product_name')));
      g.variants++;
      if (qty === null || !Number.isFinite(qty)) g.unknownStock++;
      else if (qty > 0) g.inStockVariants++;
      if (Number.isFinite(price) && price > 0 && (qty === null || !Number.isFinite(qty) || qty > 0)) g.prices.push(price);
    }
  }
  const products = [...groups.values()];
  // rules.RULES.commonVariantName (lessons L117): Shopify and Google feeds write each option as "<product> - <option>"
  // ("Animal Sleepsuit - 0-3mths / Animal / White", "Colorado 2.0 P726503 Icon Mens Black Boots - 8"): the card takes the
  // words that ALL options of the page share, so it never shows the first option's size or colour as the product name.
  // A shop's rules can find the shared name themselves (rules.commonName, e.g. Otra's short frame names "Kent - Black").
  if (rules.RULES.commonVariantName) for (const g of products) {
    if (g.names && g.names.size > 1) g.name = (typeof rules.commonName === 'function' ? rules.commonName([...g.names]) : '') || commonVariantName([...g.names]) || g.name;
    delete g.names;
  }
  return { files, rows, products, fileStamps };
}

// The words at the start that every option name shares, without a dangling " -", "/", "," or "(" at the end.
export function commonVariantName(names) {
  const lists = names.map(n => String(n || '').trim().split(/\s+/).filter(Boolean)).filter(l => l.length);
  if (!lists.length) return '';
  const out = [];
  for (let i = 0; i < lists[0].length; i++) {
    const w = lists[0][i];
    if (lists.every(l => l[i] === w)) out.push(w); else break;
  }
  let s = out.join(' ');
  for (let prev = ''; prev !== s;) { prev = s; s = s.replace(/\s*(?:[-–/,(|:+&]|\bwith|\band|\bin)$/i, '').trim(); }
  return s.split(/\s+/).length >= 2 || s.length >= 6 ? s : '';
}

// A CJ link as https (CJ answers on both).
const httpsLink = u => String(u || '').replace(/^http:\/\//i, 'https://');
const NETWORK_LABEL = { cj: 'CJ', rakuten: 'Rakuten', daisycon: 'Daisycon', bol: 'bol.com', linkwise: 'Linkwise', adtraction: 'Adtraction' };

const hostOf = url => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } };

// acrossFeeds (rules.RULES.joinSameNameAcrossFeeds): the same name on ANY page is one card. Sport and Leisure UK (8 Nov
// 2026) has two feeds that list the same products under different links, with small differences in the name ("Fast
// Set" / "Fast Set™", "Air King Pro" / "AirKing Pro" as brand): the dry run had every trampoline and ride-on car twice.
// The card keeps the first feed's link, picture and key; the price is the lowest in-stock price of both.
export function sameNameKey(name) {
  return String(name || '').replace(/[™®©]/g, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}
export function joinSameName(products, { acrossFeeds = false } = {}) {
  const byName = new Map();
  const out = [];
  for (const p of products) {
    const k = acrossFeeds ? sameNameKey(p.name) : `${p.page || ''}|${String(p.name || '').toLowerCase()}`;
    const ok = acrossFeeds ? k.length >= 6 : Boolean(p.page && p.name);
    const first = ok ? byName.get(k) : null;
    if (!first) { if (ok) byName.set(k, p); out.push(p); continue; }
    first.variants += p.variants;
    first.inStockVariants += p.inStockVariants;
    first.unknownStock += p.unknownStock;
    first.prices.push(...p.prices);
    if (!first.ean && p.ean) first.ean = p.ean;
    if (p.fresh && (!first.fresh || p.fresh < first.fresh)) first.fresh = p.fresh;
  }
  return out;
}

// rules.RULES.shopifyImages (lessons L38): for a product whose feed has no picture, the plan reads the shop's own public
// Shopify product data (https://<shop>/products/<handle>.js, the same page the "View at" button opens) and takes the
// picture of that option (the feed's merchant_product_id is the Shopify variant id), else the product's main picture.
// Read-only: one GET per product page, at most 400 per plan, one at a time with a short pause. No answer: no picture.
export async function fillShopifyImages(products, R, { fetchImpl = globalThis.fetch, pauseMs = 250, max = 400 } = {}) {
  const pages = new Map();
  let asked = 0, filled = 0;
  for (const p of products) {
    if (p.image || !p.page || !R.shop.test(p.page)) continue;
    const m = /^(https:\/\/[^/]+)\/products\/([a-z0-9][a-z0-9-]{0,200})$/i.exec(p.page);
    if (!m) continue;
    const url = `${m[1]}/products/${m[2].toLowerCase()}.js`;
    if (!pages.has(url)) {
      if (asked >= max || typeof fetchImpl !== 'function') { pages.set(url, null); continue; }
      asked++;
      if (asked > 1 && pauseMs) await new Promise(r => setTimeout(r, pauseMs));
      let data = null;
      try {
        const res = await fetchImpl(url, { headers: { accept: 'application/json', 'user-agent': 'GearWorldImportPlan/1.0' }, signal: AbortSignal.timeout(15000) });
        if (res && res.ok) data = await res.json();
      } catch { data = null; }
      pages.set(url, data);
    }
    const d = pages.get(url);
    if (!d) continue;
    // The option of this card: the ?variant= id of the feed's link, else the SKU (Gardenista's merchant_product_id, e.g.
    // "LGP3 Harvest Green"), else the variant id (Mint Outdoor's merchant_product_id).
    const linkVariant = (/[?&]variant=(\d+)/.exec(String(p.link || '')) || [])[1] || '';
    const same = (a, b) => String(a ?? '').trim() !== '' && String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
    const vs = d.variants || [];
    const variant = (linkVariant && vs.find(v => same(v.id, linkVariant))) || vs.find(v => same(v.sku, p.firstVariant)) || vs.find(v => same(v.id, p.firstVariant));
    const pick = v => (v && typeof v === 'object' ? v.src : v) || '';
    const abs = u => (String(u || '').startsWith('//') ? 'https:' + u : String(u || ''));
    const img = realImage(abs(pick(variant && variant.featured_image))) || realImage(abs(pick(d.featured_image))) || realImage(abs(pick((d.images || [])[0])));
    if (img) { p.image = img; filled++; }
  }
  return { asked, filled };
}

// Shopify shops (rules.RULES.shopifyCheck + shopOrigin, lessons L39). An Awin feed can be months behind the shop: on
// 23 Oct 2026, 56 Gardenista cards on GGW came from an old feed (gardenista-store.myshopify.com links, the product id
// as ?variant=, deleted pictures) and some pages were gone (404), so the cards had broken pictures and links that did not
// open the product. The plan reads the shop's live catalogue (read-only, /products.json, 250 products a page) and:
//  - leaves out a product whose page is not on the shop any more, or whose every option is sold out there;
//  - takes the shop's current picture of that option (a feed picture can be a deleted file);
//  - links to the shop's own address (shopOrigin) with the real ?variant= id of that option;
//  - leaves out a second card for the same page and option (an older feed's copy).
// If the catalogue cannot be read, the plan stops (nothing changes) instead of importing unchecked products.
export async function readShopifyCatalog(origin, { fetchImpl = globalThis.fetch, pauseMs = 300, maxPages = 40 } = {}) {
  const base = String(origin || '').replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(base)) throw new Error(`shopOrigin is not a shop address: ${origin}`);
  if (typeof fetchImpl !== 'function') throw new Error(`Cannot read ${base}: this Node.js has no fetch. Nothing was changed.`);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const byHandle = new Map();
  for (let page = 1; page <= maxPages; page++) {
    if (page > 1 && pauseMs) await sleep(pauseMs);
    const url = `${base}/products.json?limit=250&page=${page}`;
    let data = null, status = 0;
    for (let attempt = 1; attempt <= 3 && !data; attempt++) {
      if (attempt > 1 && pauseMs) await sleep(pauseMs * 5);
      try {
        const res = await fetchImpl(url, { headers: { accept: 'application/json', 'user-agent': 'GearWorldImportPlan/1.0' }, signal: AbortSignal.timeout(20000) });
        status = (res && res.status) || 0;
        if (res && res.ok) { const d = await res.json(); if (d && Array.isArray(d.products)) data = d; }
      } catch { data = null; }
    }
    // The HTTP status tells "slow down" (429, Shopify answers it for every shop to the same PC) from "down" (5xx).
    if (!data) throw new Error(`Could not read the shop's live catalogue (${url}${status ? `, HTTP ${status}` : ''}). Nothing was changed; try again later.`);
    for (const p of data.products) if (p && p.handle) byHandle.set(String(p.handle).toLowerCase(), p);
    if (data.products.length < 250) break;
    if (page === maxPages) throw new Error(`The shop's live catalogue (${base}) has more than ${maxPages * 250} products: too big for this check. Nothing was changed.`);
  }
  if (!byHandle.size) throw new Error(`The shop's live catalogue (${base}) is empty. Nothing was changed.`);
  return byHandle;
}

export function checkShopify(products, R, catalog) {
  const origin = String(R.shopOrigin || '').replace(/\/+$/, '');
  const st = { origin, live: catalog.size, checked: 0, gone: 0, soldOut: 0, duplicates: 0, pictures: 0, links: 0 };
  const same = (a, b) => String(a ?? '').trim() !== '' && String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();
  const abs = u => (String(u || '').startsWith('//') ? 'https:' + u : String(u || ''));
  const src = v => (v && typeof v === 'object' ? v.src : v) || '';
  const found = [];
  for (const p of products) {
    if (!p.page || !R.shop.test(p.page)) continue;
    const m = /^https:\/\/[^/]+\/products\/([^/?#]+)\/?$/i.exec(p.page);
    if (!m) continue;
    st.checked++;
    let handle;
    try { handle = decodeURIComponent(m[1]).toLowerCase(); } catch { handle = m[1].toLowerCase(); }
    const lp = catalog.get(handle);
    if (!lp) { p.shopCheck = 'gone'; st.gone++; continue; }
    const vs = Array.isArray(lp.variants) ? lp.variants.filter(Boolean) : [];
    if (!vs.some(v => v.available === true)) { p.shopCheck = 'soldOut'; st.soldOut++; continue; }
    // The option of this card: the ?variant= id of the feed's link, else the SKU, else the variant id.
    const linkVariant = (/[?&]variant=(\d+)/.exec(String(p.link || '')) || [])[1] || '';
    const variant = (linkVariant && vs.find(v => same(v.id, linkVariant))) || vs.find(v => same(v.sku, p.firstVariant)) || vs.find(v => same(v.id, p.firstVariant)) || null;
    // That option sold out on the shop (others not): the link opens the page without ?variant=, so the shop shows an
    // option that can be bought, and the card shows that option's picture.
    const shown = variant && variant.available === true ? variant : (variant ? vs.find(v => v.available === true) : null);
    const imgs = Array.isArray(lp.images) ? lp.images.filter(Boolean) : [];
    const ofVariant = shown ? imgs.find(i => Array.isArray(i.variant_ids) && i.variant_ids.some(id => same(id, shown.id))) : null;
    const pic = realImage(abs(src(shown && shown.featured_image))) || realImage(abs(src(ofVariant))) || realImage(abs(src(imgs[0])));
    const newPicture = Boolean(pic) && pic !== p.image;
    p.image = pic; // '' when the shop shows no picture either: the product is left out ("no image")
    // The extra photos (lessons L206) from the same live catalogue, not from the feed (a feed picture can be a deleted file):
    // the shop's photos of the whole product or of this option, never those of another option.
    const mine = i => !Array.isArray(i.variant_ids) || !i.variant_ids.length || (shown && i.variant_ids.some(id => same(id, shown.id)));
    p.extras = extraImages(pic, imgs.filter(mine).map(i => abs(src(i))));
    // The shop's live catalogue lists every photo it shows now: it may set or clear them, like a feed with the columns.
    p.photosKnown = true;
    const page = `${origin}/products/${encodeURIComponent(String(lp.handle))}`;
    // R.pageLink: one card covers every size (clothing), so the link opens the page, not one size.
    const link = !R.pageLink && variant && variant === shown ? `${page}?variant=${variant.id}` : page;
    const newLink = link !== p.link;
    p.page = page;
    p.link = link;
    // The shop's own product type and tags ("Trainers", "Men's", "Womens") help the rules place the product.
    p.shopType = String(lp.product_type || '').trim();
    p.shopTags = (Array.isArray(lp.tags) ? lp.tags : String(lp.tags || '').split(',')).map(t => String(t).trim()).filter(Boolean);
    p.shopHandle = handle;
    p.shopVariant = variant ? String(variant.id) : '';
    found.push({ p, newPicture, newLink });
  }
  // An older feed's copy: no real option of its own while another card has one, or the same page and option twice.
  const hasOption = new Set(found.filter(f => f.p.shopVariant).map(f => f.p.shopHandle));
  const seen = new Set();
  for (const { p, newPicture, newLink } of found) {
    const k = `${p.shopHandle}|${p.shopVariant}`;
    if ((!p.shopVariant && hasOption.has(p.shopHandle)) || seen.has(k)) { p.shopCheck = 'duplicate'; st.duplicates++; continue; }
    seen.add(k);
    if (newPicture) st.pictures++;
    if (newLink) st.links++;
  }
  return st;
}

// A fixed pseudo-random rank of a product id (FNV-1a), so a limit keeps the same products at every refresh (L164).
export function stableRank(id) {
  let h = 2166136261;
  for (const ch of String(id || '')) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}

// images (lessons L206): the SQL also writes the extra photos (column images). Only when the site database has that column:
// the import tools ask the database first (read-only) and then set GW_IMAGES_COLUMN=1 for this plan; without it the SQL is
// exactly as before, so an import into a database without the column never fails.
export async function planLegacyImport({ archive, retailer, outDir, now = new Date(), fetchImpl, allowOld = false, images = process.env.GW_IMAGES_COLUMN === '1' }) {
  const rules = await loadRules(retailer);
  const R = rules.RULES;
  const NET = networkOf(rules);
  const read = await readProducts({ archive, rules });
  const { files, rows } = read;
  // GW_FEED_MAX_AGE_HOURS (set by tools/legacy-import-batch.ps1 -FreshHours, lessons L236): a re-import used as a refresh
  // takes only feed files downloaded in the last N hours. An older copy (its download failed or was refused) would write
  // today's «Price checked» on old prices, so the shop is not imported and the report says why.
  const maxAgeHours = Number(process.env.GW_FEED_MAX_AGE_HOURS || 0);
  if (maxAgeHours > 0) {
    const tooOld = staleFeedFiles(feedPaths({ archive, rules }), maxAgeHours, now);
    if (tooOld.length) throw new Error(tooOld.map(o => `${o.file}: το feed κατέβηκε ${o.at}, πριν από πάνω από ${maxAgeHours} ώρες: δεν έγινε εισαγωγή, δεν άλλαξε τίποτα (L236)`).join('\n'));
  }
  // rules.feedTooOld (bol.com, L204): the import refuses a feed file older than the rules allow (run the download again);
  // the dry run of tools/bol-import-plan.mjs (allowOld) makes the plan and lists them.
  const oldFiles = typeof rules.feedTooOld === 'function' ? Object.entries(read.fileStamps).filter(([, s]) => rules.feedTooOld(s, now)) : [];
  if (oldFiles.length && !allowOld) {
    const say = typeof rules.oldFileMessage === 'function' ? rules.oldFileMessage : (f, s) => `${f}: feed from ${s}, too old`;
    throw new Error(oldFiles.map(([f, s]) => say(f, s)).join('\n'));
  }
  // rules.RULES.joinSameName: options of one product page with the SAME name (e.g. two sizes of "Director Chair Covers")
  // become one card with the lowest in-stock price. Options with different names (colours, sets) stay separate cards.
  const products = R.joinSameNameAcrossFeeds ? joinSameName(read.products, { acrossFeeds: true })
    : (R.joinSameName ? joinSameName(read.products) : read.products);
  let shopImages = null, shopCheck = null;
  if (R.shopifyCheck) shopCheck = checkShopify(products, R, await readShopifyCatalog(R.shopOrigin, fetchImpl ? { fetchImpl, pauseMs: 0 } : {}));
  else if (R.shopifyImages) shopImages = await fillShopifyImages(products, R, fetchImpl ? { fetchImpl, pauseMs: 0 } : {});
  const markers = {};
  for (const s of R.sites) markers[s] = await foreignMarkersFor(s);
  const accepted = Object.fromEntries(R.sites.map(s => [s, []]));
  const rejected = {};
  const reject = (p, why) => { (rejected[why] ||= []).push(p); };
  // One card per product number and site: the sites have a unique key on (retailer, merchant_product_id) (CGW too), and
  // one SGS product came in both feeds with two different links (import of 29 Oct 2026 stopped at file 0002, L85).
  const takenIds = new Set();
  for (const p of products) {
    if (!p.name) { reject(p, 'no product name'); continue; }
    if (p.shopCheck === 'gone') { reject(p, "not on the shop's site any more (page not found)"); continue; }
    if (p.shopCheck === 'soldOut') { reject(p, "sold out on the shop's site"); continue; }
    if (p.shopCheck === 'duplicate') { reject(p, 'the same shop product twice in the feeds (older copy)'); continue; }
    if (!p.inStockVariants && !p.unknownStock) { reject(p, 'out of stock in every size'); continue; }
    if (!p.prices.length) { reject(p, 'no price'); continue; }
    const price = Math.min(...p.prices);
    if (price > R.maxPrice) { reject(p, `price above ${money(R.currency, R.maxPrice)} (looks wrong)`); continue; }
    if (R.minPrice && price < R.minPrice) { reject(p, `price under ${money(R.currency, R.minPrice)} (too small to list)`); continue; }
    if (!/^https:\/\//i.test(p.image || '')) { reject(p, 'no image'); continue; }
    if (!R.shop.test(p.link || '')) { reject(p, `link is not the shop's own page (${hostOf(p.link) || 'no link'})`); continue; }
    if (p.currency && p.currency !== R.currency) { reject(p, `currency ${p.currency}, expected ${R.currency}`); continue; }
    // CJ, Rakuten, Daisycon: the product's own tracking link earns the commission; without one the click would not pay (L86, L128).
    if (NET && !NET.isLink(p.tracked)) { reject(p, `no ${NET.label} tracking link (the click would not pay)`); continue; }
    const c = rules.classify({ name: p.name, feedCategory: p.feedCategory, awinCategory: p.awinCategory, url: p.link, brand: p.brand,
      shopType: p.shopType || '', shopTags: p.shopTags || [], info: p.info || null });
    if (c.reject) { reject(p, c.reject); continue; }
    if (!accepted[c.site]) { reject(p, `site ${c.site} is not in the plan`); continue; }
    // The rules may give a better card name (e.g. a shaker called only "Pink" in the feed).
    const name = c.name || (rules.displayName ? rules.displayName(p.name) : p.name);
    const hit = markerHit(name, markers[c.site]);
    if (hit) { reject(p, `name has text that belongs to another site ("${hit}")`); continue; }
    // On KGW/HGW/GGW the merchant id is the unique key, so it must be the same on every run: the product key
    // (e.g. the Shopify handle), not the first size of the feed.
    const merchantId = STABLE_KEY_SITES.has(c.site)
      ? (p.key.startsWith('http') ? (p.key.replace(/^https?:\/\/[^/]+\/products\//i, '').replace(/^https?:.*/i, '') || p.firstVariant) : p.key)
      : (p.key.startsWith('http') ? p.firstVariant : p.key);
    const taken = `${c.site}|${String(merchantId || '').trim()}`;
    if (String(merchantId || '').trim() && takenIds.has(taken)) { reject(p, 'the same product number twice in the feeds (another link): kept once'); continue; }
    takenIds.add(taken);
    accepted[c.site].push({
      awin_product_id: `${NET ? NET.idPrefix : ''}${R.advertiserId}:${p.key.replace(/^https?:\/\/[^/]+\/products\//i, '')}`,
      merchant_product_id: merchantId,
      // rules.displayBrand: the brand as the site shows it ("100% PURE® - Purity Cosmetics Inc." -> "100% PURE").
      retailer: R.retailer, site_category: c.siteCategory, subcategory: c.subcategory,
      brand: (rules.displayBrand ? rules.displayBrand(p.brand) : p.brand) || null,
      product_name: name, feed_product_name: p.name, price, currency: R.currency, stock_status: 'in stock',
      merchant_category: p.feedCategory || null, image_url: p.image,
      // Up to 4 extra photos (lessons L206): written only when the site database has the images column (opts.images), and
      // only from a feed that has the photo columns (photosKnown); otherwise the row's photos stay as they are.
      images: encodeImages(extraImages(p.image, p.extras || [])), photosKnown: Boolean(p.photosKnown),
      affiliate_url: NET ? httpsLink(p.tracked)
        : `https://www.awin1.com/cread.php?awinmid=${R.advertiserId}&awinaffid=${AWIN_PUBLISHER_ID}&ued=${encodeURIComponent(R.keepQuery ? (p.link || p.page) : (p.page || p.link))}`,
      ean: /^\d{8,14}$/.test(p.ean || '') ? p.ean : null, variants: p.variants,
      // The row's own freshness date (bol.com: its download time, L204); else the time of the plan, as before.
      updated_at: p.fresh || null,
      // Placed only because of the feed category (no clear word in the name): listed in the report for checking.
      doubt: Boolean(c.doubt)
    });
  }
  // rules.RULES.sameNameCheapest (lessons L161): a marketplace (DHgate) lists the same product from several sellers under
  // the same name, at different prices. Only the cheapest stays, with ITS OWN link and picture (not joined into one card,
  // which would show one seller's price with another seller's link). The others are left out with this reason.
  if (R.sameNameCheapest) for (const s of R.sites) {
    const best = new Map();
    for (const p of accepted[s]) { const k = sameNameKey(p.product_name); const b = best.get(k); if (!b || p.price < b.price) best.set(k, p); }
    const keep = new Set(best.values());
    for (const p of accepted[s]) if (!keep.has(p)) reject({ name: p.feed_product_name, feedCategory: p.merchant_category, price: p.price }, R.sameNameCheapestReason || 'same name from another seller at a higher price (the cheapest is kept)');
    accepted[s] = accepted[s].filter(p => keep.has(p));
  }
  // rules.RULES.maxPerSubcategory (lessons L164): a marketplace with a huge catalogue (TEMU US, 169,875 products) gives
  // each subcategory of a site at most this many cards, so it adds variety without burying the other shops. Which ones
  // stay is fixed by the product id (the same ones at every refresh), not by price or by the feed's order.
  // rules.RULES.maxPerSubcategoryIn (17 Nov 2026, lessons L183): a smaller limit for the subcategories of some categories
  // of the site ({ 'Home Decor': 60 }), so a big shop never takes a category of an older site over its 20,000 (Westwing on
  // HGW: its 5 countries would have taken "Home Decor" from 14,780 to ~29,400). The other categories keep maxPerSubcategory.
  const capIn = R.maxPerSubcategoryIn || {};
  // Since 29 Dec 2026 (lessons L394) lib/limits.mjs decides: only marketplaces and three very big shops keep their own limit.
  const capOf = cat => groupLimit(R.key, Number(capIn[cat]) > 0 ? Number(capIn[cat]) : R.maxPerSubcategory);
  if (R.maxPerSubcategory > 0 || Object.keys(capIn).length) for (const s of R.sites) {
    const groups = new Map();
    for (const p of accepted[s]) { const k = `${p.site_category}|${p.subcategory}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
    const keep = new Set();
    const capFor = new Map();
    for (const list of groups.values()) {
      const cap = capOf(list[0].site_category);
      if (!(cap > 0)) { for (const p of list) keep.add(p); continue; }
      list.sort((a, b) => stableRank(a.awin_product_id) - stableRank(b.awin_product_id) || String(a.awin_product_id).localeCompare(String(b.awin_product_id)));
      for (const p of list.slice(0, cap)) keep.add(p);
      for (const p of list) capFor.set(p, cap);
    }
    for (const p of accepted[s]) if (!keep.has(p)) reject({ name: p.feed_product_name, feedCategory: p.merchant_category, price: p.price }, `over the ${capFor.get(p)} cards per subcategory kept from this shop`);
    accepted[s] = accepted[s].filter(p => keep.has(p));
  }
  // One shop never brings more than SHOP_MAX cards to one site (the owner, 15 Dec 2026), the same ones at every refresh.
  const shopMax = shopLimit(R.key);
  if (shopMax > 0) for (const s of R.sites) {
    if (accepted[s].length <= shopMax) continue;
    const order = [...accepted[s]].sort((a, b) => stableRank(a.awin_product_id) - stableRank(b.awin_product_id) || String(a.awin_product_id).localeCompare(String(b.awin_product_id)));
    const keep = new Set(order.slice(0, shopMax));
    for (const p of accepted[s]) if (!keep.has(p)) reject({ name: p.feed_product_name, feedCategory: p.merchant_category, price: p.price }, `over the ${shopMax} cards kept from one shop`);
    accepted[s] = accepted[s].filter(p => keep.has(p));
  }
  mkdirSync(outDir, { recursive: true });
  const sqlFiles = {};
  for (const s of R.sites) sqlFiles[s] = writeSql(join(outDir, 'sql', s), accepted[s], R, s, now, images);
  const altOnly = products.filter(p => p.altOnly && !/^https:\/\//i.test(p.image || '')).length;
  const text = renderPlan({ R, files, rows, products, accepted, rejected, sqlFiles, now, shopImages, shopCheck, images, altOnly });
  writeFileSync(join(outDir, 'report.txt'), text);
  // For the import tool: how many products each site should have from this retailer after the import.
  // addOnly: the plan covers only part of a shop that is already on the site, so the import must not hide the rest.
  // paused (bol.com, lessons L204): the plan is made, but tools/legacy-import.ps1 changes nothing while it is set.
  // oldestFeedStamp (bol.com, L204): the oldest download time of the files read; tools/legacy-import.ps1 checks it again
  // when it loads (tools/lib/bol-guard.ps1: older than 12 hours, nothing is loaded).
  const stamps = Object.values(read.fileStamps).filter(Boolean).sort();
  const summary = { retailer: R.retailer, advertiserId: R.advertiserId, addOnly: Boolean(R.addOnly), ...(R.paused ? { paused: String(R.paused) } : {}),
    ...(stamps.length ? { oldestFeedStamp: stamps[0] } : {}), sites: {} };
  for (const s of R.sites) {
    const byCat = {};
    for (const p of accepted[s]) byCat[p.site_category] = (byCat[p.site_category] || 0) + 1;
    summary.sites[s] = { products: accepted[s].length, files: sqlFiles[s].length, byCategory: byCat };
  }
  writeFileSync(join(outDir, 'plan.json'), JSON.stringify(summary, null, 2));
  return { files, rows, products: products.length, accepted, rejected, text, oldFiles };
}

const q = v => (v === null || v === undefined) ? 'NULL' : (typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const COLS = ['awin_product_id', 'merchant_product_id', 'retailer', 'site_category', 'subcategory', 'brand', 'product_name', 'feed_product_name',
  'price', 'currency', 'stock_status', 'merchant_category', 'image_url', 'affiliate_url', 'ean', 'is_active', 'created_at', 'updated_at'];
// opts.images (lessons L206): one more column, the extra photos. A product the import already writes gets them in the same
// statement (no extra row is written: D1 counts the row once, and no index has the column).
const colsOf = opts => (opts.images ? [...COLS, 'images'] : COLS);

// opts.site: which unique key the table has (STABLE_KEY_SITES). opts.keepCategory: a product already on the site keeps
// its category and subcategory (only new products get the category of these rules). opts.replace: subcategory names an
// earlier plan wrote that the site does not use (lessons L56): a product already on the site with one of them gets the
// plan's category and subcategory; every other product keeps its own.
export function insertSql(items, stamp, opts = {}) {
  // Rows from a feed without the photo columns (photosKnown false) never name the images column: a new one gets NULL, one
  // already on the site keeps its photos. They go in their own statement (one column list per statement).
  if (opts.images) {
    const keep = items.filter(p => p.photosKnown === false);
    if (keep.length) {
      const known = items.filter(p => p.photosKnown !== false);
      return (known.length ? insertSql(known, stamp, opts) : '') + insertSql(keep, stamp, { ...opts, images: false });
    }
  }
  const COLS = colsOf(opts);
  const values = items.map(p => '(' + [p.awin_product_id, p.merchant_product_id, p.retailer, p.site_category, p.subcategory, p.brand, p.product_name,
    p.feed_product_name, p.price, p.currency, p.stock_status, p.merchant_category, p.image_url, p.affiliate_url, p.ean, 1, stamp, p.updated_at || stamp,
    ...(opts.images ? [p.images ?? null] : [])].map(q).join(', ') + ')');
  const stable = STABLE_KEY_SITES.has(String(opts.site || ''));
  // opts.keepNames (rules keepSiteNames, lessons L79): a product already on the site keeps its shown name (translated);
  // feed_product_name still follows the feed, so the shop's own name is always there to compare with.
  const skip = ['awin_product_id', 'retailer', 'created_at'].concat(stable ? ['merchant_product_id'] : [], opts.keepCategory ? ['site_category', 'subcategory'] : [], opts.keepNames ? ['product_name'] : []);
  const sets = COLS.filter(c => !skip.includes(c)).map(c => `${c}=excluded.${c}`);
  const replace = (opts.keepCategory && Array.isArray(opts.replace)) ? opts.replace.filter(Boolean) : [];
  if (replace.length) {
    const list = replace.map(q).join(', ');
    // SQLite reads products.<column> as the row's value BEFORE this update, so both lines test the old subcategory.
    sets.push(`site_category=CASE WHEN products.subcategory IN (${list}) THEN excluded.site_category ELSE products.site_category END`,
      `subcategory=CASE WHEN products.subcategory IN (${list}) THEN excluded.subcategory ELSE products.subcategory END`);
  }
  const update = sets.join(', ');
  // Lessons L339 (19 Dec 2026, D1 rows written $80 in a month): a product already on the site is written again only when
  // the feed changes something it shows (every column of the update but the date), when it was hidden, when its subcategory
  // is one the plan replaces, or when its date is older than 7 days (the nightly refresh's rule, L308 SITE_DATE_DAYS, so
  // the 30-day rule of L107 never hides a product its shop still sells). Before, every product of the plan was written
  // again on every import (row, indexes and search index), changed or not. The hide step (legacy-import-diff) goes by
  // ids, so a product left as it is stays on the site.
  const differs = COLS.filter(c => !skip.includes(c) && c !== 'updated_at').map(c => `products.${c} IS NOT excluded.${c}`);
  if (replace.length) differs.push(`products.subcategory IN (${replace.map(q).join(', ')})`);
  differs.push('products.updated_at IS NULL', "products.updated_at < datetime(excluded.updated_at, '-7 days')");
  const when = ` WHERE ${differs.join(' OR ')}`;
  const target = stable ? "(retailer, merchant_product_id) WHERE merchant_product_id IS NOT NULL AND TRIM(merchant_product_id) <> ''" : '(awin_product_id)';
  // A site with both keys (CGW): a second upsert clause for the Awin id (SQLite 3.35+, several ON CONFLICT clauses).
  const second = stable && AWIN_UNIQUE_TOO.has(String(opts.site || '')) ? ` ON CONFLICT(awin_product_id) DO UPDATE SET ${update}${when}` : '';
  return `INSERT INTO products (${COLS.join(', ')}) VALUES\n${values.join(',\n')}\nON CONFLICT${target} DO UPDATE SET ${update}${when}${second};\n`;
}

// One or more INSERT statements for these rows, each under MAX_STATEMENT_BYTES (a batch over it is split in two halves).
export function insertSqlLimited(items, stamp, opts = {}, maxBytes = MAX_STATEMENT_BYTES) {
  const sql = insertSql(items, stamp, opts);
  if (items.length <= 1 || Buffer.byteLength(sql, 'utf8') <= maxBytes) return sql;
  const half = Math.ceil(items.length / 2);
  return insertSqlLimited(items.slice(0, half), stamp, opts, maxBytes) + insertSqlLimited(items.slice(half), stamp, opts, maxBytes);
}

// keys.json of a plan (lessons L119, L229): [awin_product_id, merchant_product_id] of each product, only on the sites whose
// SQL updates a product found by the shop's own id (KGW, HGW, GGW, CGW); empty on MGW and WGW.
export function planKeys(items, site) {
  return STABLE_KEY_SITES.has(String(site || '').toLowerCase()) ? items.map(p => [p.awin_product_id, p.merchant_product_id]) : [];
}

function writeSql(dir, items, R, site, now, images = false) {
  mkdirSync(dir, { recursive: true });
  const replace = (R.keepCategory && R.replaceSubcategories && R.replaceSubcategories[site]) || [];
  const stamp = now.toISOString().slice(0, 19).replace('T', ' ');
  const out = [];
  for (let i = 0, n = 1; i < items.length; i += ROWS_PER_FILE, n++) {
    const part = items.slice(i, i + ROWS_PER_FILE);
    let sql = `-- PLAN ONLY. NOT EXECUTED. ${R.retailer} (Awin ${R.advertiserId}) -> ${site.toUpperCase()}, part ${n}, ${part.length} products, ${stamp} UTC.\n` +
      '-- Adds new products and updates the same products on a later run (same awin_product_id). Deletes nothing.\n';
    for (let j = 0; j < part.length; j += ROWS_PER_INSERT) sql += insertSqlLimited(part.slice(j, j + ROWS_PER_INSERT), stamp, { site, keepCategory: R.keepCategory, replace, keepNames: Boolean(R.keepSiteNames), images });
    const file = join(dir, String(n).padStart(4, '0') + '.sql');
    writeFileSync(file, sql);
    out.push(file);
  }
  // The products this run keeps on the site (a refresh hides the retailer's other products: sold out or gone).
  writeFileSync(join(dir, 'ids.txt'), items.map(p => p.awin_product_id).join('\n') + (items.length ? '\n' : ''));
  // The shop's own id of each product: on a site keyed by (retailer, merchant id) the comparison with the database matches
  // products that are already there under another Awin id (CGW, lessons L119), because there the SQL updates that row.
  // Only there (lessons L229): on MGW and WGW the SQL upserts by awin_product_id, so a row of the same shop id under an
  // old Awin id is NOT updated: a new row is added and the old one must be hidden like any product gone from the plan
  // (Tsakiris Mallas GR on WGW, 24 Nov 2026: the shop changed its page addresses, 1,808 old cards with prices of 19 Nov
  // stayed next to the new ones because the comparison counted them as "updated").
  writeFileSync(join(dir, 'keys.json'), JSON.stringify(planKeys(items, site)));
  // The products with their planned place, for the comparison with the database (subcategory names, L56).
  writeFileSync(join(dir, 'places.json'), JSON.stringify({ replace, places: items.map(p => [p.awin_product_id, p.site_category, p.subcategory]) }));
  return out;
}

function renderPlan({ R, files, rows, products, accepted, rejected, sqlFiles, now, shopImages, shopCheck, images = false, altOnly = 0 }) {
  const fmt = n => new Intl.NumberFormat('en-GB').format(n);
  const total = Object.values(accepted).reduce((a, l) => a + l.length, 0);
  const L = [`IMPORT PLAN (read-only, nothing executed) ${R.retailer} - ${R.network && NETWORK_LABEL[R.network] ? NETWORK_LABEL[R.network] : 'Awin'} ${R.advertiserId} - ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    `Feed files: ${files.join(', ') || 'none found'}`,
    `Feed rows: ${fmt(rows)} (one row per size) -> ${fmt(products.length)} products -> ${fmt(total)} would be imported, ${fmt(products.length - total)} left out`,
    ...(shopImages ? [`Pictures from the shop's product pages (the feed has none): ${fmt(shopImages.filled)} products (${fmt(shopImages.asked)} pages read)`] : []),
    ...(shopCheck ? [`Checked on the shop's live site (${shopCheck.origin}, ${fmt(shopCheck.live)} products there): ${fmt(shopCheck.checked)} feed products checked, `
      + `${fmt(shopCheck.gone)} gone from the site, ${fmt(shopCheck.soldOut)} sold out there, ${fmt(shopCheck.duplicates)} older copies; `
      + `${fmt(shopCheck.pictures)} pictures and ${fmt(shopCheck.links)} links set to the shop's current ones`] : []), ''];
  for (const [site, list] of Object.entries(accepted)) {
    L.push(`== ${site.toUpperCase()}: ${fmt(list.length)} products (SQL files: ${sqlFiles[site].length}, not executed) ==`);
    const byCat = {};
    for (const p of list) ((byCat[p.site_category] ||= {})[p.subcategory] ||= []).push(p);
    for (const [cat, subs] of Object.entries(byCat).sort((a, b) => count(b[1]) - count(a[1]))) {
      L.push(`-- ${cat}: ${fmt(count(subs))} | ` + Object.entries(subs).sort((a, b) => b[1].length - a[1].length).map(([s, l]) => `${s} ${fmt(l.length)}`).join(', '));
      const all = Object.values(subs).flat();
      const prices = all.map(p => p.price).sort((a, b) => a - b);
      const m = v => money(R.currency, v);
      L.push(`   price ${m(prices[0])} to ${m(prices[prices.length - 1])}, middle ${m(prices[Math.floor(prices.length / 2)])}`);
      const subList = Object.entries(subs).sort((a, b) => b[1].length - a[1].length);
      // One category with several subcategories (e.g. Joybuy beauty): samples from every subcategory, not 20 from the largest.
      const picks = subList.length > 1 ? subList.flatMap(([, l]) => spread(l, Math.max(3, Math.min(8, Math.ceil(48 / subList.length))))) : spread(all, 20);
      // The shop's own name too when the card name differs from it, so the dry run shows what the rules did (13 Nov 2026).
      const feedName = p => (p.feed_product_name && p.feed_product_name.toLowerCase() !== String(p.product_name).toLowerCase()) ? ` [feed: ${String(p.feed_product_name).slice(0, 70)}]` : '';
      for (const p of picks) L.push(`   - ${p.product_name} | ${p.brand || '-'} | ${m(p.price)} | ${p.subcategory} | ${p.variants} option(s)${feedName(p)}`);
    }
    const doubtful = list.filter(p => p.doubt);
    if (doubtful.length) {
      L.push(`-- CHECK: ${fmt(doubtful.length)} placed only because of the feed category (no clear word in the name):`);
      for (const p of spread(doubtful, 40)) L.push(`   - ${p.product_name} | ${money(R.currency, p.price)} | ${p.merchant_category || '-'}`);
    }
    L.push('');
  }
  L.push('== LEFT OUT, by reason ==');
  for (const [why, list] of Object.entries(rejected).sort((a, b) => b[1].length - a[1].length)) {
    L.push(`-- ${fmt(list.length)}  ${why}`);
    for (const p of spread(list, /not sure|no men\/women/.test(why) ? 30 : 10)) L.push(`   - ${p.name} [${p.feedCategory || '-'}]`);
  }
  const all = Object.values(accepted).flat();
  const withEan = all.filter(p => p.ean).length;
  const withPhotos = all.filter(p => p.images).length;
  const unknownPhotos = all.filter(p => !p.photosKnown).length;
  L.push('', 'Notes:',
    `- Extra photos (L206): ${fmt(withPhotos)} of ${fmt(all.length)} products have 1-4 more photos in the feed; ${images ? 'the SQL writes them (column images).' : 'the SQL does not write them (the site database has no images column yet).'}`
      + (images && unknownPhotos ? ` ${fmt(unknownPhotos)} come from a feed without the photo columns: their photos on the site stay as they are.` : ''),
    ...(altOnly ? [`- Extra photos (L206): ${fmt(altOnly)} products have a photo only in the extra photo columns (alternate_image ...); it is never taken as the main photo, so they are left out ("no image").`] : []),
    `- Prices are ${R.currency}. Each product shows its lowest in-stock size price.`,
    withEan ? `- ${fmt(withEan)} of ${fmt(all.length)} products have an EAN, so the same product from other retailers can be shown together.`
      : '- The feed has no EAN, so these products are not joined with the same product from other retailers.',
    ...(R.addOnly ? [`- Add-only plan: it covers only part of ${R.retailer}. Its other products on the site stay as they are; nothing is hidden.`] : []),
    // Chat 4 / Manager, 10 Dec 2026: on these sites the name follows the feed (a frozen old name could show a size or model
    // the retailer no longer sells, L107), and the address is built from the saved name, so it follows the name too.
    '- Page addresses: on this site the address follows the product name, so a product the feed renames gets the address of its new name; its old address answers with one 301 to it, and the sitemap lists only the new one.',
    '- Nothing was changed. An import needs a backup of the site database first and your approval phrase.');
  return L.join('\n') + '\n';
}

const count = subs => Object.values(subs).reduce((a, l) => a + l.length, 0);
function spread(list, n) {
  if (list.length <= n) return list;
  const out = [];
  for (let i = 0; i < n; i++) out.push(list[Math.floor(i * list.length / n)]);
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const val = n => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : ''; };
  const archive = resolve(val('archive') || '');
  const retailer = String(val('retailer') || '').toLowerCase();
  const out = resolve(val('out') || 'legacy-import-plan');
  if (!existsSync(archive) || !retailer) { console.error('Usage: --archive <dir> --retailer <key> --out <dir>'); process.exit(2); }
  const r = await planLegacyImport({ archive, retailer, outDir: out });
  if (!r.files.length) { console.error('No feed file for this retailer in the archive.'); process.exit(4); }
  console.log(`Report: ${join(out, 'report.txt')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.error(e && e.message ? e.message : e); process.exit(1); });
