// Lessons L276: the read-only helper of tools/kelkoo.ps1. The Kelkoo token comes only from the environment
// (GW_KELKOO_KEY, set by the PowerShell tool for this one call) and never appears in an answer.
//   node tools/kelkoo-api.mjs test   one search in Greece and one in the UK (1 offer each) and the Greek and UK merchant
//                                    lists: does the token work, how many merchants, how many forbid our traffic type.
//   node tools/kelkoo-api.mjs report --days 7
//                                    the Reporting API (a second token, ReportingAPI only, 9 Dec 2026): clicks, leads,
//                                    sales and estimated earnings by site (publisherSubId gw-<site>) and by merchant, and
//                                    the merchants past ~500 clicks without a sale (the pause rule of L276).
// Never a click and never a Go URL opened.
import { pathToFileURL } from 'node:url';
import { KELKOO_API, KELKOO_MERCHANT_API, KELKOO_TRAFFIC_TYPE, kelkooBlocked } from '../src/lib/kelkoo.js';

export const TEST_WORDS = Object.freeze({ gr: 'laptop', uk: 'laptop' });

async function getJson(fetchFn, key, url) {
  try {
    const res = await fetchFn(url, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json', 'Accept-Encoding': 'gzip' } });
    let body = null;
    try { body = await res.json(); } catch { body = null; }
    return { ok: res.ok, status: res.status, body };
  } catch (err) {
    return { ok: false, status: 0, body: null, error: err && err.name };
  }
}

export async function testKey(fetchFn, key) {
  const lines = [];
  const countries = [];
  let ok = false;
  for (const [country, label] of [['gr', 'Ελλάδα'], ['uk', 'ΗΒ']]) {
    const s = new URL(KELKOO_API);
    s.searchParams.set('country', country);
    s.searchParams.set('query', TEST_WORDS[country]);
    s.searchParams.set('pageSize', '1');
    const r = await getJson(fetchFn, key, s.toString());
    const n = r.body && Array.isArray(r.body.offers) ? r.body.offers.length : 0;
    if (r.ok && r.body && Array.isArray(r.body.offers)) {
      countries.push(country);
      if (country === 'gr') ok = true;
      lines.push(`Αναζήτηση στο Kelkoo, ${label} (μία λέξη, 1 προϊόν, κανένα κλικ): 🟢 ΕΝΤΑΞΕΙ (${n ? 'ήρθε προϊόν' : 'καμία απάντηση για τη λέξη, αλλά η χώρα δουλεύει'})`);
    } else {
      const why = r.status === 401 ? 'το κλειδί δεν δουλεύει (401)' : r.status === 403 ? 'η χώρα δεν είναι ανοιχτή για τον λογαριασμό (403)' : `απάντηση ${r.status || 'καμία (δίκτυο)'}`;
      lines.push(`Αναζήτηση στο Kelkoo, ${label}: 🔴 ΠΡΟΒΛΗΜΑ: ${why}`);
    }
    const m = new URL(KELKOO_MERCHANT_API);
    m.searchParams.set('country', country);
    m.searchParams.set('format', 'json');
    const mr = await getJson(fetchFn, key, m.toString());
    const blocked = mr.ok ? kelkooBlocked(mr.body) : null;
    if (blocked) {
      const total = Array.isArray(mr.body) ? mr.body.length : 0;
      lines.push(`  Καταστήματα του Kelkoo, ${label}: ${total}, από αυτά ${blocked.size} δεν δέχονται κίνηση «${KELKOO_TRAFFIC_TYPE}» ή δεν είναι ορατά: δεν θα φαίνονται ποτέ.`);
    } else {
      if (country === 'gr') ok = false;
      lines.push(`  Λίστα καταστημάτων του Kelkoo, ${label}: 🔴 ΠΡΟΒΛΗΜΑ (απάντηση ${mr.status || 'καμία'}): χωρίς αυτήν το κουτί δεν δείχνει Kelkoo σε αυτή τη χώρα.`);
    }
  }
  return { ok, countries, lines };
}

// ---------------- the Reporting API (read-only) ----------------
export const KELKOO_REPORT_API = 'https://api.kelkoogroup.net/publisher/reports/v1/aggregated';
// L276: Kelkoo asks to pause a merchant after ~500 clicks without a sale.
export const PAUSE_CLICKS = 500;
const SITE_NAMES = Object.freeze({
  cgw: 'Construction', ggw: 'Garden', hgw: 'Home', kgw: "Kids'", mgw: "Men's", wgw: "Women's", agw: 'Car',
  bgw: 'Biker', tgw: 'Technology', vgw: 'Travel', sgw: 'Sporty', pgw: 'Gaming', zgw: 'Pets'
});
const DAY = 86400000;
const ymd = d => d.toISOString().slice(0, 10);
const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const money = n => (Math.round(n * 100) / 100).toFixed(2);

// The days of the report: up to yesterday (UTC), `days` days long (1-90, default 7).
export function reportDates(days, now = new Date()) {
  let d = parseInt(days, 10);
  if (!Number.isFinite(d) || d < 1) d = 7;
  if (d > 90) d = 90;
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - DAY);
  return { start: ymd(new Date(end.getTime() - (d - 1) * DAY)), end: ymd(end), days: d };
}

// The rows of an aggregated answer (a JSON list, or a list under a common key).
export function reportRows(body) {
  if (Array.isArray(body)) return body;
  for (const k of ['rows', 'data', 'results', 'items', 'lines', 'report']) if (body && Array.isArray(body[k])) return body[k];
  return null;
}

function why(status) {
  if (status === 401) return 'το token δεν δουλεύει (401): φτιάξε νέο token με ReportingAPI';
  if (status === 403) return 'το token δεν έχει δικαίωμα για αναφορές (403): φτιάξε token με ReportingAPI';
  if (status === 429) return 'όριο αιτημάτων του Kelkoo (429): ξαναδοκίμασε σε λίγο';
  if (status === 501) return 'τα στοιχεία δεν είναι ακόμα έτοιμα (501): ξαναδοκίμασε αργότερα';
  return `απάντηση ${status || 'καμία'}`;
}

export async function report(fetchFn, key, { days = 7, now = new Date() } = {}) {
  let { start, end, days: d } = reportDates(days, now);
  const ask = groupBy => {
    const u = new URL(KELKOO_REPORT_API);
    u.searchParams.set('start', start);
    u.searchParams.set('end', end);
    u.searchParams.set('groupBy', groupBy);
    return getJson(fetchFn, key, u.toString());
  };
  // One request at a time (the API allows 2 per token). Yesterday may not be ready yet (501): one day earlier, once.
  let r = await ask('publisherSubId');
  if (r.status === 501) {
    end = ymd(new Date(Date.parse(end) - DAY));
    if (start > end) start = end;
    r = await ask('publisherSubId');
  }
  if (!r.ok) return { ok: false, status: r.status, lines: [`Αναφορά Kelkoo: 🔴 ΠΡΟΒΛΗΜΑ: ${why(r.status)}`] };
  const rows = reportRows(r.body);
  if (!rows) return { ok: false, status: r.status, lines: ['Αναφορά Kelkoo: 🔴 ΠΡΟΒΛΗΜΑ: η απάντηση δεν είχε τη μορφή που περιμέναμε'] };
  const lines = [`Αναφορά Kelkoo ${start} – ${end} (${d} μέρες· μόνο ανάγνωση, κανένα κλικ):`];
  const sites = {};
  const total = { clicks: 0, leads: 0, sales: 0, gbp: 0, eur: 0 };
  for (const row of rows) {
    const sub = String(row.publisherSubId || '').toLowerCase();
    const code = /^gw-([a-z]{3})$/.test(sub) && SITE_NAMES[sub.slice(3)] ? sub.slice(3) : 'other';
    const s = sites[code] || (sites[code] = { clicks: 0, leads: 0, sales: 0, gbp: 0, eur: 0 });
    const add = { clicks: num(row.clickCount), leads: num(row.leadCount), sales: num(row.saleCount), gbp: num(row.leadEstimatedRevenueInGbp), eur: num(row.leadEstimatedRevenueInEur) };
    for (const k of Object.keys(add)) { s[k] += add[k]; total[k] += add[k]; }
  }
  const order = [...Object.keys(SITE_NAMES), 'other'].filter(c => sites[c]);
  if (!order.length) lines.push('  Κανένα κλικ αυτές τις μέρες.');
  for (const c of order) {
    const s = sites[c];
    const label = c === 'other' ? 'Χωρίς site (άλλο publisherSubId)' : `${c.toUpperCase()} ${SITE_NAMES[c]}`;
    lines.push(`  ${label}: κλικ ${s.clicks}, leads ${s.leads}, πωλήσεις ${s.sales}, εκτίμηση εσόδων £${money(s.gbp)} / €${money(s.eur)}`);
  }
  lines.push(`  Σύνολο: κλικ ${total.clicks}, leads ${total.leads}, πωλήσεις ${total.sales}, εκτίμηση εσόδων £${money(total.gbp)} / €${money(total.eur)}`);
  const flagged = [];
  const m = await ask('merchantId');
  const mrows = m.ok ? reportRows(m.body) : null;
  if (!mrows) {
    lines.push(`Ανά κατάστημα: 🟡 δεν διαβάστηκε (${why(m.status)}). Οι αριθμοί ανά site πιο πάνω ισχύουν.`);
  } else {
    const merchants = mrows.map(x => ({
      name: String(x.merchantName || x.merchantLabel || '').trim() || `id ${x.merchantId}`,
      clicks: num(x.clickCount), sales: num(x.saleCount)
    })).sort((a, b) => b.clicks - a.clicks);
    lines.push(`Ανά κατάστημα (${merchants.length}), τα 10 με τα περισσότερα κλικ:`);
    for (const x of merchants.slice(0, 10)) lines.push(`  ${x.name}: κλικ ${x.clicks}, πωλήσεις ${x.sales}`);
    for (const x of merchants) if (x.clicks >= PAUSE_CLICKS && x.sales === 0) flagged.push(x.name);
    if (flagged.length) {
      lines.push(`🟡 ΠΡΟΣΟΧΗ: ${flagged.length} κατάστημα(τα) με ${PAUSE_CLICKS}+ κλικ χωρίς πώληση (κανόνας L276, για παύση): ${flagged.join(', ')}`);
      lines.push('  Παύση μόνο με το -Step pause και τη φράση ΕΓΚΡΙΝΩ KELKOO ΠΑΥΣΗ (το Claude γράφει την εντολή).');
    } else {
      lines.push(`🟢 Κανένα κατάστημα δεν έφτασε τα ${PAUSE_CLICKS} κλικ χωρίς πώληση (κανόνας L276).`);
    }
  }
  return { ok: true, start, end, days: d, sites, total, flagged, lines };
}

async function main(argv) {
  const key = String(process.env.GW_KELKOO_KEY || '').trim();
  const cmd = argv[0] || '';
  let out;
  if (!key) out = { ok: false, error: 'nokey', lines: ['Δεν βρέθηκε κλειδί (GW_KELKOO_KEY).'] };
  else if (cmd === 'test') out = await testKey(fetch, key);
  else if (cmd === 'report') {
    const i = argv.indexOf('--days');
    out = await report(fetch, key, { days: i >= 0 ? argv[i + 1] : 7 });
  } else out = { ok: false, error: 'usage', lines: ['Χρήση: test | report --days N'] };
  const text = JSON.stringify(out);
  process.stdout.write((key ? text.split(key).join('[κλειδί]') : text) + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv.slice(2));
