#!/usr/bin/env node
// Gear World button check (lessons L358, owner and chat 1, 23 Dec 2026: "the buttons do not lead to the stores,
// everything goes nowhere or back to our website"). READ-ONLY. NEVER OPENS AN /out/ OR /go/ ADDRESS.
//
// For each site and each view (GB and GR by default), as the network's own check (GearWorldQA-bot, L158, with
// X-GW-QA-Country): reads the home page, then page 1 of a few categories, and takes from the page text the product
// ids of the "View at" buttons (/out/<id>) and the links of the box of offers from other stores (/out/y/<token>).
// Then it asks the site's /api/qa/buttons where those buttons lead: the same steps as the buttons themselves, run by the
// site without a click (nothing recorded, nobody sent to Awin, Yadore or Kelkoo, no address given back, only hosts).
//
// What it reports, per site and view:
//   products: every sampled product of a page should go to its retailer. One that goes to the product page or the home
//             page is a page showing a button that does not lead to the store: 🔴 ΠΡΟΒΛΗΜΑ.
//             A link straight to the retailer (no affiliate network): 🟡 ΠΡΟΣΟΧΗ.
//   box:      the box's links that go on to the store (Yadore or Kelkoo) and those that would get the "no longer
//             available" page, and why. Some going back (the day's clicks of a store used up): 🟡 ΠΡΟΣΟΧΗ; all of them
//             going back while the box shows: 🔴 ΠΡΟΒΛΗΜΑ.
//
// Usage: node tools/buttons-check.mjs [--sites tgw,cgw] [--views GB,GR] [--products 20] [--box 10] [--out report.txt]
//        [--base https://localhost:8787 (one site only, for a local test)]
// Exit: 0 all fine or only 🟡, 1 a 🔴, 2 the check could not run (no answer, /api/qa/buttons not there yet).
import { writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const QA_UA = 'GearWorldQA-bot/1.0 (+read-only button check, L358)';
export const SITE_CODES = ['cgw', 'ggw', 'hgw', 'kgw', 'agw', 'bgw', 'mgw', 'wgw', 'tgw', 'vgw', 'sgw', 'pgw', 'zgw'];
const TOKEN_BATCH = 4; // box links per question (a token is up to a few hundred letters: short addresses)

// The ids of the "View at" buttons and the box links in a page's text. Only read, never requested.
export function linksOf(html) {
  const text = String(html || '');
  const ids = [...new Set([...text.matchAll(/href="\/out\/(\d{1,10})(?:\?[^"]*)?"/g)].map(m => Number(m[1])))];
  const tokens = [...new Set([...text.matchAll(/href="\/out\/y\/([A-Za-z0-9_-]{40,3000})"/g)].map(m => m[1]))];
  const categories = [...new Set([...text.matchAll(/href="(\/category\/[a-z0-9-]{1,80}\/)"/g)].map(m => m[1]))];
  return { ids, tokens, categories };
}

// A small seeded shuffle: the same day, site and view pick the same products (a check can be repeated).
export function seeded(seedText) {
  let h = 2166136261;
  for (const c of String(seedText)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return () => {
    h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0;
    return h / 4294967296;
  };
}
export function sample(list, n, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

// The verdict of one site and view from the answers of /api/qa/buttons.
export function judge({ products = [], box = [], boxShown = 0, failedPages = [] }) {
  const out = { red: [], yellow: [], lines: [] };
  // A page a visitor of this view could not open (503 = the database was busy, L159).
  if (failedPages.length) out.yellow.push(`${failedPages.length} σελίδες δεν άνοιξαν σε αυτή την όψη: ${failedPages.join('; ')}`);
  const go = products.filter(p => p.goes === 'retailer');
  const notGo = products.filter(p => p.goes !== 'retailer');
  const nets = {};
  for (const p of go) nets[p.network] = (nets[p.network] || 0) + 1;
  const dest = {};
  for (const p of go) if (p.to) dest[p.to] = (dest[p.to] || 0) + 1;
  out.lines.push(`κουμπιά προϊόντων: ${go.length} από ${products.length} πάνε στο κατάστημα` +
    (go.length ? ` (${Object.entries(nets).map(([k, v]) => `${k} ${v}`).join(', ')}${Object.keys(dest).length ? `; π.χ. ${Object.entries(dest).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k).join(', ')}` : ''})` : ''));
  if (notGo.length) out.red.push(`${notGo.length} κουμπιά προϊόντων ΔΕΝ πάνε στο κατάστημα: ${notGo.slice(0, 6).map(p => `#${p.id} → ${p.goes} (${p.reason || ''})`).join('; ')}`);
  const direct = go.filter(p => p.network === 'direct');
  if (direct.length) out.yellow.push(`${direct.length} κουμπιά πάνε κατευθείαν στο κατάστημα χωρίς δίκτυο (δεν πληρώνεται): ${direct.slice(0, 4).map(p => `#${p.id} ${p.retailer}`).join('; ')}`);
  if (!boxShown) {
    out.lines.push('κουτί άλλων καταστημάτων: δεν εμφανίζεται στις σελίδες που διάβασα');
    return out;
  }
  const on = box.filter(b => b.goes === 'store');
  const back = box.filter(b => b.goes !== 'store');
  const byNet = {};
  for (const b of on) byNet[b.network] = (byNet[b.network] || 0) + 1;
  const why = {};
  for (const b of back) why[b.reason || '?'] = (why[b.reason || '?'] || 0) + 1;
  out.lines.push(`κουτί άλλων καταστημάτων: ${boxShown} links στις σελίδες, έλεγξα ${box.length}: ${on.length} πάνε στο κατάστημα` +
    (on.length ? ` (${Object.entries(byNet).map(([k, v]) => `${k} ${v}`).join(', ')})` : '') +
    (back.length ? `, ${back.length} δείχνουν «δεν είναι πια διαθέσιμο» (${Object.entries(why).map(([k, v]) => `${k} ${v}`).join(', ')})` : ''));
  if (box.length && !on.length) out.red.push(`όλα τα ${box.length} links του κουτιού που έλεγξα ΔΕΝ πάνε στο κατάστημα (${Object.keys(why).join(', ')})`);
  else if (back.length) out.yellow.push(`${back.length} από ${box.length} links του κουτιού δεν πάνε στο κατάστημα (${Object.entries(why).map(([k, v]) => `${k} ${v}`).join(', ')})`);
  return out;
}

async function fetchText(url, country, { timeoutMs = 25000, fetchFn = fetch } = {}) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetchFn(url, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': QA_UA, 'X-GW-QA-Country': country, Accept: 'text/html,application/json' } });
      return { status: res.status, text: await res.text() };
    } catch (err) {
      if (attempt === 2) return { status: 0, text: '', error: String(err && err.message || err) };
    }
  }
  return { status: 0, text: '' };
}

// The only addresses this check may request: never an /out/ or /go/ address of a site (a click on a store link).
export function guardUrl(u) {
  const p = new URL(u).pathname;
  if (/^\/(out|go)(\/|$)/i.test(p)) throw new Error(`refused to open ${p}`);
  return u;
}

// One site and view. base: https://<domain>. Never requests an /out/ or /go/ address (only pages and /api/qa/buttons).
export async function checkSite({ base, code, country, products = 20, boxLinks = 10, categories = 4, day, fetchFn = fetch }) {
  const rnd = seeded(`${day}|${code}|${country}`);
  const safe = guardUrl;
  const home = await fetchText(safe(`${base}/`), country, { fetchFn });
  if (home.status !== 200) return { code, country, error: `η αρχική απάντησε ${home.status || home.error}` };
  const cats = sample(linksOf(home.text).categories, categories, rnd);
  const ids = new Set();
  const tokens = new Set();
  const read = [];
  const failed = [];
  for (const c of cats) {
    const pg = await fetchText(safe(`${base}${c}`), country, { fetchFn });
    if (pg.status !== 200) { failed.push(`${c} ${pg.status || pg.error}`); continue; }
    read.push(c);
    const l = linksOf(pg.text);
    for (const id of l.ids) ids.add(id);
    for (const t of l.tokens) tokens.add(t);
  }
  if (cats.length && !read.length) return { code, country, error: `καμία από τις ${cats.length} σελίδες δεν άνοιξε (${failed.join('; ')})` };
  const pick = sample([...ids], products, rnd);
  const pickTok = sample([...tokens], boxLinks, rnd);
  const answers = { products: [], box: [] };
  if (pick.length) {
    const r = await fetchText(safe(`${base}/api/qa/buttons?ids=${pick.join(',')}`), country, { fetchFn });
    if (r.status === 404) return { code, country, error: 'η διεύθυνση ελέγχου /api/qa/buttons δεν υπάρχει ακόμα σε αυτή την έκδοση (πριν από το deploy)' };
    if (r.status !== 200) return { code, country, error: `ο έλεγχος απάντησε ${r.status || r.error}` };
    answers.products = JSON.parse(r.text).products || [];
  }
  for (let i = 0; i < pickTok.length; i += TOKEN_BATCH) {
    const q = pickTok.slice(i, i + TOKEN_BATCH).map(t => `y=${t}`).join('&');
    const r = await fetchText(safe(`${base}/api/qa/buttons?${q}`), country, { fetchFn });
    if (r.status !== 200) return { code, country, error: `ο έλεγχος του κουτιού απάντησε ${r.status || r.error}` };
    answers.box.push(...(JSON.parse(r.text).box || []));
  }
  return { code, country, pages: read, failedPages: failed, found: ids.size, ...answers, boxShown: tokens.size, verdict: judge({ ...answers, boxShown: tokens.size, failedPages: failed }) };
}

export function reportOf(results, { at = new Date().toISOString() } = {}) {
  const L = [];
  let red = 0;
  let yellow = 0;
  let broken = 0;
  L.push(`GEAR WORLD · ΕΛΕΓΧΟΣ ΚΟΥΜΠΙΩΝ (L358) · ${at.slice(0, 16).replace('T', ' ')} UTC`);
  L.push('Μόνο ανάγνωση: κανένα /out/ ή /go/ δεν ανοίχτηκε, κανένα κλικ δεν γράφτηκε, τίποτα δεν πήγε σε Awin, Yadore ή Kelkoo.');
  for (const r of results) {
    L.push('');
    if (r.error) { broken++; L.push(`${r.code.toUpperCase()} · όψη ${r.country}: ⚪ ΔΕΝ ΕΛΕΓΧΘΗΚΕ: ${r.error}`); continue; }
    const v = r.verdict;
    const mark = v.red.length ? '🔴 ΠΡΟΒΛΗΜΑ' : v.yellow.length ? '🟡 ΠΡΟΣΟΧΗ' : '🟢 ΕΝΤΑΞΕΙ';
    if (v.red.length) red++; else if (v.yellow.length) yellow++;
    L.push(`${r.code.toUpperCase()} · όψη ${r.country}: ${mark} (σελίδες: ${r.pages.join(' ')}; ${r.found} προϊόντα στις σελίδες)`);
    for (const x of v.lines) L.push(`  - ${x}`);
    for (const x of v.red) L.push(`  - 🔴 ΠΡΟΒΛΗΜΑ: ${x}`);
    for (const x of v.yellow) L.push(`  - 🟡 ΠΡΟΣΟΧΗ: ${x}`);
  }
  L.push('');
  L.push(`ΣΥΝΟΛΟ: ${results.length} έλεγχοι · 🔴 ΠΡΟΒΛΗΜΑ ${red} · 🟡 ΠΡΟΣΟΧΗ ${yellow} · ⚪ δεν ελέγχθηκαν ${broken}`);
  L.push('Δεν ελέγχεται εδώ: τι κάνει μετά το Awin, το Yadore ή το Kelkoo (θέλει κλικ), το όριο των 3 κλικ ανά επισκέπτη (δεν υπάρχει επισκέπτης), ο έλεγχος του Cloudflare στα /out/ από υπολογιστή.');
  return { text: L.join('\n'), code: broken ? 2 : red ? 1 : 0 };
}

async function main() {
  const args = process.argv.slice(2);
  const val = (name, d = '') => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
  const codes = val('sites', SITE_CODES.join(',')).split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const views = val('views', 'GB,GR').split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
  const base = val('base');
  if (base && codes.length !== 1) { console.error('--base needs one --sites code'); process.exit(2); }
  const day = new Date().toISOString().slice(0, 10);
  const results = [];
  for (const code of codes) {
    const file = resolve('sites', code, 'site.config.js');
    if (!SITE_CODES.includes(code) || !existsSync(file)) { results.push({ code, country: '-', error: 'άγνωστο site' }); continue; }
    const site = (await import(pathToFileURL(file).href)).default;
    for (const country of views) {
      results.push(await checkSite({ base: base || `https://${site.domain}`, code, country, products: Number(val('products', '20')), boxLinks: Number(val('box', '10')), day }));
    }
  }
  const rep = reportOf(results);
  console.log(rep.text);
  const out = val('out');
  if (out) writeFileSync(out, rep.text + '\n', 'utf8');
  process.exit(rep.code);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
