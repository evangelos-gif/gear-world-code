// Why did an older-site pair stay out of a dry run? READ-ONLY (lessons L352, the weekly refresh of 21 Dec 2026).
// tools/legacy-import.ps1 sends the planner's own message to the console only ("the plan failed ... see the message
// above"), so a night run left 87 pairs out with "exit 10" and no reason in any report. For each pair this reads, without
// changing anything: the rule's feed files in the archive with their download time and size, which of them are older
// than -hours (L236: one old file keeps the whole shop out), and, when every file is fresh, the planner's own result
// (products for that site, the first reasons for leaving products out, or its error). Nothing is written to any database.
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { feedPaths, loadRules, planLegacyImport, staleFeedFiles } from './legacy-import-plan.mjs';

const SITES = new Set(['cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw']);

export function parsePairs(text) {
  const out = [];
  for (const raw of String(text || '').split(/[\s,]+/)) {
    const m = raw.trim().toLowerCase().match(/^([a-z0-9][a-z0-9-]{1,59}):([a-z]{3})$/);
    if (m && SITES.has(m[2]) && !out.includes(`${m[1]}:${m[2]}`)) out.push(`${m[1]}:${m[2]}`);
  }
  return out;
}

// The pairs an OVERNIGHT_IMPORT report left out ("  έξω: <key>:<site>: ...").
export function leftOutPairs(reportText) {
  const out = [];
  for (const line of String(reportText || '').split(/\r?\n/)) {
    const m = line.match(/^\s+έξω: ([a-z0-9][a-z0-9-]{1,59}):([a-z]{3}): /);
    if (m && SITES.has(m[2])) out.push(`${m[1]}:${m[2]}`);
  }
  return out;
}

const iso = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

export async function why(pair, { archive, hours = 30, now = new Date(), plan = planLegacyImport } = {}) {
  const [key, site] = pair.split(':');
  const L = [`== ${key} -> ${site.toUpperCase()} ==`];
  let rules;
  try { rules = await loadRules(key); } catch (e) { L.push(`   ΛΟΓΟΣ: δεν βρέθηκε ο κανόνας ${key} (${e.message}).`); return { pair, reason: 'no-rule', lines: L }; }
  const R = rules.RULES || {};
  L.push(`   κατάστημα: ${R.retailer || '-'} · ${R.network || 'awin'} ${R.advertiserId || '-'} · sites του κανόνα: ${(R.sites || []).join(', ') || '-'}`);
  if (R.sites && !R.sites.includes(site)) { L.push(`   ΛΟΓΟΣ: ο κανόνας δεν έχει το ${site.toUpperCase()}.`); return { pair, reason: 'site-not-in-rule', lines: L }; }
  const paths = feedPaths({ archive, rules });
  if (!paths.length) { L.push('   ΛΟΓΟΣ: κανένα αρχείο feed στο αρχείο (η λήψη δεν το έφερε: το πρόγραμμα έκλεισε, δεν είμαστε πια μέλη ή το feed αφαιρέθηκε).'); return { pair, reason: 'no-file', lines: L }; }
  for (const f of paths) {
    let s = null; try { s = statSync(f); } catch { s = null; }
    const age = s ? (now.getTime() - s.mtimeMs) / 3600e3 : NaN;
    L.push(`   αρχείο ${basename(f)}: ${s ? iso(s.mtimeMs) : '?'}, ${s ? (s.size / 1048576).toFixed(1) : '?'} MB${Number.isFinite(age) && age > hours ? `, ΠΑΛΙΟ (${Math.round(age)} ώρες)` : ''}`);
  }
  const stale = staleFeedFiles(paths, hours, now);
  if (stale.length) {
    L.push(`   ΛΟΓΟΣ: ${stale.length} από ${paths.length} αρχεία είναι πάνω από ${hours} ώρες (L236), άρα όλο το κατάστημα έμεινε έξω.`);
    return { pair, reason: stale.length === paths.length ? 'all-old' : 'some-old', lines: L, stale: stale.map(o => o.file) };
  }
  const dir = mkdtempSync(join(tmpdir(), 'gw-why-'));
  try {
    const r = await plan({ archive, retailer: key, outDir: dir, now });
    const summary = existsSync(join(dir, 'plan.json')) ? JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8')) : { sites: {} };
    const n = summary.sites && summary.sites[site] ? Number(summary.sites[site].products || 0) : 0;
    L.push(`   σχέδιο: ${r.rows} γραμμές feed -> ${r.products} προϊόντα, για το ${site.toUpperCase()}: ${n}`);
    const left = Object.entries(r.rejected || {}).sort((a, b) => b[1].length - a[1].length).slice(0, 4);
    for (const [w, l] of left) L.push(`   έξω ${l.length}: ${w}`);
    if (n < 1) { L.push(`   ΛΟΓΟΣ: το σχέδιο δεν έχει κανένα προϊόν για το ${site.toUpperCase()} (δες τους λόγους πιο πάνω).`); return { pair, reason: 'no-products', lines: L }; }
    L.push('   ΛΟΓΟΣ: σήμερα το σχέδιο περνά (ήταν πρόσκαιρο: π.χ. το feed κατέβηκε μετά τη δοκιμή).');
    return { pair, reason: 'ok-now', lines: L };
  } catch (e) {
    L.push(`   ΛΟΓΟΣ: το σχέδιο σταμάτησε: ${String(e && e.message ? e.message : e).split('\n')[0].slice(0, 300)}`);
    return { pair, reason: 'plan-error', lines: L };
  } finally { try { rmSync(dir, { recursive: true, force: true }); } catch { /* read-only temp folder */ } }
}

export function summaryLines(results) {
  const by = {};
  for (const r of results) (by[r.reason] ||= []).push(r.pair);
  const label = { 'no-file': 'κανένα αρχείο feed', 'all-old': 'όλα τα αρχεία παλιά', 'some-old': 'κάποιο αρχείο παλιό', 'no-products': '0 προϊόντα για το site',
    'plan-error': 'λάθος στο σχέδιο', 'ok-now': 'περνά σήμερα', 'no-rule': 'χωρίς κανόνα', 'site-not-in-rule': 'site εκτός κανόνα' };
  const L = ['ΣΥΝΟΨΗ ανά λόγο:'];
  for (const [k, list] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) L.push(`  ${label[k] || k}: ${list.length} (${list.join(', ')})`);
  return L;
}

async function main() {
  const args = process.argv.slice(2);
  const val = n => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : ''; };
  const archive = resolve(val('archive') || '');
  const hours = Number(val('hours') || 30);
  const out = val('out');
  let pairs = parsePairs(val('pairs'));
  const fromReport = val('report');
  if (!pairs.length && fromReport && existsSync(fromReport)) pairs = leftOutPairs(readFileSync(fromReport, 'utf8'));
  if (!existsSync(archive) || !pairs.length || !out) { console.error('Usage: --archive <dir> (--pairs k:s,... | --report OVERNIGHT_IMPORT.txt) --out <file> [--hours 30]'); process.exit(2); }
  const results = [];
  for (const p of pairs) { process.stdout.write(`${p} ... `); const r = await why(p, { archive, hours }); results.push(r); console.log(r.reason); }
  const text = [`ΓΙΑΤΙ ΕΜΕΙΝΑΝ ΕΞΩ (μόνο ανάγνωση, τίποτα δεν άλλαξε) - ${pairs.length} ζεύγη - feeds: ${archive} - όριο ${hours} ώρες`, '',
    ...summaryLines(results), '', ...results.flatMap(r => [...r.lines, ''])].join('\r\n');
  writeFileSync(out, text, 'utf8');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.error(e && e.message ? e.message : e); process.exit(1); });
