// Yadore earnings (lessons L197, L235), read-only. Yadore has no per-sale list for publishers: its Report API gives,
// per day, the clicks and the revenue of each market (GET https://api.yadore.com/v2/report/general?date=YYYY-MM-DD&
// format=json, header API-Key; body.market.<market>.total.{clicks,revenue}, euros, 100% of Yadore's revenue: our share
// is 70%, docs FAQ 7). The same call as tools/yadore-api.mjs (chat 4), whose live report runs since 2 Dec 2026.
// One row per market and day with revenue: id "<day>-<market>", commission = our 70% in EUR, no site (Yadore reports
// per market, not per sub id). Yadore changes a day up to 3 days later: a day is pending until it is 4 days old.
import { DAY, makeRow, readJson, ymd } from './common.js';

export const YD_API = 'https://api.yadore.com';
export const YADORE_FIRST_DAY = '2026-12-02';
export const YADORE_SHARE = 0.7;
// Later runs read the last days again (Yadore's own changes), not 90 days (one call per day).
export const YADORE_RECHECK_DAYS = 7;

// Any money in an answer, whatever its key (revenue, earnings, commission, amount), up to 4 levels down.
function hasMoney(v, depth = 0) {
  if (!v || typeof v !== 'object' || depth > 4) return false;
  for (const [k, x] of Object.entries(v)) {
    if (/revenue|earning|commission|amount/i.test(k) && Number(x) > 0) return true;
    if (x && typeof x === 'object' && hasMoney(x, depth + 1)) return true;
  }
  return false;
}
export const reportKeys = body => (body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body).slice(0, 12).join(', ') : typeof body);

export function yadoreRows(day, body, nowIso, now) {
  const markets = (body && body.market && typeof body.market === 'object') ? body.market : null;
  if (!markets) {
    // A day without clicks (3 Dec 2026: the report of 2/12 came without a "market" block): no rows. An answer that is
    // not an object, or that shows money without the market block, is a shape we do not know: the run stops (L197).
    if (body && typeof body === 'object' && !Array.isArray(body) && !hasMoney(body)) return [];
    return null;
  }
  const settled = Date.parse(`${day}T00:00:00Z`) + 4 * DAY <= now.getTime();
  const rows = [];
  for (const [m, v] of Object.entries(markets)) {
    const t = (v && v.total) || {};
    const revenue = Number(t.revenue);
    if (!Number.isFinite(revenue) || revenue === 0) continue;
    rows.push(makeRow('yadore', {
      id: `${day}-${m}`,
      subId: null,
      advertiserId: m,
      advertiserName: `Yadore ${String(m).toUpperCase()} (${Number(t.clicks) || 0} clicks)`,
      saleDate: day,
      lockingDate: null,
      status: settled ? 'approved' : 'pending',
      rawStatus: settled ? 'report' : 'report (may change)',
      sale: null,
      commission: Math.round(revenue * YADORE_SHARE * 10000) / 10000,
      currency: 'EUR'
    }, nowIso));
  }
  return rows;
}

export const yadore = {
  id: 'yadore',
  label: 'Yadore',
  hosts: ['api.yadore.com'],
  secrets: ['YADORE_API_KEY'],
  optionalSecrets: [],
  vars: [],
  async run(ctx) {
    const key = ctx.secret('YADORE_API_KEY');
    const first = Date.parse(`${YADORE_FIRST_DAY}T00:00:00Z`);
    const start = Math.max(first, ctx.firstRun ? ctx.from.getTime() : ctx.now.getTime() - YADORE_RECHECK_DAYS * DAY);
    const rows = [];
    for (let t = Date.parse(`${ymd(new Date(start))}T00:00:00Z`); t <= ctx.now.getTime(); t += DAY) {
      if (ctx.callsLeft() < 1) { ctx.notes.push('Yadore: call budget used, the rest next run'); break; }
      const day = ymd(new Date(t));
      const res = await ctx.call(`${YD_API}/v2/report/general?date=${day}&format=json`, { method: 'GET', headers: { 'API-Key': key, accept: 'application/json' } });
      const { json, text } = await readJson(res);
      if (res.status === 401 || res.status === 403) throw new Error(`Yadore refused the API key (${res.status})`);
      if (res.status !== 200 || json === null) throw new Error(`Yadore answered ${res.status} for ${day}: ${String(text).slice(0, 80)}`);
      const got = yadoreRows(day, json, ctx.nowIso, ctx.now);
      if (got === null) throw new Error(`Yadore's report for ${day} has no "market" block (keys: ${reportKeys(json)})`);
      rows.push(...got);
    }
    return rows;
  }
};
