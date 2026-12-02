// Rakuten Advertising sales (lessons L197), read-only. BUILT BUT HELD (ready: false) until the probe confirms the answer.
// What is known (2 Dec 2026): API host https://api.linksynergy.com; OAuth: the "Token Key" of an application in the
// developer portal (https://developers.rakutenadvertising.com, Manage -> Applications) is exchanged for a short-lived
// Bearer token at POST /token (scope = our Site ID, SID); the Events API GET /events/1.0/transactions with
// process_date_start / process_date_end gives the transactions; u1 on our links (src/lib/network-subids.js) gives the
// site. The field names below are the ones expected; tools/network-sales-setup.ps1 -Step probe -Only rakuten reports
// the real ones (names only), then FIELD is fixed and ready becomes true, with that answer as a test fake.
import { makeRow, readJson, windows } from './common.js';

export const RK_API = 'https://api.linksynergy.com';
export const FIELD = {
  id: ['etransaction_id', 'transaction_id', 'id'],
  subId: ['u1', 'member_id'],
  advertiserId: ['advertiser_id', 'mid'],
  advertiserName: ['advertiser_name', 'merchant_name'],
  saleDate: ['transaction_date', 'process_date'],
  sale: ['sale_amount', 'sales'],
  commission: ['commissions', 'total_commission', 'commission'],
  currency: ['currency']
};
const pick = (r, names) => { for (const n of names) if (r && r[n] !== undefined && r[n] !== null && r[n] !== '') return r[n]; return null; };
const stamp = d => d.toISOString().slice(0, 19).replace('T', ' ');

export function rakutenRow(r, nowIso) {
  const id = pick(r, FIELD.id);
  if (id === null) return null;
  const commission = pick(r, FIELD.commission);
  return makeRow('rakuten', {
    id, subId: pick(r, FIELD.subId), advertiserId: pick(r, FIELD.advertiserId), advertiserName: pick(r, FIELD.advertiserName),
    saleDate: pick(r, FIELD.saleDate), lockingDate: null,
    // The Events API has no approval status: a sale is pending until Rakuten pays it; a return is a negative event.
    status: Number(commission) < 0 ? 'declined' : 'pending', rawStatus: 'event',
    sale: pick(r, FIELD.sale), commission, currency: pick(r, FIELD.currency), isCorrection: Number(commission) < 0
  }, nowIso);
}

export async function rakutenToken(ctx, call = ctx.call) {
  const tokenKey = ctx.secret('RAKUTEN_TOKEN_KEY');
  const res = await call(`${RK_API}/token`, { method: 'POST', headers: { authorization: `Bearer ${tokenKey}`, 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams({ scope: ctx.secret('RAKUTEN_SID') }).toString() });
  const { json, text } = await readJson(res);
  if (json && json.access_token) ctx.addSecret(json.access_token);
  if (json && json.refresh_token) ctx.addSecret(json.refresh_token);
  if (res.status !== 200 || !json || !json.access_token) throw new Error(`Rakuten gave no token (${res.status} ${String((json && (json.error_description || json.error)) || text).slice(0, 80)})`);
  return String(json.access_token);
}

export const rakuten = {
  id: 'rakuten',
  label: 'Rakuten',
  hosts: ['api.linksynergy.com'],
  secrets: ['RAKUTEN_TOKEN_KEY', 'RAKUTEN_SID'],
  optionalSecrets: [],
  vars: [],
  ready: false,
  waiting: 'waiting for the probe of the Events API (tools/network-sales-setup.ps1 -Step probe -Only rakuten, then send the report to Claude)',
  async run(ctx) {
    const token = await rakutenToken(ctx);
    const rows = [];
    for (const w of windows(ctx.from, ctx.now, 30)) {
      if (ctx.callsLeft() < 1) break;
      const q = new URLSearchParams({ process_date_start: stamp(w.start), process_date_end: stamp(w.end), limit: '1000', page: '1' });
      const res = await ctx.call(`${RK_API}/events/1.0/transactions?${q}`, { method: 'GET', headers: { authorization: `Bearer ${token}`, accept: 'application/json' } });
      const { json, text } = await readJson(res);
      if (res.status !== 200 || !Array.isArray(json)) throw new Error(`Rakuten answered ${res.status}: ${String(text).slice(0, 100)}`);
      for (const r of json) { const row = rakutenRow(r, ctx.nowIso); if (row) rows.push(row); }
    }
    return rows;
  }
};
