// Adtraction sales (lessons L197, L270), read-only. From Adtraction's own API documentation (https://api.adtraction.com/,
// which opens apidocs.adtraction.net/nextgen, read 3 Dec 2026): host https://api.adtraction.net, the partner token in the
// X-Token header (Account > Settings -> API token, kept on the PC in gear-world-secrets\adtraction-token.dat), and the
// partner transactions are v2 only: POST /v2/partner/transactions/ with fromDate and toDate (ISO 8601, e.g.
// 2019-07-16T14:45:15+0200) and transactionStatus (0 = all, 1 = approved, 2 = pending, 3 = approved + pending,
// 4 = open claims, 5 = rejected). The v3 partner calls are only commission types, product feeds and programs: the probe
// of 3 Dec 2026 got 404 Not Found on /v3/partner/channels/ and /v3/partner/transactions/.
// A Transaction has uniqueId, transactionDate, lastUpdated, autoApprovalDate, transactionStatus, paymentStatus,
// orderValue, commission, currency and a "click" with programId, programName, channelId and epi (our sub id,
// src/lib/network-subids.js, gives the site). Nothing of the order or the customer is kept (makeRow).
import { makeRow, readJson, windows } from './common.js';

export const AT_API = 'https://api.adtraction.net';
export const AT_TRANSACTIONS = '/v2/partner/transactions/';
export const AT_CHANNELS = '/v2/partner/channels/';
export const FIELD = {
  id: ['uniqueId'],
  subId: ['epi'], // in click
  advertiserId: ['programId'], // in click
  advertiserName: ['programName'], // in click
  saleDate: ['transactionDate', 'lastUpdated'],
  lockingDate: ['autoApprovalDate'],
  status: ['transactionStatus'],
  sale: ['orderValue'],
  commission: ['commission'],
  currency: ['currency']
};
const pick = (r, names) => { for (const n of names) if (r && r[n] !== undefined && r[n] !== null && r[n] !== '') return r[n]; return null; };

// The date form of Adtraction's documentation: seconds and an offset, no milliseconds (UTC here).
export function atDate(d) { return d.toISOString().slice(0, 19) + '+0000'; }

// transactionStatus 1 = approved, 5 = rejected; 2 (pending) and 4 (open claim) wait. paymentStatus 4 = paid to us.
export function adtractionStatus(s, paymentStatus) {
  const v = String(s ?? '').trim().toLowerCase();
  if (v === '5' || /reject|declin|cancel/.test(v)) return 'declined';
  if (v === '1' || /approved|paid|invoiced/.test(v) || String(paymentStatus ?? '') === '4') return 'approved';
  return 'pending';
}

export function adtractionRow(r, nowIso) {
  if (!r || typeof r !== 'object') return null;
  const click = r.click && typeof r.click === 'object' ? r.click : {};
  let id = pick(r, FIELD.id);
  // Without a uniqueId: the same transaction gives the same id every time (program, date, value, commission).
  if (id === null) {
    const parts = [pick(click, FIELD.advertiserId), pick(r, ['transactionDate']), pick(r, FIELD.sale), pick(r, FIELD.commission)];
    if (parts.every(p => p === null)) return null;
    id = parts.map(p => (p === null ? '' : String(p))).join('-');
  }
  const status = pick(r, FIELD.status);
  return makeRow('adtraction', {
    id, subId: pick(click, FIELD.subId), advertiserId: pick(click, FIELD.advertiserId), advertiserName: pick(click, FIELD.advertiserName),
    saleDate: pick(r, FIELD.saleDate), lockingDate: pick(r, FIELD.lockingDate), status: adtractionStatus(status, r.paymentStatus), rawStatus: status,
    sale: pick(r, FIELD.sale), commission: pick(r, FIELD.commission), currency: pick(r, FIELD.currency)
  }, nowIso);
}

// Adtraction's answer for a window without sales: an object with only a "no transactions" message (and its status).
export function isNoTransactions(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return false;
  const keys = Object.keys(json).filter(k => k !== 'status');
  return keys.length === 1 && keys[0] === 'message' && /^no transactions found\.?$/i.test(String(json.message).trim());
}

export const adtraction = {
  id: 'adtraction',
  label: 'Adtraction',
  hosts: ['api.adtraction.net'],
  secrets: ['ADTRACTION_TOKEN'],
  optionalSecrets: [],
  vars: [],
  async run(ctx) {
    const rows = [];
    for (const w of windows(ctx.from, ctx.now, 31)) {
      if (ctx.callsLeft() < 1) break;
      const res = await ctx.call(`${AT_API}${AT_TRANSACTIONS}`, {
        method: 'POST',
        headers: { 'X-Token': ctx.secret('ADTRACTION_TOKEN'), 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ fromDate: atDate(w.start), toDate: atDate(w.end), transactionStatus: 0 })
      });
      const { json, text } = await readJson(res);
      // A window without sales (3 Dec 2026): 200 with {"message":"No transactions found.","status":200} instead of [].
      if (res.status === 200 && isNoTransactions(json)) continue;
      // Strict (L197): an answer that is not a list of transactions stops this network; never rows from a guess.
      if (res.status !== 200 || !Array.isArray(json)) throw new Error(`Adtraction answered ${res.status} without a list of transactions: ${String(text).slice(0, 100)}`);
      for (const r of json) { const row = adtractionRow(r, ctx.nowIso); if (row) rows.push(row); }
    }
    return rows;
  }
};
