#!/usr/bin/env node
// Helper of tools/network-sales-setup.ps1 (lessons L197): READ-ONLY checks with a key typed at the prompt. The key
// reaches this process ONLY through its environment (set for this one process by the PowerShell tool) and is never
// printed: the one JSON line on stdout goes through mask().
//   node tools/network-sales.mjs --mode cj-test --cid 8114224,7806395     (GW_NS_CJ_TOKEN)
//     One Commission Detail question per CID for the last 30 days (src/networks/cj.js): is the key accepted, and how
//     many commissions each CID has. Docs: https://developers.cj.com/graphql/reference/Commission%20Detail
//   node tools/network-sales.mjs --mode bol-test                           (GW_NS_BOL_ID, GW_NS_BOL_SECRET)
//     One token and one Orders report of bol.com's Affiliate Reporting API for yesterday and today (src/networks/bol.js):
//     is the credential accepted (401 = refused), and does it have access to the Reporting API (403 = no access, e.g.
//     the catalog credential). Docs: https://api.bol.com/marketing/docs/affiliate-reports-api/index.html
//   node tools/network-sales.mjs --mode linkwise-probe                     (GW_NS_LW_USER, GW_NS_LW_PASS)
//     reports_transaction.json and programs.json of the Linkwise API (https://affiliate.linkwi.se/api/1.1/), once each,
//     with no parameters: only the parameter names, field names and messages are reported, never the values of a
//     transaction or a programme (TODO(linkwise) in src/networks/linkwise.js).
//   node tools/network-sales.mjs --mode admitad-test                      (GW_NS_AD_ID, GW_NS_AD_SECRET)
//     One token (scope statistics) and one actions report of the last 30 days (limit 1): accepted, and how many actions.
//   node tools/network-sales.mjs --mode yadore-test                       (GW_NS_YD_KEY)
//     GET /v2/markets of the Yadore API: accepted, and which markets are open.
//   node tools/network-sales.mjs --mode rakuten-probe                     (GW_NS_RK_KEY, GW_NS_RK_SID)
//   node tools/network-sales.mjs --mode adtraction-probe                  (GW_NS_AT_TOKEN)
//     One token / channel call and one transactions call of the last 30 days: only the field names, messages and the
//     number of items are reported, never a value (src/networks/rakuten.js is held until then; adtraction.js follows Adtraction's own documentation, L270).
// Nothing here writes to stderr: in Windows PowerShell 5.1 with ErrorActionPreference Stop, a stderr line stops the tool.
import { pathToFileURL } from 'node:url';
import { CJ_COMMISSIONS_API, commissionsQuery } from '../src/networks/cj.js';
import { LW_API, basicAuth } from '../src/networks/linkwise.js';
import { BOL_LOGIN, BOL_REPORTS } from '../src/networks/bol.js';
import { iso, makeMask } from '../src/networks/common.js';
import { AD_API } from '../src/networks/admitad.js';
import { YD_API } from '../src/networks/yadore.js';
import { RK_API } from '../src/networks/rakuten.js';
import { AT_API, AT_TRANSACTIONS, AT_CHANNELS, atDate } from '../src/networks/adtraction.js';

const read = async res => { let t = ''; try { t = await res.text(); } catch { /* no body */ } let j = null; try { j = JSON.parse(t); } catch { /* not JSON */ } return { t, j }; };

// The key goes only where it is sent: a redirect is never followed (it could carry the key to another host).
const noRedirect = res => res.status >= 300 && res.status < 400;

// refused: CJ said no to the key (401/403, "Invalid auth token"). accountsRefused: every CID answered "Not authorized"
// (or the like): the key works, but not for these CJ accounts. queryError: CJ took the key but the question has another
// error (GraphQL errors) - our fault, not the key's. The setup tool says the three in different words.
// CJ's own words for a CID that is not this key's publisher (first live run, 19 Nov 2026): "No authorized publisher ids
// were specified in the query".
export const NOT_AUTHORIZED = /not\s*authori[sz]ed|no authori[sz]ed publisher|unauthori[sz]ed|forbidden|access denied|permission/i;
export async function cjTest({ token, cids, fetchImpl = fetch, now = new Date() }) {
  const out = { ok: false, refused: false, accountsRefused: false, queryError: '', cids: [] };
  if (!token || token.length < 10) return { ...out, error: 'no CJ key' };
  const since = iso(new Date(now.getTime() - 30 * 864e5));
  for (const cid of cids) {
    let res;
    try {
      res = await fetchImpl(CJ_COMMISSIONS_API, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ query: commissionsQuery(cid, { sincePostingDate: since, beforePostingDate: iso(now) }) }) });
    } catch (e) { out.cids.push({ cid, ok: false, error: `network: ${String(e && e.message || e).slice(0, 120)}` }); continue; }
    if (noRedirect(res)) { out.cids.push({ cid, ok: false, error: `redirect ${res.status}, not followed` }); continue; }
    const { t, j } = await read(res);
    if (res.status === 401 || res.status === 403 || /invalid auth token/i.test(t)) { out.refused = true; out.cids.push({ cid, ok: false, error: `refused (${res.status})` }); break; }
    const errs = j && Array.isArray(j.errors) && j.errors.length ? j.errors.map(e => (e && e.message) || '').join('; ').slice(0, 200) : '';
    const block = j && j.data && j.data.publisherCommissions;
    if (errs) { out.cids.push({ cid, ok: false, query: true, notAuthorized: NOT_AUTHORIZED.test(errs), error: errs }); if (!NOT_AUTHORIZED.test(errs)) out.queryError = errs; continue; }
    if (!block) { out.cids.push({ cid, ok: false, error: `HTTP ${res.status}` }); continue; }
    out.cids.push({ cid, ok: true, count: Number(block.count) || 0 });
  }
  out.ok = !out.refused && out.cids.some(c => c.ok);
  out.accountsRefused = !out.ok && !out.refused && out.cids.length > 0 && out.cids.every(c => c.notAuthorized);
  return out;
}

// refused: the token was refused (401). noAccess: a token, but the Orders report answered 403 (no Reporting API access).
export async function bolTest({ id, secret, fetchImpl = fetch, now = new Date() }) {
  const out = { ok: false, refused: false, noAccess: false, status: 0, items: null };
  if (!id || !secret) return { ...out, error: 'no bol.com Reporting API keys' };
  let res;
  try {
    res = await fetchImpl(`${BOL_LOGIN}/token?grant_type=client_credentials`, { method: 'POST', redirect: 'manual', body: '',
      headers: { authorization: `Basic ${btoa(`${id}:${secret}`)}`, accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' } });
  } catch (e) { return { ...out, error: `network: ${String(e && e.message || e).slice(0, 120)}` }; }
  if (noRedirect(res)) return { ...out, error: `redirect ${res.status}, not followed` };
  if (res.status === 401) return { ...out, refused: true, status: 401 };
  const { j } = await read(res);
  if (res.status !== 200 || !j || !j.access_token) return { ...out, status: res.status, error: `no token (HTTP ${res.status})` };
  const day = d => d.toISOString().slice(0, 10);
  const q = new URLSearchParams({ startDate: day(new Date(now.getTime() - 864e5)), endDate: day(now) });
  try {
    res = await fetchImpl(`${BOL_REPORTS}/order-report?${q}`, { method: 'GET', redirect: 'manual', headers: { authorization: `Bearer ${j.access_token}`, accept: 'application/json' } });
  } catch (e) { return { ...out, error: `network: ${String(e && e.message || e).slice(0, 120)}` }; }
  out.status = res.status;
  if (noRedirect(res)) return { ...out, error: `redirect ${res.status}, not followed` };
  if (res.status === 403) return { ...out, noAccess: true };
  if (res.status === 401) return { ...out, refused: true };
  const r2 = await read(res);
  if (res.status === 204 || (res.status === 200 && !r2.t.trim())) return { ...out, ok: true, items: 0 };
  if (res.status !== 200 || !r2.j) return { ...out, error: `HTTP ${res.status}` };
  const items = Array.isArray(r2.j) ? r2.j : (Array.isArray(r2.j.items) ? r2.j.items : []);
  return { ...out, ok: true, items: items.length };
}

const keysOf = o => (o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o).slice(0, 60) : []);
const firstArray = j => { if (Array.isArray(j)) return j; if (j && typeof j === 'object') for (const v of Object.values(j)) if (Array.isArray(v)) return v; return null; };
// Values reported as they are: only the ones that describe the call, never data.
const TELL = ['error', 'errors', 'message', 'messages', 'description', 'parameters', 'params', 'usage', 'help'];

export async function linkwiseProbe({ user, pass, fetchImpl = fetch, api = LW_API }) {
  const out = { ok: false, calls: [] };
  if (!user || !pass) return { ...out, error: 'no Linkwise API login' };
  const host = new URL(api).hostname;
  if (host !== 'affiliate.linkwi.se' && host !== '127.0.0.1') return { ...out, error: 'unexpected API address' };
  for (const path of ['/reports_transaction.json', '/programs.json']) {
    const c = { path, status: 0, kind: '', keys: [], itemKeys: [], items: null, tell: {} };
    let res;
    try { res = await fetchImpl(api + path, { method: 'GET', redirect: 'manual', headers: { authorization: basicAuth(user, pass), accept: 'application/json' } }); }
    catch (e) { c.error = `network: ${String(e && e.message || e).slice(0, 120)}`; out.calls.push(c); continue; }
    c.status = res.status;
    if (noRedirect(res)) { c.error = `redirect ${res.status}, not followed`; out.calls.push(c); continue; }
    c.type = String((res.headers && typeof res.headers.get === 'function' && res.headers.get('content-type')) || '').slice(0, 60);
    const { t, j } = await read(res);
    if (j !== null) {
      c.kind = Array.isArray(j) ? 'array' : typeof j;
      c.keys = keysOf(j);
      const arr = firstArray(j);
      if (arr) { c.items = arr.length; c.itemKeys = keysOf(arr.find(x => x && typeof x === 'object')); }
      if (j && typeof j === 'object' && !Array.isArray(j)) for (const k of TELL) if (j[k] !== undefined) c.tell[k] = JSON.stringify(j[k]).slice(0, 400);
    } else if (res.status >= 400) {
      c.kind = 'text';
      c.tell.text = t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
    } else {
      // XML or HTML with status 200: only its tag names (its text could be data).
      c.kind = 'markup';
      c.tags = [...new Set((t.match(/<([A-Za-z_][\w.-]*)/g) || []).map(x => x.slice(1)))].slice(0, 60);
    }
    out.calls.push(c);
  }
  out.ok = out.calls.some(c => c.status === 200);
  out.refused = out.calls.length > 0 && out.calls.every(c => c.status === 401 || c.status === 403);
  return out;
}

// What an answer looks like, never what it holds: status, kind, top-level keys, number of items and the keys of the first.
async function describe(path, res) {
  const c = { path, status: res.status, kind: '', keys: [], itemKeys: [], items: null, tell: {} };
  if (noRedirect(res)) { c.error = `redirect ${res.status}, not followed`; return c; }
  const { t, j } = await read(res);
  if (j !== null) {
    c.kind = Array.isArray(j) ? 'array' : typeof j;
    c.keys = keysOf(j);
    const arr = firstArray(j);
    if (arr) { c.items = arr.length; c.itemKeys = keysOf(arr.find(x => x && typeof x === 'object')); }
    if (j && typeof j === 'object' && !Array.isArray(j)) for (const k of TELL) if (j[k] !== undefined) c.tell[k] = JSON.stringify(j[k]).slice(0, 400);
  } else if (res.status >= 400) {
    c.kind = 'text';
    c.tell.text = t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  } else c.kind = 'not json';
  return c;
}
const netErr = (path, e) => ({ path, status: 0, error: `network: ${String(e && e.message || e).slice(0, 120)}` });
const dmy = d => `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`;

// refused: the client id/secret were refused (400/401/403 at the token). noStatistics: a token, but the report says no.
export async function admitadTest({ id, secret, fetchImpl = fetch, now = new Date() }) {
  const out = { ok: false, refused: false, noStatistics: false, status: 0, count: null };
  if (!id || !secret) return { ...out, error: 'no Admitad client id/secret' };
  let res;
  try {
    res = await fetchImpl(`${AD_API}/token/`, { method: 'POST', redirect: 'manual', headers: { authorization: `Basic ${btoa(`${id}:${secret}`)}`, 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, scope: 'statistics' }).toString() });
  } catch (e) { return { ...out, error: `network: ${String(e && e.message || e).slice(0, 120)}` }; }
  if (noRedirect(res)) return { ...out, error: `redirect ${res.status}, not followed` };
  const { j } = await read(res);
  if ([400, 401, 403].includes(res.status)) return { ...out, refused: true, status: res.status };
  if (res.status !== 200 || !j || !j.access_token) return { ...out, status: res.status, error: `no token (HTTP ${res.status})` };
  const q = new URLSearchParams({ date_start: dmy(new Date(now.getTime() - 30 * 864e5)), date_end: dmy(now), limit: '1', offset: '0' });
  try { res = await fetchImpl(`${AD_API}/statistics/actions/?${q}`, { method: 'GET', redirect: 'manual', headers: { authorization: `Bearer ${j.access_token}`, accept: 'application/json' } }); }
  catch (e) { return { ...out, error: `network: ${String(e && e.message || e).slice(0, 120)}` }; }
  out.status = res.status;
  if (noRedirect(res)) return { ...out, error: `redirect ${res.status}, not followed` };
  if (res.status === 401 || res.status === 403) return { ...out, noStatistics: true };
  const r2 = await read(res);
  if (res.status !== 200 || !r2.j || !Array.isArray(r2.j.results)) return { ...out, error: `HTTP ${res.status}` };
  const count = Number(r2.j._meta && r2.j._meta.count);
  return { ...out, ok: true, count: Number.isFinite(count) ? count : r2.j.results.length };
}

export async function yadoreTest({ key, fetchImpl = fetch }) {
  const out = { ok: false, refused: false, status: 0, markets: [] };
  if (!key) return { ...out, error: 'no Yadore key' };
  let res;
  try { res = await fetchImpl(`${YD_API}/v2/markets`, { method: 'GET', redirect: 'manual', headers: { 'API-Key': key, accept: 'application/json' } }); }
  catch (e) { return { ...out, error: `network: ${String(e && e.message || e).slice(0, 120)}` }; }
  out.status = res.status;
  if (noRedirect(res)) return { ...out, error: `redirect ${res.status}, not followed` };
  if (res.status === 401 || res.status === 403) return { ...out, refused: true };
  const { j } = await read(res);
  if (res.status !== 200 || !j) return { ...out, error: `HTTP ${res.status}` };
  const markets = (Array.isArray(j.markets) ? j.markets : []).map(m => String((m && m.id) || m)).filter(Boolean).sort();
  return { ...out, ok: true, markets };
}

export async function rakutenProbe({ tokenKey, sid, fetchImpl = fetch, now = new Date() }) {
  const out = { ok: false, refused: false, calls: [] };
  if (!tokenKey || !sid) return { ...out, error: 'no Rakuten token key or SID' };
  let res;
  try { res = await fetchImpl(`${RK_API}/token`, { method: 'POST', redirect: 'manual', headers: { authorization: `Bearer ${tokenKey}`, 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: new URLSearchParams({ scope: sid }).toString() }); }
  catch (e) { out.calls.push(netErr('/token', e)); return out; }
  const tok = res.clone ? await read(res.clone()) : { j: null };
  const c1 = await describe('/token', res);
  c1.keys = c1.keys.filter(Boolean); c1.tell = {};
  out.calls.push(c1);
  if ([400, 401, 403].includes(res.status)) { out.refused = true; return out; }
  const access = tok.j && tok.j.access_token;
  if (!access) return out;
  const stamp = d => d.toISOString().slice(0, 19).replace('T', ' ');
  const q = new URLSearchParams({ process_date_start: stamp(new Date(now.getTime() - 30 * 864e5)), process_date_end: stamp(now), limit: '5', page: '1' });
  try { res = await fetchImpl(`${RK_API}/events/1.0/transactions?${q}`, { method: 'GET', redirect: 'manual', headers: { authorization: `Bearer ${access}`, accept: 'application/json' } }); }
  catch (e) { out.calls.push(netErr('/events/1.0/transactions', e)); return out; }
  out.calls.push(await describe('/events/1.0/transactions', res));
  out.ok = out.calls[1].status === 200;
  return out;
}

export async function adtractionProbe({ token, fetchImpl = fetch, now = new Date() }) {
  const out = { ok: false, refused: false, calls: [] };
  if (!token) return { ...out, error: 'no Adtraction token' };
  // Adtraction's documentation (L270): GET /v2/partner/channels/ (our approved channels) and POST
  // /v2/partner/transactions/ (fromDate, toDate, transactionStatus 0 = all), the token in X-Token.
  const call = async (path, method, body) => {
    const init = { method, redirect: 'manual', headers: { 'X-Token': token, accept: 'application/json' } };
    if (body) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(body); }
    try { return await describe(path, await fetchImpl(`${AT_API}${path}`, init)); }
    catch (e) { return netErr(path, e); }
  };
  out.calls.push(await call(AT_CHANNELS, 'GET'));
  if (out.calls[0].status === 401 || out.calls[0].status === 403) { out.refused = true; return out; }
  out.calls.push(await call(AT_TRANSACTIONS, 'POST', { fromDate: atDate(new Date(now.getTime() - 30 * 864e5)), toDate: atDate(now), transactionStatus: 0 }));
  if (out.calls[1].status === 401 || out.calls[1].status === 403) out.refused = true;
  // The key is good when the channels answer; the sync needs the transactions call to answer too.
  out.ok = !out.refused && out.calls[0].status === 200 && out.calls[1].status === 200;
  return out;
}

function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] || '' : ''; }

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const mode = arg('--mode');
  const secrets = [process.env.GW_NS_CJ_TOKEN, process.env.GW_NS_LW_USER, process.env.GW_NS_LW_PASS, process.env.GW_NS_BOL_ID, process.env.GW_NS_BOL_SECRET,
    process.env.GW_NS_AD_ID, process.env.GW_NS_AD_SECRET, process.env.GW_NS_YD_KEY, process.env.GW_NS_RK_KEY, process.env.GW_NS_AT_TOKEN].filter(Boolean).map(String);
  if (process.env.GW_NS_AD_ID && process.env.GW_NS_AD_SECRET) secrets.push(btoa(`${process.env.GW_NS_AD_ID}:${process.env.GW_NS_AD_SECRET}`));
  if (process.env.GW_NS_BOL_ID && process.env.GW_NS_BOL_SECRET) secrets.push(btoa(`${process.env.GW_NS_BOL_ID}:${process.env.GW_NS_BOL_SECRET}`));
  if (process.env.GW_NS_LW_USER && process.env.GW_NS_LW_PASS) secrets.push(basicAuth(process.env.GW_NS_LW_USER, process.env.GW_NS_LW_PASS).slice(6));
  const mask = makeMask(secrets);
  let result;
  try {
    if (mode === 'cj-test') {
      const cids = arg('--cid').split(/[,\s]+/).filter(x => /^\d{3,12}$/.test(x));
      result = cids.length ? await cjTest({ token: String(process.env.GW_NS_CJ_TOKEN || '').trim(), cids }) : { ok: false, error: 'no CJ account number (CID)' };
    } else if (mode === 'bol-test') {
      result = await bolTest({ id: String(process.env.GW_NS_BOL_ID || '').trim(), secret: String(process.env.GW_NS_BOL_SECRET || '').trim() });
    } else if (mode === 'linkwise-probe') {
      const api = arg('--api') || LW_API;
      result = await linkwiseProbe({ user: String(process.env.GW_NS_LW_USER || '').trim(), pass: String(process.env.GW_NS_LW_PASS || ''), api });
    } else if (mode === 'admitad-test') {
      result = await admitadTest({ id: String(process.env.GW_NS_AD_ID || '').trim(), secret: String(process.env.GW_NS_AD_SECRET || '').trim() });
    } else if (mode === 'yadore-test') {
      result = await yadoreTest({ key: String(process.env.GW_NS_YD_KEY || '').trim() });
    } else if (mode === 'rakuten-probe') {
      result = await rakutenProbe({ tokenKey: String(process.env.GW_NS_RK_KEY || '').trim(), sid: String(process.env.GW_NS_RK_SID || '').trim() });
    } else if (mode === 'adtraction-probe') {
      result = await adtractionProbe({ token: String(process.env.GW_NS_AT_TOKEN || '').trim() });
    } else {
      result = { ok: false, error: 'mode must be cj-test, bol-test, linkwise-probe, admitad-test, yadore-test, rakuten-probe or adtraction-probe' };
    }
  } catch (e) {
    result = { ok: false, error: `crash: ${String(e && e.message || e).slice(0, 200)}` };
  }
  console.log(mask(JSON.stringify(result)));
}
