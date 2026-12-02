// Admitad sales (lessons L197, chat 1 block 28/11 ~22:30), read-only.
// Official publisher API (developers.admitad.com, "Publisher reports", read 2 Dec 2026):
//   - token: POST https://api.admitad.com/token/ (application/x-www-form-urlencoded), HTTP Basic with
//     base64(client_id:client_secret), grant_type=client_credentials, client_id, scope (here only "statistics");
//     the client id and secret are in the publisher account: Settings -> API and apps ("Show credentials").
//   - reports by actions: GET https://api.admitad.com/statistics/actions/ with a Bearer token; date_start / date_end as
//     %d.%m.%Y, offset / limit; each item of results[]: action_id, advcampaign_id, advcampaign_name, status (pending,
//     approved, declined, approved_but_stalled), action_date, closing_date, status_updated, payment (our earnings),
//     cart (order amount), currency, subid, subid1..4, positions[]. _meta: count, limit, offset.
// Not kept: order_id, click_user_referer, click_country_code, keyword, promocode, positions (product names), comment.
// Admitad links are made by its own tool with subid=<site>-<id> (block 30/11 ~01:00), so subid gives the site.
import { makeRow, readJson, windows } from './common.js';

export const AD_API = 'https://api.admitad.com';
export const AD_LIMIT = 500;
const dmy = d => `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`;

export function admitadStatus(s) {
  const v = String(s || '').toLowerCase();
  if (v === 'approved' || v === 'approved_but_stalled') return 'approved';
  if (v === 'declined') return 'declined';
  return 'pending';
}

export function admitadRow(r, nowIso) {
  if (!r || r.action_id === undefined || r.action_id === null || r.action_id === '') return null;
  return makeRow('admitad', {
    id: r.action_id,
    subId: r.subid || r.subid1 || null,
    advertiserId: r.advcampaign_id,
    advertiserName: r.advcampaign_name,
    saleDate: r.action_date,
    lockingDate: r.closing_date,
    status: admitadStatus(r.status),
    rawStatus: r.status,
    sale: r.cart,
    commission: r.payment,
    currency: r.currency
  }, nowIso);
}

export async function admitadToken(ctx) {
  const id = ctx.secret('ADMITAD_CLIENT_ID');
  const basic = btoa(`${id}:${ctx.secret('ADMITAD_CLIENT_SECRET')}`);
  ctx.addSecret(basic);
  const body = new URLSearchParams({ grant_type: 'client_credentials', client_id: id, scope: 'statistics' }).toString();
  const res = await ctx.call(`${AD_API}/token/`, { method: 'POST', headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body });
  const { json, text } = await readJson(res);
  if (json && json.access_token) ctx.addSecret(json.access_token);
  if (json && json.refresh_token) ctx.addSecret(json.refresh_token);
  if (res.status === 400 || res.status === 401 || res.status === 403) throw new Error(`Admitad refused the client id/secret (${res.status} ${String((json && (json.error_description || json.error)) || text).slice(0, 80)})`);
  if (res.status !== 200 || !json || !json.access_token) throw new Error(`Admitad gave no token (${res.status})`);
  return String(json.access_token);
}

export const admitad = {
  id: 'admitad',
  label: 'Admitad',
  hosts: ['api.admitad.com'],
  secrets: ['ADMITAD_CLIENT_ID', 'ADMITAD_CLIENT_SECRET'],
  optionalSecrets: [],
  vars: [],
  async run(ctx) {
    const token = await admitadToken(ctx);
    const rows = [];
    for (const w of windows(ctx.from, ctx.now, 31)) {
      for (let offset = 0; ; offset += AD_LIMIT) {
        if (ctx.callsLeft() < 1) { ctx.notes.push('Admitad: call budget used, the rest next run'); return rows; }
        const q = new URLSearchParams({ date_start: dmy(w.start), date_end: dmy(w.end), limit: String(AD_LIMIT), offset: String(offset) });
        const res = await ctx.call(`${AD_API}/statistics/actions/?${q}`, { method: 'GET', headers: { authorization: `Bearer ${token}`, accept: 'application/json' } });
        const { json, text } = await readJson(res);
        if (res.status === 401 || res.status === 403) throw new Error(`Admitad refused the report (${res.status}): does the app have the "statistics" right?`);
        if (res.status !== 200 || !json || !Array.isArray(json.results)) throw new Error(`Admitad answered ${res.status} without results[]: ${String(text).slice(0, 100)}`);
        for (const r of json.results) { const row = admitadRow(r, ctx.nowIso); if (row) rows.push(row); }
        const count = Number(json._meta && json._meta.count);
        if (json.results.length < AD_LIMIT || (Number.isFinite(count) && offset + AD_LIMIT >= count)) break;
      }
    }
    return rows;
  }
};
