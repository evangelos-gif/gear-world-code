// Which feeds must be downloaded for a list of older-site pairs? READ-ONLY (lessons L353, 22 Dec 2026).
// The night of 21 Dec 2026 gave overnight-import.ps1 download lists typed by hand next to the pairs file: 48 of the 108
// Awin numbers and 7 of the 68 Daisycon numbers were wrong, so 84 shops kept feed files of 7 Dec and stayed out (L236).
// From now on the lists come from the rules of the pairs themselves: for each pair the rule's network and id, and the
// names of the files it reads in the archive (a rule that reads files no downloader of the night writes, such as a
// Google-style "<id>-retail-en_GB" file or a Daisycon file per country, is listed apart, with the reason).
import { existsSync, readFileSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { feedPaths, loadRules } from './legacy-import-plan.mjs';

const NETWORKS = ['awin', 'daisycon', 'cj', 'rakuten', 'adtraction', 'linkwise'];
const FILE_OF = { awin: /^AWIN_(\d+)_\d+\.csv(\.gz)?$/i, daisycon: /^DAISYCON_(\d+)\.csv(\.gz)?$/i, cj: /^CJ_(\d+)\.csv(\.gz)?$/i,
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
  const out = { awin: [], daisycon: [], cj: [], rakuten: [], adtraction: [], linkwise: [], other: [] };
  const add = (net, id) => { if (/^\d{2,10}$/.test(id) && !out[net].includes(id)) out[net].push(id); };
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
      for (const n of names) add(net, n.match(FILE_OF[net])[1]);
      continue;
    }
    // No file yet: the rule's own network and id (a rule with its own file names then shows in the dry run, L352).
    add(net, id);
  }
  for (const n of NETWORKS) out[n].sort((a, b) => Number(a) - Number(b));
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const val = n => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : ''; };
  const root = resolve(val('root') || process.cwd());
  let pairs;
  try { pairs = readPairs(val('pairs'), root); } catch (e) { console.error(e.message); process.exit(2); }
  if (!pairs.length) { console.error('Usage: --pairs <file:path | k:s,...> [--archive <dir>] [--root <repo>]'); process.exit(2); }
  const ids = await feedIdsForPairs(pairs, { archive: val('archive') });
  // ASCII only (\uXXXX for Greek): Windows PowerShell 5.1 reads a program's output in the console's code page.
  process.stdout.write(JSON.stringify({ pairs: pairs.length, ...ids }).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main().catch(e => { console.error(e && e.message ? e.message : e); process.exit(1); });
