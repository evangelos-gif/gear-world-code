// Lessons L276: the read-only helper of tools/kelkoo.ps1. The Kelkoo token comes only from the environment
// (GW_KELKOO_KEY, set by the PowerShell tool for this one call) and never appears in an answer.
//   node tools/kelkoo-api.mjs test   one search in Greece and one in the UK (1 offer each) and the Greek and UK merchant
//                                    lists: does the token work, how many merchants, how many forbid our traffic type.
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

async function main(argv) {
  const key = String(process.env.GW_KELKOO_KEY || '').trim();
  const cmd = argv[0] || '';
  let out;
  if (!key) out = { ok: false, error: 'nokey', lines: ['Δεν βρέθηκε κλειδί (GW_KELKOO_KEY).'] };
  else if (cmd === 'test') out = await testKey(fetch, key);
  else out = { ok: false, error: 'usage', lines: ['Χρήση: test'] };
  const text = JSON.stringify(out);
  process.stdout.write((key ? text.split(key).join('[κλειδί]') : text) + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv.slice(2));
