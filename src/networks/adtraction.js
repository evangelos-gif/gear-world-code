// Adtraction sales (lessons L197), read-only. BUILT BUT HELD (ready: false) until the probe confirms the answer.
// Known (tools/adtraction-feed.mjs, live since 23 Nov 2026): API https://api.adtraction.net, the partner token in the
// X-Token header (Account > Settings -> API token, kept on the PC in gear-world-secrets\adtraction-token.dat), v3 calls
// are POST with a JSON body. Expected for sales: POST /v3/partner/transactions/ with fromDate / toDate; epi on our links
// (src/lib/network-subids.js) gives the site. tools/network-sales-setup.ps1 -Step probe -Only adtraction reports the
// real field names (names only); then FIELD is fixed and ready becomes true, with that answer as a test fake.
import { makeRow, readJson, windows } from './common.js';

export const AT_API = 'https://api.adtraction.net';
export const FIELD = {
  id: ['transactionId', 'uniqueId', 'id'],
  subId: ['epi', 'epi1', 'clickReference'],
  advertiserId: ['programId'],
  advertiserName: ['programName'],
  saleDate: ['transactionDate', 'clickDate', 'date'],
  lockingDate: ['statusDate', 'approvalDate'],
  status: ['transactionStatus', 'status'],
  sale: ['orderValue', 'value'],
  commission: ['commission'],
  currency: ['currency']
};
const pick = (r, names) => { for (const n of names) if (r && r[n] !== undefined && r[n] !== null && r[n] !== '') return r[n]; return null; };

export function adtractionStatus(s) {
  const v = String(s ?? '').toLowerCase();
  if (v === '1' || /approved|paid|invoiced/.test(v)) return 'approved';
  if (v === '2' || v === '3' || /reject|declin|cancel/.test(v)) return 'declined';
  return 'pending';
}

export function adtractionRow(r, nowIso) {
  const id = pick(r, FIELD.id);
  if (id === null) return null;
  const status = pick(r, FIELD.status);
  return makeRow('adtraction', {
    id, subId: pick(r, FIELD.subId), advertiserId: pick(r, FIELD.advertiserId), advertiserName: pick(r, FIELD.advertiserName),
    saleDate: pick(r, FIELD.saleDate), lockingDate: pick(r, FIELD.lockingDate), status: adtractionStatus(status), rawStatus: status,
    sale: pick(r, FIELD.sale), commission: pick(r, FIELD.commission), currency: pick(r, FIELD.currency)
  }, nowIso);
}

export const adtraction = {
  id: 'adtraction',
  label: 'Adtraction',
  hosts: ['api.adtraction.net'],
  secrets: ['ADTRACTION_TOKEN'],
  optionalSecrets: [],
  vars: [],
  ready: false,
  waiting: 'waiting for the probe of the transactions call (tools/network-sales-setup.ps1 -Step probe -Only adtraction, then send the report to Claude)',
  async run(ctx) {
    const rows = [];
    for (const w of windows(ctx.from, ctx.now, 31)) {
      if (ctx.callsLeft() < 1) break;
      const res = await ctx.call(`${AT_API}/v3/partner/transactions/`, { method: 'POST', headers: { 'X-Token': ctx.secret('ADTRACTION_TOKEN'), 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ fromDate: w.start.toISOString(), toDate: w.end.toISOString() }) });
      const { json, text } = await readJson(res);
      if (res.status !== 200 || !Array.isArray(json)) throw new Error(`Adtraction answered ${res.status}: ${String(text).slice(0, 100)}`);
      for (const r of json) { const row = adtractionRow(r, ctx.nowIso); if (row) rows.push(row); }
    }
    return rows;
  }
};
