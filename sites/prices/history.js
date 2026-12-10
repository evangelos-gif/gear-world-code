// The price history of one product, for the product pages of the 13 sites (src/lib/price-history.js). The sites reach
// this Worker only through their service binding PRICES: it has no route, no workers.dev and no preview address
// (wrangler.jsonc.example), so nobody else can ask. GET /history?site=<code>&key=<product key>&end=<YYYY-MM-DD> answers
// with ONE indexed SELECT on its own database (historySql); it never writes and never reads a site database.
import { PRICE_SITES } from './sites.js';
import { bolPriceKey } from '../../src/lib/retailer-terms.js';
import { HISTORY_PATH, HISTORY_KEY_MAX, historyDays, historySql, splitRows, validDay } from '../../src/lib/price-history.js';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

// The answer to a request, or null when the request is not a history question (the Worker then answers 404 as before).
export async function historyAnswer(request, env) {
  let url;
  try { url = new URL(request.url); } catch { return null; }
  if (request.method !== 'GET' || url.pathname !== HISTORY_PATH) return null;
  const code = String(url.searchParams.get('site') || '');
  const key = String(url.searchParams.get('key') || '');
  const end = String(url.searchParams.get('end') || '');
  const site = PRICE_SITES.find(s => s.code === code);
  if (!site || !key || key.length > HISTORY_KEY_MAX || /[\u0000-\u001f]/.test(key) || !validDay(end)) return json({ ok: false, error: 'bad request' }, 400);
  // bol.com (lessons L204): never any price history, whatever the database holds.
  if (bolPriceKey(key, site.legacy)) return json({ v: 1, runs: [], log: [] });
  const prices = env && env.PRICES_DB;
  if (!prices || typeof prices.prepare !== 'function') return json({ ok: false, error: 'no database' }, 503);
  try {
    const days = historyDays(end);
    const r = await prices.prepare(historySql(days)).bind(site.code, key, days[0]).all();
    return json({ v: 1, ...splitRows((r && r.results) || []) });
  } catch (e) {
    console.log(JSON.stringify({ priceHistory: 'error', site: site.code, error: String((e && e.message) || e).slice(0, 200) }));
    return json({ ok: false, error: 'busy' }, 503);
  }
}
