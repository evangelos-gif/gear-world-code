// Which feeds must be downloaded for a list of older-site pairs? READ-ONLY (lessons L353, 22 Dec 2026).
// The night of 21 Dec 2026 gave overnight-import.ps1 download lists typed by hand next to the pairs file: 48 of the 108
// Awin numbers and 7 of the 68 Daisycon numbers were wrong, so 84 shops kept feed files of 7 Dec and stayed out (L236).
// From now on the lists come from the rules of the pairs themselves: for each pair the rule's network and id, and the
// names of the files it reads in the archive (a rule that reads files no downloader of the night writes, such as a
// Daisycon file per country, is listed apart, with the reason).
import { existsSync, readFileSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { feedPaths, loadRules } from './legacy-import-plan.mjs';

const NETWORKS = ['awin', 'daisycon', 'cj', 'rakuten', 'adtraction', 'linkwise'];
// Awin's Google format (L402): <advertiser>-retail-<language>_<country>.csv.gz, saved by the same downloader.
const FILE_OF = { awin: /^(?:AWIN_(?=\d+_\d+\.)|(?=\d+-retail-[a-z0-9_-]+\.))(\d+)[a-z0-9_-]*\.csv(\.gz)?$/i, daisycon: /^DAISYCON_(\d+)\.csv(\.gz)?$/i, cj: /^CJ_(\d+)\.csv(\.gz)?$/i,
  rakuten: /^RAKUTEN_(\d+)\.csv(\.gz)?$/i, adtraction: /^ADTRACTION_(\d+)\.csv(\.gz)?$/i, linkwise: /^LINKWISE_(\d+)\.csv(\.gz)?$/i };

// Pairs from 'file:<path>' (one per line or comma separated, '#' starts a comment; a relative path is inside root) or a list.
export function readPairs(spec, root = process.cwd()) {
  let text = String(spec || '').trim();
  const m = text.match(/^file:(.+)$/);
  if (m) {
    const p = isAbsolute(m[1].trim()) ? m[1].trim() : join(root, m[1].trim());
    if (!existsSync(p)) throw new Error(`no pairs file: ${p}`);
    text = readFileSync(p, 'utf8').split(/\r?\n/).map(l => l.split('#')[0]).join(',');
  }
  const out = [];
  for (const raw of text.split(/[\s,]+/)) {
    const x = raw.trim().toLowerCase();
    if (/^[a-z0-9][a-z0-9-]{1,59}:(cgw|mgw|wgw|kgw|hgw|ggw)$/.test(x) && !out.includes(x)) out.push(x);
  }
  return out;
}

export async function feedIdsForPairs(pairs, { archive = '' } = {}) {
  const out = { awin: [], daisycon: [], cj: [], rakuten: [], adtraction: [], linkwise: [], daisyconGroups: [], other: [] };
  // A Daisycon programme is asked in its rule's own currency (L401, 30 Dec 2026: 42 of the 46 programmes of that night sell
  // in euros, one in zloty; asked in pounds, one with feeds in several currencies gives the pounds one and stays out).
  // Pounds, or a rule without a currency, stay in the plain list.
  const add = (net, id, currency = '') => {
    if (!/^\d{2,10}$/.test(id)) return;
    const cur = net === 'daisycon' ? String(currency || 'GBP').toUpperCase() : 'GBP';
    if (cur === 'GBP' || !/^[A-Z]{3}$/.test(cur)) { if (!out[net].includes(id)) out[net].push(id); return; }
    let g = out.daisyconGroups.find(x => x.currency === cur);
    if (!g) out.daisyconGroups.push(g = { country: '', currency: cur, ids: [] });
    if (!g.ids.includes(id)) g.ids.push(id);
  };
  const seen = new Set();
  for (const pair of pairs) {
    const key = pair.split(':')[0];
    if (seen.has(key)) continue;
    seen.add(key);
    let rules;
    try { rules = await loadRules(key); } catch { out.other.push({ key, why: 'δεν υπάρχει κανόνας' }); continue; }
    const R = rules.RULES || {};
    const net = String(R.network || 'awin').toLowerCase();
    const id = String(R.advertiserId || '');
    if (!NETWORKS.includes(net)) { out.other.push({ key, why: `δίκτυο ${net}: δική του λήψη` }); continue; }
    let names = [];
    if (archive && existsSync(archive)) { try { names = feedPaths({ archive, rules }).map(f => basename(f)); } catch { names = []; } }
    if (names.length) {
      const own = names.filter(n => !FILE_OF[net].test(n));
      if (own.length) { out.other.push({ key, why: `διαβάζει αρχείο που δεν γράφει η λήψη ${net}: ${own[0]}` }); continue; }
      for (const n of names) add(net, n.match(FILE_OF[net])[1], R.currency);
      continue;
    }
    // No file yet: the rule's own network and id (a rule with its own file names then shows in the dry run, L352).
    add(net, id, R.currency);
  }
  for (const n of NETWORKS) out[n].sort((a, b) => Number(a) - Number(b));
  for (const g of out.daisyconGroups) g.ids.sort((a, b) => Number(a) - Number(b));
  return out;
}

// New-engine shops from 'file:<path>' or 'sgw:20372+86257,tgw:62773' -> ['sgw:20372', 'sgw:86257', 'tgw:62773'] (L369).
export function readSites(spec, root = process.cwd()) {
  let text = String(spec || '').trim();
  const m = text.match(/^file:(.+)$/);
  if (m) {
    const p = isAbsolute(m[1].trim()) ? m[1].trim() : join(root, m[1].trim());
    if (!existsSync(p)) throw new Error(`no sites file: ${p}`);
    text = readFileSync(p, 'utf8').split(/\r?\n/).map(l => l.split('#')[0]).join(',');
  }
  const out = [];
  for (const raw of text.split(/[\s,]+/)) {
    const x = raw.trim().toLowerCase();
    const e = x.match(/^(agw|pgw|sgw|vgw|bgw|zgw|tgw):([0-9]{2,10}(?:\+[0-9]{2,10})*)$/);
    if (!e) { if (x && x !== 'none') throw new Error(`wrong shop in the sites list: ${x}`); continue; }
    for (const id of e[2].split('+')) if (!out.includes(`${e[1]}:${id}`)) out.push(`${e[1]}:${id}`);
  }
  return out;
}

// The downloads of new-engine shops, from sites/<site>/sources.json (L369). Daisycon needs more than a number: a programme
// with feeds in several currencies gives the one asked for first, so each programme is asked in its shop's own currency,
// and a shop that reads DAISYCON_<id>_<country> is downloaded for that country (the name the downloader then writes).
export function feedIdsForSites(entries, { root = process.cwd() } = {}) {
  const out = { awin: [], cj: [], rakuten: [], adtraction: [], linkwise: [], daisyconGroups: [], other: [] };
  const cache = {};
  for (const e of entries) {
    const [site, id] = e.split(':');
    cache[site] ||= JSON.parse(readFileSync(join(root, 'sites', site, 'sources.json'), 'utf8').replace(/^\uFEFF/, '')).sources;
    const rows = cache[site].filter(s => String(s.advertiserId) === id);
    const open = rows.filter(s => s.approved !== false && !s.closed && !s.paused);
    if (!open.length) { out.other.push({ key: e, why: rows.length ? 'κλειστό ή χωρίς έγκριση στο sources.json' : 'δεν υπάρχει στο sources.json' }); continue; }
    for (const s of open) {
      const net = String(s.network || 'awin').toLowerCase();
      if (net !== 'daisycon') {
        if (!Array.isArray(out[net])) { if (!out.other.some(o => o.key === e)) out.other.push({ key: e, why: `δίκτυο ${net}: δική του λήψη` }); continue; }
        if (!out[net].includes(id)) out[net].push(id);
        continue;
      }
      const c = String(s.file || '').match(/^\^DAISYCON_\d+_([A-Z]{2})\\\./);
      const country = c ? c[1] : '';
      const currency = country ? '' : String(s.currency || 'GBP').toUpperCase();
      let g = out.daisyconGroups.find(x => x.country === country && x.currency === currency);
      if (!g) out.daisyconGroups.push(g = { country, currency, ids: [] });
      if (!g.ids.includes(id)) g.ids.push(id);
    }
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const val = n => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : ''; };
  const root = resolve(val('root') || process.cwd());
  let pairs, sites;
  try { pairs = val('pairs') === 'none' ? [] : readPairs(val('pairs'), root); sites = readSites(val('sites'), root); } catch (e) { console.error(e.message); process.exit(2); }
  if (!pairs.length && !sites.length) { console.error('Usage: --pairs <file:path | k:s,...> [--sites <file:path | sgw:1+2,...>] [--archive <dir>] [--root <repo>]'); process.exit(2); }
  const ids = await feedIdsForPairs(pairs, { archive: val('archive') });
  const bySite = feedIdsForSites(sites, { root });
  for (const n of ['awin', 'cj', 'rakuten', 'adtraction', 'linkwise']) for (const id of bySite[n]) if (!ids[n].includes(id)) ids[n].push(id);
  ids.other.push(...bySite.other);
  // The programmes of the pairs and of the sites together, each once per currency or country.
  for (const g of bySite.daisyconGroups) {
    let own = ids.daisyconGroups.find(x => x.country === g.country && x.currency === g.currency);
    if (!own) ids.daisyconGroups.push(own = { ...g, ids: [] });
    for (const id of g.ids) if (!own.ids.includes(id) && !(g.currency === 'GBP' && !g.country && ids.daisycon.includes(id))) own.ids.push(id);
  }
  ids.daisyconGroups = ids.daisyconGroups.filter(g => g.ids.length);
  ids.sites = sites;
  // ASCII only (\uXXXX for Greek): Windows PowerShell 5.1 reads a program's output in the console's code page.
  process.stdout.write(JSON.stringify({ pairs: pairs.length, ...ids }).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.error(e && e.message ? e.message : e); process.exit(1); });
