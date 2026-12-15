// Repair of product names with "�" (U+FFFD) from the Linkwise download (lessons L304, 13 Dec 2026). Until the fix of
// tools/tgw-import-plan.mjs readCsvRecords, a Greek letter whose two bytes came in two network chunks was written as "��"
// ("AMIO Βούρτσα καθ��ρισμού"), and the import copied it into product_name (and feed_product_name, merchant_category,
// brand). After a new Linkwise download with the fixed tool, the feed has the right name for the same product.
// A field is changed only when the feed's text is the same in every other character: each run of "�" stands for ONE or
// TWO characters of the feed (a cut letter gives 2 or 3 "�"), and every other character must be identical, in place.
// Only the broken fields change: never product_slug, updated_at, prices or anything else. Products whose name came broken
// from the shop itself (not Linkwise: bol.com "180�C", HOROW "�C", Ghost Bikes "Women�s") are not touched here.
// Used by tools/legacy-fix-names.ps1 -FromLinkwiseFeed.
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readCsvRecords } from '../tgw-import-plan.mjs';
import { rowsFromWrangler } from './tidy.mjs';

const BAD = '�';
// The fields repaired, by layout of the site database (older sites have feed_product_name, newer ones do not).
export const FIELDS = {
  old: ['product_name', 'feed_product_name', 'merchant_category', 'brand'],
  new: ['product_name', 'merchant_category', 'brand']
};
// The feed column that holds the right text of each field.
const FEED_COLUMN = { product_name: 'product_name', feed_product_name: 'product_name', merchant_category: 'merchant_category', brand: 'brand_name' };

// The SELECT (no % < > & | ^: the PowerShell tool passes it on a cmd line). Only products of Linkwise programmes.
export function rowsSql(layout) {
  const f = FIELDS[layout];
  if (!f) throw new Error('layout must be old or new');
  return `SELECT id, retailer, awin_product_id, merchant_product_id, ${f.join(', ')} FROM products WHERE substr(awin_product_id, 1, 2) = 'lw' AND (${f.map(c => `instr(${c}, char(65533))`).join(' OR ')}) ORDER BY id`;
}

// "lw10814:<id>" (older sites) or "lw302-13457" (newer sites) -> { prog: '10814', id: '<id>' }.
export function linkwiseKey(awinProductId, merchantProductId = '') {
  const m = /^lw(\d{1,9})[:-](.+)$/.exec(String(awinProductId || ''));
  if (!m) return null;
  return { prog: m[1], id: String(merchantProductId || '').trim() || m[2] };
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// broken: text with runs of "�"; good: the feed text. Returns the repaired text, or '' when there is no sure repair.
export function repairWith(broken, good) {
  const b = String(broken ?? ''), g = String(good ?? '');
  if (!b.includes(BAD) || !g || g.includes(BAD)) return '';
  const parts = b.split(/�+/u);
  const re = new RegExp(`^${parts.map(esc).join('(.{1,2}?)')}$`, 'su');
  const m = re.exec(g);
  if (!m) return '';
  let out = parts[0];
  for (let i = 1; i < parts.length; i++) out += m[i] + parts[i];
  return out.includes(BAD) ? '' : out;
}

// The rows of one feed file that are needed: id -> { product_name, merchant_category, brand_name }.
export async function readFeed(file, ids) {
  const map = new Map();
  let header = null;
  for await (const rec of readCsvRecords(createReadStream(file).pipe(createGunzip()))) {
    if (!header) { header = rec.map(h => String(h).trim().toLowerCase().replace(/^﻿/, '')); continue; }
    const get = n => { const i = header.indexOf(n); return i >= 0 ? String(rec[i] ?? '') : ''; };
    const id = get('merchant_product_id').trim();
    if (!id || !ids.has(id) || map.has(id)) continue;
    map.set(id, { product_name: get('product_name'), merchant_category: get('merchant_category'), brand_name: get('brand_name') });
  }
  return map;
}

// rows: from the SELECT; feeds: Map prog -> Map id -> feed row (or null when the file is missing).
export function plan(rows, layout, feeds) {
  const fields = FIELDS[layout];
  const rename = [], skip = [];
  for (const r of rows) {
    const key = linkwiseKey(r.awin_product_id, r.merchant_product_id);
    const feed = key && feeds.get(key.prog);
    const f = feed ? feed.get(key.id) : null;
    const set = {}, from = {};
    let why = '';
    if (!key) why = 'not a Linkwise product';
    else if (!feed) why = `no feed LINKWISE_${key.prog}.csv.gz on this PC`;
    else if (!f) why = 'no longer in the feed';
    for (const c of fields) {
      const v = r[c];
      if (v == null || !String(v).includes(BAD)) continue;
      if (why) continue;
      const good = f[FEED_COLUMN[c]];
      if (String(good || '').includes(BAD)) { why = 'the feed still has "�": download it again with the fixed tool (L304)'; continue; }
      const to = repairWith(v, good);
      if (to) { set[c] = to; from[c] = String(v); } else if (!why) why = `${c}: the feed text differs in other characters too`;
    }
    if (Object.keys(set).length && !why) rename.push({ id: Number(r.id), retailer: r.retailer, set, from });
    else skip.push({ id: Number(r.id), retailer: r.retailer, name: String(r.product_name || ''), why: why || 'nothing to repair' });
  }
  return { hide: [], rename, skip };
}

const sq = v => `'${String(v).replace(/'/g, "''")}'`;
// Only the broken fields, by id; the rollback writes back exactly what was there.
export function sqlFiles(p) {
  const change = [], undo = [];
  for (const r of p.rename) {
    const cols = Object.keys(r.set);
    change.push(`UPDATE products SET ${cols.map(c => `${c} = ${sq(r.set[c])}`).join(', ')} WHERE id = ${r.id};`);
    undo.push(`UPDATE products SET ${cols.map(c => `${c} = ${sq(r.from[c])}`).join(', ')} WHERE id = ${r.id};`);
  }
  return { change: change.join('\n') + '\n', rollback: undo.join('\n') + '\n' };
}

export function renderPlan(p) {
  const fmt = n => new Intl.NumberFormat('en-GB').format(n);
  const L = [`Θα διορθώνονταν: ${fmt(p.rename.length)} προϊόντα | Χωρίς σίγουρη διόρθωση (μένουν όπως είναι): ${fmt(p.skip.length)}`];
  const byShop = new Map();
  for (const r of p.rename) byShop.set(r.retailer, (byShop.get(r.retailer) || 0) + 1);
  if (byShop.size) L.push('Ανά κατάστημα: ' + [...byShop].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${fmt(v)}`).join(' · '));
  if (p.rename.length) {
    L.push('', `Δείγμα (πριν -> μετά), ${Math.min(40, p.rename.length)} από ${fmt(p.rename.length)}:`);
    for (const r of p.rename.slice(0, 40)) {
      const c = r.set.product_name ? 'product_name' : Object.keys(r.set)[0];
      L.push(`   - [${r.id}] ${String(r.from[c]).slice(0, 110)}`, `     -> ${String(r.set[c]).slice(0, 110)}`);
    }
  }
  if (p.skip.length) {
    const why = new Map();
    for (const s of p.skip) why.set(s.why, (why.get(s.why) || 0) + 1);
    L.push('', 'Χωρίς σίγουρη διόρθωση, ανά αιτία:');
    for (const [k, v] of [...why].sort((a, b) => b[1] - a[1])) L.push(`   - ${fmt(v)}: ${k}`);
    L.push('', 'Δείγμα:');
    for (const s of p.skip.slice(0, 15)) L.push(`   - [${s.id}] ${s.retailer}: ${s.name.slice(0, 100)} (${s.why})`);
  }
  return L.join('\n') + '\n';
}

// node fixnames-feed.mjs sql <old|new>
// node fixnames-feed.mjs plan <wrangler-output.txt> <outDir> <old|new> <feed folder>
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [cmd, a, out, layout, archive] = process.argv.slice(2);
  if (cmd === 'sql') console.log(rowsSql(a));
  else if (cmd === 'plan') {
    const rows = rowsFromWrangler(readFileSync(a, 'utf8'));
    const need = new Map();
    for (const r of rows) {
      const k = linkwiseKey(r.awin_product_id, r.merchant_product_id);
      if (!k) continue;
      if (!need.has(k.prog)) need.set(k.prog, new Set());
      need.get(k.prog).add(k.id);
    }
    const feeds = new Map();
    for (const [prog, ids] of need) {
      const file = join(archive, `LINKWISE_${prog}.csv.gz`);
      if (existsSync(file)) feeds.set(prog, await readFeed(file, ids));
    }
    const p = plan(rows, layout, feeds);
    mkdirSync(out, { recursive: true });
    const f = sqlFiles(p);
    writeFileSync(join(out, 'change.sql'), f.change);
    writeFileSync(join(out, 'rollback.sql'), f.rollback);
    writeFileSync(join(out, 'plan.txt'), renderPlan(p));
    writeFileSync(join(out, 'counts.txt'), `${p.rename.length} ${p.skip.length}\n`);
  } else { console.log('usage: sql <old|new> | plan <rows> <outDir> <old|new> <feed folder>'); process.exit(2); }
}
