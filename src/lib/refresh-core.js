// The refresh of products ALREADY on the Gear World sites from their feeds: which rows change, which hide, what it costs
// in D1. Pure functions, no Node.js module: shared by the PC tool (tools/legacy-refresh-plan.mjs, lessons L58-L60) and the
// nightly cloud refresh (src/feed-refresh.js, lessons L265), so both decide exactly the same way. Moved here unchanged
// from tools/legacy-refresh-plan.mjs and tools/legacy-import-plan.mjs.
import { parsePrice } from './csv.js';
import { realImage } from './photos.js';
import { IN_STOCK_WORDS } from '../db.js';

// The in_stock column of an Awin feed: true (in stock), false (sold out) or null (not given or not readable).
export function stockFlag(raw) {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === '') return null;
  if (/^\d+$/.test(s)) return Number(s) > 0;
  if (/^(yes|y|true|in stock|in_stock|instock|available|limited stock|limited_stock)$/.test(s)) return true;
  if (/^(no|n|false|out of stock|out_of_stock|outofstock|sold out|discontinued)$/.test(s)) return false;
  return null;
}

// The product picture (lessons L38): the first real picture of these columns (src/lib/photos.js realImage).
export const IMAGE_COLUMNS = ['merchant_image_url', 'large_image', 'merchant_thumb_url', 'aw_image_url', 'aw_thumb_url', 'image_link'];
export function pickImage(get) {
  for (const c of IMAGE_COLUMNS) { const u = realImage(get(c)); if (u) return u; }
  return '';
}

export const STALE_DAYS = 30;
export const PRICE_JUMP = 3;

export const keyOf = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const inStockText = t => IN_STOCK_WORDS.includes(String(t ?? '').trim().toLowerCase());

// The feed row of a database row: the Awin product id, "<advertiser>:<shop id>", or the shop's own product id.
export function matchRow(row, feed) {
  const id = String(row.awin_product_id || '');
  if (feed.byAw.has(id)) return feed.byAw.get(id);
  const colon = id.indexOf(':');
  if (colon > 0 && feed.byMid.has(id.slice(colon + 1))) return feed.byMid.get(id.slice(colon + 1));
  const mid = String(row.merchant_product_id || '');
  if (mid && feed.byMid.has(mid)) return feed.byMid.get(mid);
  return null;
}

// Rows written per changed column: 1 for the row, plus 1 for every index that holds the column (measured on the CGW
// layout with the wrangler local D1, 25 Oct 2026: price 3, picture 1, stock 1, hide 12 = 1 + 11 indexes on is_active),
// plus 2 for every UPDATE trigger that fires on the column (lessons L59: on MGW, WGW, KGW, HGW and GGW the search index
// trigger fires on ANY update and rewrites the product's search entry; measured on the MGW layout, 26 Oct 2026:
// price 4, stock 3, hide 6). The CGW trigger fires only for name, brand, subcategory, retailer and category: +0.
export function writeCosts(rows) {
  const sqls = rows.map(r => String(r.sql || '')).filter(Boolean);
  const triggers = sqls.filter(s => /^\s*CREATE\s+TRIGGER\b/i.test(s));
  const indexes = sqls.filter(s => !/^\s*CREATE\s+TRIGGER\b/i.test(s));
  const onUpdate = triggers.map(s => /\bAFTER\s+UPDATE\b(?:\s+OF\s+([\s\S]*?))?\s+ON\s+["'`]?products\b/i.exec(s)).filter(Boolean)
    .map(m => (m[1] ? m[1].split(',').map(c => c.trim().replace(/["'`]/g, '').toLowerCase()) : null));
  // Every refresh UPDATE also sets updated_at (updateStatement, idsSql): an index that holds updated_at is written for any
  // change, once (lessons L193: idx_products_old_cover of the older sites' fast lists).
  const holds = (s, col) => new RegExp(`\\b${col}\\b`, 'i').test(s.replace(/^[^(]*\(/, ''));
  const per = col => 1 + indexes.filter(s => holds(s, col) || holds(s, 'updated_at')).length
    + 2 * onUpdate.filter(cols => cols === null || cols.includes(col) || cols.includes('updated_at')).length;
  return { price: per('price'), image_url: per('image_url'), stock_status: per('stock_status'), is_active: per('is_active') };
}

const picKey = u => String(u || '').split('?')[0].toLowerCase();

const daysBetween = (a, b) => (b - a) / 86400000;

function parseFeedDate(s) {
  const t = Date.parse(String(s).replace(' ', 'T'));
  return Number.isFinite(t) ? t : NaN;
}

export function planRefresh({ rows, feed, costs, maxWrites = 90000, now = new Date(), acceptJumps = false }) {
  const active = rows.filter(r => Number(r.is_active) === 1);
  // The products' own update date; without it, the date of the newest feed file on this PC (L39, L58).
  const newestTime = feed.newest ? parseFeedDate(feed.newest) : NaN;
  const fileTime = Number(feed.newestFile) > 0 ? Number(feed.newestFile) : NaN;
  const staleFrom = Number.isFinite(newestTime) ? 'products' : (Number.isFinite(fileTime) ? 'file' : '');
  const staleDays = staleFrom ? Math.floor(daysBetween(staleFrom === 'products' ? newestTime : fileTime, now.getTime())) : null;
  const stale = staleDays !== null && staleDays > STALE_DAYS;
  const changes = [];
  const gone = [];
  const soldOut = [];
  const bigPrice = [];
  const currencySkip = [];
  let same = 0;
  const feedStock = { in: 0, out: 0, unknown: 0 };
  for (const r of active) {
    const f = matchRow(r, feed);
    if (!f) { gone.push(Number(r.id)); continue; }
    feedStock[f.inStock === true ? 'in' : (f.inStock === false ? 'out' : 'unknown')]++;
    // The shop's own catalogue (L60): sold out on the shop -> hidden, as at import (L39); there is no feed to bring it back.
    if (feed.shop && f.inStock === false) { soldOut.push(Number(r.id)); continue; }
    const set = {}, old = {};
    if (Number.isFinite(f.price) && f.price > 0) {
      const curCurrency = String(r.currency || 'GBP').toUpperCase();
      const oldPrice = Number(r.price);
      if (f.currency && f.currency !== curCurrency) currencySkip.push({ id: Number(r.id), from: curCurrency, to: f.currency });
      else if (Math.abs(f.price - oldPrice) >= 0.005) {
        const big = oldPrice > 0 && (f.price > oldPrice * PRICE_JUMP || f.price < oldPrice / PRICE_JUMP);
        if (big) bigPrice.push({ id: Number(r.id), name: r.product_name || r.awin_product_id, from: oldPrice, to: f.price });
        // -AcceptJumps "<shop>": the owner checked these on the shop and wants them (Gardenista cushion covers, 28 Oct 2026).
        if (!big || acceptJumps) { set.price = f.price; old.price = oldPrice; }
      }
    }
    // A picture only when the feed has a real one and it is another picture (an Awin 200px proxy becomes the full image, L38).
    // From the shop's catalogue only when the saved picture is no longer one of the product's pictures (deleted, L39).
    const curPic = String(r.image_url || '');
    const keepPic = Array.isArray(f.images) && f.images.some(u => picKey(u) === picKey(curPic));
    if (f.image && f.image !== curPic && !keepPic) { set.image_url = f.image; old.image_url = r.image_url ?? null; }
    if (f.inStock !== null && f.inStock !== inStockText(r.stock_status)) {
      // The shop's own word when the site reads it the same way, else the engine's plain words.
      let text = String(f.stockText || '').trim();
      if (!text || inStockText(text) !== f.inStock) text = f.inStock ? 'in stock' : 'out_of_stock';
      set.stock_status = text; old.stock_status = r.stock_status ?? null;
    }
    if (!Object.keys(set).length) { same++; continue; }
    const writes = Math.max(...Object.keys(set).map(c => costs[c] || 1));
    changes.push({ id: Number(r.id), set, old, writes, name: r.product_name || '' });
  }
  // A feed that misses most products is more likely a broken download than a closed shop.
  const safe = !(active.length >= 100 && gone.length > active.length * 0.5);
  const hideAll = [...(safe ? gone : []), ...soldOut];
  // The budget: changes first (cheap, and they fix prices and pictures), then hides; the rest waits for the next run.
  let writes = 0;
  const doChanges = [], doHides = [];
  if (!stale) {
    for (const c of changes) { if (writes + c.writes > maxWrites) break; doChanges.push(c); writes += c.writes; }
    for (const id of hideAll) { if (writes + costs.is_active > maxWrites) break; doHides.push(id); writes += costs.is_active; }
  }
  const left = { changes: stale ? 0 : changes.length - doChanges.length, hides: stale ? 0 : hideAll.length - doHides.length };
  const count = col => doChanges.filter(c => col in c.set).length;
  return {
    active: active.length, matched: active.length - gone.length, same, changes: doChanges, hides: doHides, gone: gone.length, soldOut: soldOut.length, safe, stale, staleDays,
    staleFrom, feedStock, bigPrice, acceptJumps, currencySkip, writes, left, costs,
    counts: { price: count('price'), image_url: count('image_url'), stock_status: count('stock_status'),
      toOut: doChanges.filter(c => 'stock_status' in c.set && !inStockText(c.set.stock_status)).length,
      toIn: doChanges.filter(c => 'stock_status' in c.set && inStockText(c.set.stock_status)).length }
  };
}

// One feed row as the refresh reads it (the Awin column names): ids, price, currency, stock (true, false or null) and the
// main picture. Shared by the PC tool (readFeed) and the nightly Worker (lessons L265), so both read a row the same way.
export function feedProduct(get) {
  const qty = get('stock_quantity');
  let inStock = stockFlag(get('in_stock'));
  if (inStock === null && /^\d+$/.test(qty)) inStock = Number(qty) > 0;
  const statusText = get('stock_status');
  if (inStock === null && statusText) inStock = inStockText(statusText) ? true : (stockFlag(statusText) === false ? false : null);
  return {
    aw: get('aw_product_id'), mid: get('merchant_product_id'), price: parsePrice(get('search_price') || get('store_price')),
    currency: get('currency').toUpperCase(), inStock, stockText: statusText || get('in_stock') || qty, image: pickImage(get)
  };
}
