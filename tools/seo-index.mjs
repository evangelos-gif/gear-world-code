#!/usr/bin/env node
// The index allowlist of the 13 sites (chat 1, 11 Dec 2026; src/lib/seo-index.js): which products each site lets search
// engines index. READ-ONLY here: this file only builds SELECT statements, reads what tools/seo-index.ps1 saved from them,
// and writes the plan and the SQL files that the .ps1 sends (with its approval phrase). It never talks to a database.
//
// The rule, per product row of a site (UK view, the view Google gets and the sitemaps list, lessons L107):
//   "old"  the product was there before 15 Nov 2026 (created_at / first_seen_at) and its price was checked in the last
//          30 days (updated_at / last_seen_at), active, and its retailer delivers to the UK;
//   "gsc"  the product page had Search Console impressions in the last 90 days (tools/seo-index-data/<site>.txt,
//          read with OpenSEO; or an export given with -SearchConsole), active, and its retailer delivers to the UK (its
//          price check is not asked: the page itself is noindex while it is older than 30 days, L107).
// One home per product across the network: the same product (same retailer and the retailer's own product id, else the
// Awin product id) listed by the rule on several sites is indexed on ONE of them, its home, and left out of the others:
//   1. the site where it has the most Search Console impressions (Google already ranks it there);
//   2. else the site that has had it longest (the earliest first_seen / created_at: the first import);
//   3. else the first site in NETWORK_ORDER.
// A product with no retailer id at all has no home rule (it is its site's own).
//
// Usage (from tools/seo-index.ps1):
//   node tools/seo-index.mjs selects --site mgw --max 509409 [--before 2026-11-15] [--now <ISO>] [--extra <csv>...]
//   node tools/seo-index.mjs plan --dir <work dir> [--only mgw,wgw] [--before ...] [--now <ISO>] [--extra <csv>...]
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homeView, hiddenReason } from '../src/lib/visibility.js';
import { SEO_INDEX_SQL } from '../src/lib/seo-index.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
export const DATA_DIR = join(HERE, 'seo-index-data');

// The 13 sites, in the order the home rule uses last (the order they joined the network).
export const NETWORK_ORDER = ['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw', 'tgw', 'agw', 'vgw', 'sgw', 'bgw', 'pgw', 'zgw'];
export const DEFAULT_BEFORE = '2026-11-15';
// Ids per SELECT of the "old" rows (id ranges, so each statement reads at most this many rows by the primary key).
export const PAGE_IDS = 25000;
// Ids per SELECT of the Search Console products (the statement stays far under the 8191 characters of a cmd line).
export const GSC_IDS_PER_SELECT = 400;
// Rows per INSERT of the fill file (a statement of ~25 KB, far under D1's 100 KB).
export const ROWS_PER_INSERT = 500;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function loadSite(code) {
  if (!NETWORK_ORDER.includes(code)) throw new Error(`unknown site ${code}`);
  return (await import(pathToFileURL(join(ROOT, 'sites', code, 'site.config.js')).href)).default;
}
export const isLegacy = site => Boolean(site && site.database && site.database.layout === 'legacy');

// --before "2026-11-15" or "2026-11-15,tgw:2026-10-24": the day for every site, and for some a day of its own.
export function beforeFor(spec, code) {
  let day = DEFAULT_BEFORE;
  for (const part of String(spec || '').split(',').map(s => s.trim()).filter(Boolean)) {
    const m = /^(?:([a-z]{3}):)?(\d{4}-\d{2}-\d{2})$/.exec(part);
    if (!m) throw new Error(`bad --before part: ${part}`);
    if (!m[1]) day = m[2];
  }
  for (const part of String(spec || '').split(',').map(s => s.trim()).filter(Boolean)) {
    const m = /^([a-z]{3}):(\d{4}-\d{2}-\d{2})$/.exec(part);
    if (m && m[1] === code) day = m[2];
  }
  return day;
}

// ---------- Search Console lists ----------
// A product id from a line's page: a plain number, or a product address https://<domain>/product/<slug>-<id>/.
export function productIdOf(page) {
  const t = String(page || '').trim();
  if (/^\d{1,12}$/.test(t)) return Number(t);
  const m = /\/product\/[a-z0-9-]*?-?(\d{1,12})\/?(?:[?#].*)?$/i.exec(t);
  return m ? Number(m[1]) : 0;
}
const hostOf = page => { try { return new URL(String(page).trim()).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };

// One CSV line (quotes, doubled quotes, commas or tabs inside quotes).
export function csvLine(line, sep = ',') {
  const out = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

// The rows of one Search Console list: our data files (product_id,impressions, lines with # are notes) or a Search Console
// export (Pages.csv: Top pages / Κορυφαίες σελίδες, Clicks, Impressions / Εμφανίσεις, CTR, Position). domains: domain -> code;
// a file's rows of another domain go to that site. Returns [{ site, id, impressions }]; fileSite: the site of a data file.
export function parseGscText(text, { domains = {}, fileSite = '' } = {}) {
  const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('#'));
  if (!lines.length) return [];
  const sep = lines[0].includes('\t') && !lines[0].includes(',') ? '\t' : ',';
  const head = csvLine(lines[0], sep).map(h => h.trim().toLowerCase());
  const hasHead = head.some(h => /[a-zα-ω]/i.test(h) && !/^https?:/.test(h));
  let pageCol = head.findIndex(h => /page|url|σελίδ|address|product_id/.test(h));
  let impCol = head.findIndex(h => /impression|εμφανίσ/.test(h));
  if (!hasHead) { pageCol = 0; impCol = 1; }
  if (pageCol < 0) pageCol = 0;
  if (impCol < 0) return [];
  const out = [];
  for (const line of hasHead ? lines.slice(1) : lines) {
    const cells = csvLine(line, sep);
    const page = String(cells[pageCol] || '').trim();
    const id = productIdOf(page);
    const impressions = Number(String(cells[impCol] || '').replace(/[^\d]/g, '')) || 0;
    if (!id || impressions < 1) continue;
    const site = /^https?:/i.test(page) ? domains[hostOf(page)] || '' : fileSite;
    if (!site) continue;
    out.push({ site, id, impressions });
  }
  return out;
}

// Every Search Console list: the data files of the repo (tools/seo-index-data/<site>.txt) and any extra files. The same
// product twice (two files, or a file given twice): its highest number, never the sum. Returns Map site -> Map id -> n.
export async function readGsc({ extra = [], dataDir = DATA_DIR } = {}) {
  const domains = {};
  for (const code of NETWORK_ORDER) domains[(await loadSite(code)).domain] = code;
  const all = new Map(NETWORK_ORDER.map(c => [c, new Map()]));
  const add = rows => { for (const r of rows) { const m = all.get(r.site); m.set(r.id, Math.max(m.get(r.id) || 0, r.impressions)); } };
  if (existsSync(dataDir)) {
    // <site>.txt (the repo keeps no .csv: .gitignore, feed data stays on the PC); a <site>.csv of a local copy is read too.
    for (const f of readdirSync(dataDir).filter(n => /^[a-z]{3}\.(txt|csv)$/.test(n)).sort()) {
      const code = f.slice(0, 3);
      if (!NETWORK_ORDER.includes(code)) continue;
      add(parseGscText(readFileSync(join(dataDir, f), 'utf8'), { domains, fileSite: code }));
    }
  }
  for (const f of extra) if (f && existsSync(f) && statSync(f).isFile()) add(parseGscText(readFileSync(f, 'utf8'), { domains }));
  return all;
}

// ---------- the SELECT statements (no < > & | ^ % or double quote: they go on a cmd line, tools/seo-index.ps1) ----------
export function cutoffFor(site, now) {
  const v = homeView(site, now);
  if (!v || !DAY_RE.test(String(v.cutoff || ''))) throw new Error('no cutoff day');
  return v.cutoff;
}
export function selectColumns(site) {
  return isLegacy(site)
    ? 'id, retailer, merchant_product_id AS mpid, awin_product_id AS apid, created_at AS first_seen, updated_at AS last_seen'
    : 'id, retailer, merchant_product_id AS mpid, awin_product_id AS apid, first_seen_at AS first_seen, last_seen_at AS last_seen';
}
// "Before the day" and "checked on or after the cutoff" with BETWEEN only: every date here starts with "2", "~" comes after
// every character of a date, so '0' .. '<day-1>~' is everything before the day and '<cutoff>' .. '9' the cutoff day and after.
const dayBefore = day => new Date(Date.parse(`${day}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
export function oldSelects(site, maxId, { before = DEFAULT_BEFORE, now = Date.now() } = {}) {
  if (!DAY_RE.test(before)) throw new Error('bad before day');
  const created = isLegacy(site) ? 'created_at' : 'first_seen_at';
  const seen = isLegacy(site) ? 'updated_at' : 'last_seen_at';
  const cutoff = cutoffFor(site, now);
  const out = [];
  for (let lo = 1; lo <= Math.max(0, Number(maxId) || 0); lo += PAGE_IDS) {
    const hi = lo + PAGE_IDS - 1;
    out.push(`SELECT ${selectColumns(site)}, 'old' AS q FROM products WHERE id BETWEEN ${lo} AND ${hi} AND is_active = 1 AND ${created} BETWEEN '0' AND '${dayBefore(before)}~' AND ${seen} BETWEEN '${cutoff}' AND '9' ORDER BY id`);
  }
  return out;
}
export function gscSelects(site, ids) {
  const list = [...new Set((ids || []).map(Number).filter(n => Number.isSafeInteger(n) && n > 0))].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < list.length; i += GSC_IDS_PER_SELECT) {
    out.push(`SELECT ${selectColumns(site)}, 'gsc' AS q FROM products WHERE id IN (${list.slice(i, i + GSC_IDS_PER_SELECT).join(', ')}) AND is_active = 1 ORDER BY id`);
  }
  return out;
}

// ---------- reading what wrangler printed ----------
// The rows of one saved `wrangler d1 execute --json` output (warnings before the JSON are skipped).
export function rowsOfOutput(text) {
  const t = String(text || '');
  const m = /^\s*\[/m.exec(t);
  const j = t.lastIndexOf(']');
  if (!m || j <= m.index) throw new Error('no JSON in the wrangler output');
  const parsed = JSON.parse(t.slice(m.index, j + 1));
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!first || first.success === false || !Array.isArray(first.results)) throw new Error('the wrangler output has no results');
  return first.results;
}

// ---------- the plan ----------
// A retailer's name for the key: the same shop comes under other names on other sites ("Joybuy UK" on TGW, "Joybuy" as
// MGW shows it; "X Affiliate Programme"), so the programme words and a last "UK"/"GB"/"Ltd" go, then all but letters and
// digits (any alphabet: the Greek Linkwise shops too).
export const retailerKey = s => String(s ?? '').normalize('NFKC').toLowerCase().trim()
  .replace(/\s+(affiliate\s+)?(programme|program)$/u, '').replace(/\s+(uk|gb|ltd|limited)$/u, '').replace(/[^\p{L}\p{N}]+/gu, '');
export function shownRetailer(site, name) {
  const map = (site && site.database && site.database.retailerNames) || {};
  return Object.prototype.hasOwnProperty.call(map, name) ? map[name] : name;
}
// The same product on several sites: the retailer (retailerKey of its shown name) and its own product id, else
// the Awin product id. '' when the row has neither.
export function productKey(site, row) {
  const r = retailerKey(shownRetailer(site, String(row.retailer ?? '')));
  const mp = String(row.mpid ?? '').trim();
  const ap = String(row.apid ?? '').trim();
  if (!r) return '';
  if (mp) return `${r}|m:${mp.toLowerCase()}`;
  if (ap) return `${r}|a:${ap.toLowerCase()}`;
  return '';
}
const stamp = d => String(d || '').replace('T', ' ').slice(0, 19);

// rowsBySite: Map code -> rows (the SELECT results, q = 'old' or 'gsc'); gsc: Map code -> Map id -> impressions;
// sites: code -> site config. Returns { sites: { code: { rows: [{id, reason}], stats } } } for every code of rowsBySite.
export function planAll(rowsBySite, gsc, sites, { now = Date.now() } = {}) {
  const cands = new Map();
  const stats = {};
  for (const [code, rows] of rowsBySite) {
    const site = sites[code];
    const view = homeView(site, now);
    const imp = (gsc && gsc.get(code)) || new Map();
    const st = { old: 0, gsc: 0, gscAsked: imp.size, gscMissing: 0, hidden: 0, notHome: 0, notHomeTo: {}, listed: 0 };
    const byId = new Map();
    for (const row of rows) {
      const id = Number(row.id);
      if (!Number.isSafeInteger(id) || id < 1) continue;
      const shown = { retailer: shownRetailer(site, String(row.retailer ?? '')), last_seen_at: stamp(row.last_seen) };
      const why = hiddenReason(view, shown);
      // "old" needs the UK view and the price check; "gsc" only the UK view (its page is noindex while it is stale).
      if (why && !(row.q === 'gsc' && why === 'stale')) { if (!byId.has(id)) st.hidden++; continue; }
      const c = byId.get(id) || { code, id, key: productKey(site, row), first: stamp(row.first_seen), old: false, impressions: 0, stale: false };
      // A stale gsc row stays on its own site's list, but it never takes the home from a site where the product is fresh:
      // its page is the noindex "check the price" page, so the product would be indexable nowhere (review of 11 Dec 2026).
      if (why === 'stale') c.stale = true;
      if (row.q === 'old') c.old = true;
      if (row.q === 'gsc') c.impressions = imp.get(id) || 0;
      byId.set(id, c);
    }
    for (const id of imp.keys()) if (!byId.has(id)) st.gscMissing++;
    cands.set(code, byId);
    stats[code] = st;
  }
  // The home of every key that more than one site lists.
  const byKey = new Map();
  for (const byId of cands.values()) for (const c of byId.values()) {
    if (!c.key) continue;
    if (!byKey.has(c.key)) byKey.set(c.key, []);
    byKey.get(c.key).push(c);
  }
  const home = new Map();
  for (const [key, list] of byKey) {
    const codes = new Set(list.map(c => c.code));
    if (codes.size < 2) continue;
    // A site's best row for the key: its impressions, its earliest first day.
    const per = [...codes].map(code => {
      const mine = list.filter(c => c.code === code);
      return { code, fresh: mine.some(c => !c.stale) ? 1 : 0, impressions: Math.max(...mine.map(c => c.impressions)), first: mine.map(c => c.first || '9').sort()[0] };
    });
    // Fresh before stale, then the impressions, the earliest first day, the network order.
    per.sort((a, b) => (b.fresh - a.fresh) || (b.impressions - a.impressions) || (a.first < b.first ? -1 : a.first > b.first ? 1 : 0) || (NETWORK_ORDER.indexOf(a.code) - NETWORK_ORDER.indexOf(b.code)));
    home.set(key, per[0].code);
  }
  const out = {};
  for (const [code, byId] of cands) {
    const st = stats[code];
    const rows = [];
    for (const c of [...byId.values()].sort((a, b) => a.id - b.id)) {
      const h = c.key ? home.get(c.key) : '';
      if (h && h !== code) { st.notHome++; st.notHomeTo[h] = (st.notHomeTo[h] || 0) + 1; continue; }
      const reason = [c.old ? 'old' : '', c.impressions ? `gsc:${c.impressions}` : ''].filter(Boolean).join(',') || 'gsc:0';
      if (c.old) st.old++;
      if (c.impressions) st.gsc++;
      rows.push({ id: c.id, reason });
    }
    st.listed = rows.length;
    out[code] = { rows, stats: st };
  }
  return { sites: out };
}

// ---------- the SQL files ----------
const NEXT_SQL = SEO_INDEX_SQL.replace('CREATE TABLE IF NOT EXISTS seo_index ', 'CREATE TABLE seo_index_next ');
export const SWAP_SQL = 'DROP TABLE IF EXISTS seo_index_prev;\nALTER TABLE seo_index RENAME TO seo_index_prev;\nALTER TABLE seo_index_next RENAME TO seo_index;\n';
export const SWAP_FIRST_SQL = 'ALTER TABLE seo_index_next RENAME TO seo_index;\n';
export const ROLLBACK_SQL = 'DROP TABLE IF EXISTS seo_index;\nALTER TABLE seo_index_prev RENAME TO seo_index;\n';
export const OFF_SQL = 'DELETE FROM seo_index;\n';
const q = s => `'${String(s).replace(/'/g, "''")}'`;
// A site with no product for the list gets one row, id 0 ("none"): no product has id 0, so the list is in force and no
// product page is indexed there (an EMPTY table would mean "as before": every product indexed).
export const NONE_ROW = { id: 0, reason: 'none' };
export const tableRows = rows => (rows.length ? rows : [NONE_ROW]);
export function fillSql(rows, addedAt) {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(addedAt)) throw new Error('bad added_at');
  const lines = ['DROP TABLE IF EXISTS seo_index_next;', NEXT_SQL];
  const all = tableRows(rows);
  for (let i = 0; i < all.length; i += ROWS_PER_INSERT) {
    const part = all.slice(i, i + ROWS_PER_INSERT).map(r => `(${Number(r.id)}, ${q(r.reason)}, ${q(addedAt)})`);
    lines.push(`INSERT INTO seo_index_next (product_id, reason, added_at) VALUES ${part.join(', ')};`);
  }
  return lines.join('\n') + '\n';
}

// ---------- command line ----------
function argsOf(argv) {
  const a = { _: [], extra: [] };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--extra') { a.extra.push(argv[++i]); continue; }
    if (k.startsWith('--')) { a[k.slice(2)] = argv[++i]; continue; }
    a._.push(k);
  }
  return a;
}
const nowOf = a => (a.now ? Date.parse(a.now) : Date.now());

async function main() {
  const a = argsOf(process.argv.slice(2));
  const cmd = a._[0];
  if (cmd === 'selects') {
    const code = String(a.site || '');
    const site = await loadSite(code);
    const gsc = await readGsc({ extra: a.extra });
    const lines = [...oldSelects(site, Number(a.max || 0), { before: beforeFor(a.before, code), now: nowOf(a) }), ...gscSelects(site, [...gsc.get(code).keys()])];
    process.stdout.write(lines.join('\n') + (lines.length ? '\n' : ''));
    return;
  }
  if (cmd === 'plan') {
    const dir = resolve(String(a.dir || '.'));
    const now = nowOf(a);
    const only = String(a.only || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    const sites = {};
    for (const code of NETWORK_ORDER) sites[code] = await loadSite(code);
    const rowsBySite = new Map();
    for (const code of NETWORK_ORDER) {
      const raw = join(dir, 'raw');
      const files = existsSync(raw) ? readdirSync(raw).filter(n => n.startsWith(`${code}-`) && n.endsWith('.txt')).sort() : [];
      const rows = [];
      for (const f of files) rows.push(...rowsOfOutput(readFileSync(join(raw, f), 'utf8')));
      rowsBySite.set(code, rows);
    }
    const gsc = await readGsc({ extra: a.extra });
    const plan = planAll(rowsBySite, gsc, sites, { now });
    const addedAt = new Date(now).toISOString().replace('T', ' ').slice(0, 19);
    const sql = join(dir, 'sql');
    mkdirSync(sql, { recursive: true });
    const summary = { addedAt, before: String(a.before || DEFAULT_BEFORE), sites: {} };
    for (const code of NETWORK_ORDER) {
      const p = plan.sites[code];
      const write = !only.length || only.includes(code);
      if (write) {
        writeFileSync(join(sql, `${code}-fill.sql`), fillSql(p.rows, addedAt));
        writeFileSync(join(sql, `${code}-swap.sql`), SWAP_SQL);
        writeFileSync(join(sql, `${code}-swap-first.sql`), SWAP_FIRST_SQL);
        writeFileSync(join(sql, `${code}-rollback.sql`), ROLLBACK_SQL);
        writeFileSync(join(sql, `${code}-off.sql`), OFF_SQL);
      }
      summary.sites[code] = { write, tableRows: tableRows(p.rows).length, ...p.stats, before: beforeFor(a.before, code), sample: p.rows.slice(0, 3).map(r => r.id) };
    }
    writeFileSync(join(dir, 'plan.json'), JSON.stringify(summary, null, 1));
    process.stdout.write(JSON.stringify(summary));
    return;
  }
  throw new Error('usage: seo-index.mjs selects|plan ...');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.error(e && e.message ? e.message : e); process.exit(1); });
