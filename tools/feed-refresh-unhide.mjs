#!/usr/bin/env node
// The way back for the hides of the nightly refresh «Γ» (lessons L283): the SQL of tools/feed-refresh-setup.ps1
// -Step unhide, which runs it through wrangler. This file only READS text files (wrangler's --json answers) and WRITES
// SQL files; it never connects to Cloudflare or to a database.
//
// A row is shown again ONLY when it is in feed_refresh_hidden (gear-world-awin, not shown again yet) AND, on its site,
// it is still hidden (is_active = 0), still has the shop name the Worker recorded, and its "price checked" date
// (updated_at / last_seen_at) is still the one the Worker wrote when it hid it (hidden_at). A row hidden again, changed
// or shown by anyone else since is left alone; every UPDATE says the same in its WHERE, so even a row that changes
// between the plan and the write is left alone. The row gets back the date it had before (old_date).
//
//   --mode records-sql --cycle <cycle_at> [--sites cgw,agw]
//        the SELECT (one line) of the recorded rows of that cycle not shown again yet (gear-world-awin)
//   --mode select-sql --site <code> --records <wrangler answer file>
//        one SELECT per line (READ_IDS ids each) of those rows on the site: id, retailer, is_active, the date as d
//   --mode plan --site <code> --cycle <cycle_at> --at <time> --records <file> --rows <file>[,<file>...] --out-dir <dir>
//        JSON: what would be shown again and why the others are left alone; writes, per part of at most
//        STATEMENTS_PER_FILE statements of at most IDS_PER_STATEMENT ids: <site>-unhide-NN.sql (the site),
//        <site>-shown-NN.sql (gear-world-awin: shown_at), and their undo, <site>-undo-NN.sql and <site>-undo-shown-NN.sql
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { FEED_SITES, WRITE_LAYOUTS } from '../src/feed-refresh.js';

export const IDS_PER_STATEMENT = 90;
export const STATEMENTS_PER_FILE = 50;
export const READ_IDS = 400;
const CYCLE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

const q = v => `'${String(v).replace(/'/g, "''")}'`;
const chunks = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
const ids = list => list.map(Number).filter(n => Number.isSafeInteger(n) && n > 0);

export function siteOf(code) {
  const s = FEED_SITES.find(x => x.code === code);
  if (!s) throw new Error('unknown site ' + code);
  return s;
}
export const dateColumn = layout => {
  const L = WRITE_LAYOUTS[layout];
  if (!L) throw new Error('unknown layout ' + layout);
  return L.date;
};

// The rows of a wrangler --json answer (warnings before the JSON are skipped): the results of its first statement.
export function resultsOf(text) {
  const s = String(text || '');
  const m = /^\s*\[/m.exec(s);
  const j = s.lastIndexOf(']');
  if (!m || j < m.index) throw new Error('no JSON in the wrangler answer');
  const parsed = JSON.parse(s.slice(m.index, j + 1));
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  return (first && Array.isArray(first.results)) ? first.results : [];
}

export function recordsSql(cycle, sites = []) {
  if (!CYCLE.test(String(cycle))) throw new Error('bad cycle');
  const codes = sites.filter(Boolean).map(c => siteOf(c).code);
  const only = codes.length ? ` AND site IN (${codes.map(q).join(', ')})` : '';
  return `SELECT site, product_id, retailer, hidden_at, old_date FROM feed_refresh_hidden WHERE cycle_at = ${q(cycle)} AND shown_at IS NULL${only} ORDER BY site, product_id`;
}

export function selectSql(layout, list) {
  const col = dateColumn(layout);
  return chunks(ids(list), READ_IDS).map(part => `SELECT id, retailer, is_active, ${col} AS d FROM products WHERE id IN (${part.join(', ')})`);
}

// Which recorded rows can be shown again, from the site's rows now (id, retailer, is_active, d = the date column).
export function planUnhide(records, rows) {
  const byId = new Map((rows || []).map(r => [Number(r.id), r]));
  const eligible = [];
  const left = { gone: 0, active: 0, retailer: 0, date: 0 };
  for (const rec of records || []) {
    const r = byId.get(Number(rec.product_id));
    if (!r) left.gone++;
    else if (Number(r.is_active) !== 0) left.active++;
    else if (String(r.retailer ?? '') !== String(rec.retailer ?? '')) left.retailer++;
    else if (!rec.hidden_at || String(r.d ?? '') !== String(rec.hidden_at)) left.date++;
    else eligible.push({ id: Number(rec.product_id), retailer: String(rec.retailer), hiddenAt: String(rec.hidden_at), oldDate: rec.old_date ?? null });
  }
  return { records: (records || []).length, eligible, left };
}

// The UPDATEs that show the rows again, grouped by shop name and hide time: each one only where the row is still hidden,
// with that name and that date, and each row gets its own old date back. A row without an old date: NULL on the older
// layout (updated_at may be empty there), the date unchanged on the new layout (last_seen_at is never empty).
export function unhideStatements(layout, eligible) {
  const col = dateColumn(layout);
  const groups = new Map();
  for (const e of eligible) {
    const k = e.retailer + '\u0001' + e.hiddenAt;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  }
  const out = [];
  for (const list of groups.values()) {
    for (const part of chunks(list, IDS_PER_STATEMENT)) {
      const lit = e => (e.oldDate === null || e.oldDate === undefined || e.oldDate === '' ? (layout === 'legacy' ? 'NULL' : col) : q(e.oldDate));
      const cases = part.map(e => `WHEN ${e.id} THEN ${lit(e)}`).join(' ');
      const inIds = part.map(e => e.id).join(', ');
      out.push({
        ids: part.map(e => e.id),
        sql: `UPDATE products SET is_active = 1, ${col} = CASE id ${cases} ELSE ${col} END WHERE id IN (${inIds}) AND is_active = 0 AND retailer = ${q(part[0].retailer)} AND ${col} = ${q(part[0].hiddenAt)};`,
        undo: `UPDATE products SET is_active = 0, ${col} = ${q(part[0].hiddenAt)} WHERE id IN (${inIds}) AND is_active = 1 AND retailer = ${q(part[0].retailer)};`
      });
    }
  }
  return out;
}

export function shownSql(site, cycle, list, at) {
  return `UPDATE feed_refresh_hidden SET shown_at = ${q(at)} WHERE site = ${q(siteOf(site).code)} AND cycle_at = ${q(cycle)} AND shown_at IS NULL AND product_id IN (${ids(list).join(', ')});`;
}
export function unshownSql(site, cycle, list) {
  return `UPDATE feed_refresh_hidden SET shown_at = NULL WHERE site = ${q(siteOf(site).code)} AND cycle_at = ${q(cycle)} AND product_id IN (${ids(list).join(', ')});`;
}

// The files of one site: parts of at most STATEMENTS_PER_FILE statements; the shown/undo files hold the same rows.
export function planFiles({ site, cycle, at, records, rows }) {
  const s = siteOf(site);
  if (!CYCLE.test(String(cycle))) throw new Error('bad cycle');
  const mine = (records || []).filter(r => String(r.site) === s.code);
  const plan = planUnhide(mine, rows);
  const statements = unhideStatements(s.layout, plan.eligible);
  const files = chunks(statements, STATEMENTS_PER_FILE).map((part, i) => {
    const n = String(i + 1).padStart(2, '0');
    const list = part.flatMap(x => x.ids);
    return {
      n, rows: list.length,
      unhide: { name: `${s.code}-unhide-${n}.sql`, text: part.map(x => x.sql).join('\n') + '\n' },
      shown: { name: `${s.code}-shown-${n}.sql`, text: chunks(list, IDS_PER_STATEMENT).map(c => shownSql(s.code, cycle, c, at)).join('\n') + '\n' },
      undo: { name: `${s.code}-undo-${n}.sql`, text: part.map(x => x.undo).join('\n') + '\n' },
      undoShown: { name: `${s.code}-undo-shown-${n}.sql`, text: chunks(list, IDS_PER_STATEMENT).map(c => unshownSql(s.code, cycle, c)).join('\n') + '\n' }
    };
  });
  return { site: s.code, database: s.database, layout: s.layout, records: plan.records, eligible: plan.eligible.length, left: plan.left, files };
}

function args(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { a[argv[i].slice(2)] = argv[i + 1] ?? ''; i++; }
  return a;
}
async function main() {
  const a = args(process.argv.slice(2));
  if (a.mode === 'records-sql') { process.stdout.write(recordsSql(a.cycle, String(a.sites || '').split(',')) + '\n'); return; }
  if (a.mode === 'select-sql') {
    const s = siteOf(a.site);
    const list = resultsOf(readFileSync(a.records, 'utf8')).filter(r => String(r.site) === s.code).map(r => r.product_id);
    process.stdout.write(selectSql(s.layout, list).join('\n') + '\n');
    return;
  }
  if (a.mode === 'plan') {
    const records = resultsOf(readFileSync(a.records, 'utf8'));
    const rows = String(a.rows || '').split(',').filter(Boolean).flatMap(f => resultsOf(readFileSync(f, 'utf8')));
    const p = planFiles({ site: a.site, cycle: a.cycle, at: a.at, records, rows });
    mkdirSync(a['out-dir'], { recursive: true });
    for (const f of p.files) for (const k of ['unhide', 'shown', 'undo', 'undoShown']) writeFileSync(join(a['out-dir'], f[k].name), f[k].text, 'utf8');
    process.stdout.write(JSON.stringify({ site: p.site, database: p.database, layout: p.layout, records: p.records, eligible: p.eligible, left: p.left,
      files: p.files.map(f => ({ n: f.n, rows: f.rows, unhide: f.unhide.name, shown: f.shown.name, undo: f.undo.name, undoShown: f.undoShown.name })) }) + '\n');
    return;
  }
  throw new Error('unknown --mode');
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { process.stderr.write(`${e && e.message ? e.message : e}\n`); process.exit(2); });
