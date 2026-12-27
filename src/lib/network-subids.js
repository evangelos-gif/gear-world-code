// Our click reference on the tracking links of the networks other than Awin (lessons L197), so their sales show which
// site and product brought them, like the Awin clickref (lessons L15). The sync (src/network-sync.js) reads it back.
// Only a link of that network gets it, only when the link has no value of its own under that name, and the network's
// destination parameter (CJ url=, Daisycon dl=, Linkwise lnkurl=, Rakuten murl=, Adtraction url=) stays where it was, after ours. Everything else in the
// link is kept byte for byte. A plain retailer address is never changed here (it is not a network link: null).
//
//   CJ        click-<PID>-<AID> links on CJ's click domains get sid=<ref>. Official: CJ developer docs, Publisher Site
//             Tracking > On-Click Tracking ("https://www.anrdoezrs.net/click-99999-1234567?SID=12345x67890"); the
//             Commission Detail API gives it back as shopperId. The /links/<PID>/type/dlg/... form carries a SID as a
//             path part, not a parameter, so it is left as it is (our feeds give click- links: tools/cj-feed.mjs).
//   Daisycon  <tracking host>/c/?si=<programme>&li=<link>&wi=<media>&dl=<page> (Daisycon uses many short tracking
//             domains, so the shape is checked, as tools/network-links.mjs isDaisyconLink) gets ws=<ref>. Official:
//             Daisycon publisher FAQ "How to set up a Sub ID" ("&ws=", first Sub ID up to 100 characters).
//   Linkwise  go.linkwi.se/z/<programme>-<id>/CD<publisher>/ links get subid1=<ref>. Official: Linkwise's own click
//             script https://go.linkwi.se/delivery/js/crl.js sends subid1 ... subid5.
//   bol.com   partner links https://partner.bol.com/click/click?p=2&t=url&s=<site ID>&f=TXL&url=<page>&name=<label>
//             (tools/network-links.mjs bolLink) get subid=<ref> at the end (url= is encoded, so its place does not
//             matter). Sources: bol's Affiliate Reporting API V2 gives "subId: the identifier given to the affiliate
//             link" next to "name" (https://api.bol.com/marketing/docs/affiliate-reports-api/v2-api-documentation.html),
//             and the bol.com Partner Program WordPress plugin builds ".../click/click?p=1&t=url&s=...&url=...&f=WP_BSL
//             &subid=&name=..." (its readme). An EMPTY subid= counts as none and is filled in place.
//   Rakuten   click.linksynergy.com/link?id=<publisher>&offerid=...&murl=<page> (also /deeplink, /fs-bin/click; the
//             shape of tools/network-links.mjs isRakutenLink) get u1=<ref> just before murl= (murl= stays last, as in
//             Rakuten's own deep links). Official: Rakuten Advertising tech document "Rakuten Affiliate Network
//             Signature Overview" (a link "appended with the member ID", "&u1=Bob123"); its Signature reports give the
//             u1 back with each order (lessons L251).
//   Adtraction <tracking host>/t/t?a=<programme>&as=<channel>&t=2&tk=1&url=<page> (any host: Adtraction also uses the
//             shops' own tracking domains; the shape of isAdtractionLink) get epi=<ref> just before url=. Official:
//             Adtraction help "What is EPI and how do I use it?" (epi= up to 128 characters; in a deep link url= must
//             be the last parameter); the Adtraction API gives the EPI back with each transaction (lessons L251).
//   Admitad: no Admitad links on the sites yet (no download tool); its subid= comes with its feeds.

// The CJ click domains: the same list as tools/cj-feed.mjs CJ_LINK_HOSTS (a test keeps them equal). The engine cannot
// import that file (it uses Node's file system).
export const CJ_CLICK_HOSTS = /(^|\.)(anrdoezrs\.net|dpbolvw\.net|jdoqocy\.com|kqzyfj\.com|tkqlhce\.com|emjcd\.com|qksrv\.net|ftjcfx\.com|lduhtrp\.net|awltovhc\.com|tqlkg\.com|apmebf\.com|afcyhf\.com|lqdhgjs\.com|yceml\.net|mjbpab\.com)$/i;

const has = (u, name) => [...u.searchParams.keys()].some(k => k.toLowerCase() === name);

// name=value put in the query just before the `before` parameter (or at the end), the other parts left as they are.
function insertParam(u, name, value, before) {
  const raw = u.search.replace(/^\?/, '');
  const parts = raw ? raw.split('&') : [];
  const pair = `${name}=${encodeURIComponent(value)}`;
  const i = before ? parts.findIndex(p => decodeName(p) === before) : -1;
  if (i >= 0) parts.splice(i, 0, pair); else parts.push(pair);
  u.search = `?${parts.join('&')}`;
  return u;
}
const decodeName = p => { const n = p.split('=')[0]; try { return decodeURIComponent(n).toLowerCase(); } catch { return n.toLowerCase(); } };

// Which network a tracking link belongs to: 'cj' | 'bol' | 'linkwise' | 'rakuten' | 'adtraction' | 'daisycon' | null.
export function networkOfLink(u) {
  if (!u || (u.protocol !== 'https:' && u.protocol !== 'http:')) return null;
  if (CJ_CLICK_HOSTS.test(u.hostname)) return 'cj';
  if (/^(partner|partnerprogramma)\.bol\.com$/i.test(u.hostname) && /^\/click\/click\/?$/i.test(u.pathname)) return 'bol';
  if (/^go\.linkwi\.se$/i.test(u.hostname)) return 'linkwise';
  if (/(^|\.)linksynergy\.com$/i.test(u.hostname) && /^\/(link|deeplink|fs-bin\/)/i.test(u.pathname) && u.searchParams.get('id')) return 'rakuten';
  if (/^\/t\/t\/?$/i.test(u.pathname) && /^\d{2,12}$/.test(u.searchParams.get('a') || '') && /^\d{3,12}$/.test(u.searchParams.get('as') || '')) return 'adtraction';
  if (/^\/c\/?$/i.test(u.pathname) && u.searchParams.get('si') && u.searchParams.get('wi')) return 'daisycon';
  return null;
}

// A Linkwise promo's tracking link (lessons L290): the programme's deep link made from one tracking link of the retailer's
// own products (go.linkwi.se/z/<programme>-<creative>/CD<publisher>/?lnkurl=...), with the promo's landing page as
// lnkurl. Our Linkwise code is taken from that link only (lessons L226). null unless it is a Linkwise link of exactly that
// programme and the landing page is an https address.
export function linkwiseDeepLink(productLink, programme, landing) {
  let u;
  let land;
  try { u = new URL(String(productLink || '')); land = new URL(String(landing || '')); } catch { return null; }
  if (networkOfLink(u) !== 'linkwise' || land.protocol !== 'https:') return null;
  const m = /^\/z\/(\d+)-\d+\/(CD\d+)\/?$/i.exec(u.pathname);
  if (!m || !(Number(programme) > 0) || Number(m[1]) !== Number(programme)) return null;
  const out = new URL(`https://go.linkwi.se/z/${m[1]}-0/${m[2].toUpperCase()}/`);
  out.searchParams.set('lnkurl', land.toString());
  return out;
}

// An Adtraction promo's tracking link (lessons L335: Bensons for Beds on HGW): the retailer's own tracking address
// (https://<host>/t/t?a=<ad>&as=<our channel>&t=2&tk=1&url=<landing>) made from one tracking link of its own products,
// with the promo's landing page as url, last (affiliateTarget then puts our epi before it). Our channel is taken from
// that link only, never written in the code (like Linkwise, lessons L226); the product's own parameters (cupa_sku, fid,
// its url) are left out. null unless the link is an Adtraction link on exactly that host and the landing page is an https
// address of the same retailer (the host without its first part, e.g. bensonsforbeds.co.uk).
export function adtractionDeepLink(productLink, host, landing) {
  let u;
  let land;
  try { u = new URL(String(productLink || '')); land = new URL(String(landing || '')); } catch { return null; }
  const want = String(host || '').toLowerCase();
  if (networkOfLink(u) !== 'adtraction' || u.protocol !== 'https:' || u.hostname.toLowerCase() !== want) return null;
  const base = want.split('.').slice(1).join('.');
  const landHost = land.hostname.toLowerCase();
  if (land.protocol !== 'https:' || base.split('.').length < 2 || !(landHost === base || landHost.endsWith(`.${base}`))) return null;
  const out = new URL(`https://${want}/t/t`);
  for (const k of ['a', 'as', 't', 'tk']) if (u.searchParams.get(k)) out.searchParams.set(k, u.searchParams.get(k));
  out.searchParams.set('url', land.toString());
  return out;
}

// A Rakuten promo's tracking link (lessons L383: ARIEL Bath US on HGW): Rakuten's own deep link
// (https://click.linksynergy.com/deeplink?id=<our id>&mid=<retailer>&murl=<landing>; id, mid and murl are required) made
// from one tracking link of the retailer's own products. Our id is taken from that link only, never written in the code
// (like Linkwise and Adtraction); its offer id, which belongs to one product, is left out. null unless it is a Rakuten link
// whose own landing page (murl) and the promo's landing page are https addresses of the same host.
export function rakutenDeepLink(productLink, mid, landing) {
  let u;
  let land;
  let own;
  try { u = new URL(String(productLink || '')); land = new URL(String(landing || '')); own = new URL(u.searchParams.get('murl') || ''); } catch { return null; }
  if (networkOfLink(u) !== 'rakuten' || u.protocol !== 'https:' || !/^\d{3,8}$/.test(String(mid || ''))) return null;
  if (land.protocol !== 'https:' || own.hostname.toLowerCase() !== land.hostname.toLowerCase()) return null;
  const out = new URL('https://click.linksynergy.com/deeplink');
  out.searchParams.set('id', u.searchParams.get('id'));
  out.searchParams.set('mid', String(mid));
  out.searchParams.set('murl', land.toString());
  return out;
}

// The link with our reference added (a new URL), the same link when it already has one or has no place for it, or null
// when it is not a CJ, bol.com, Linkwise, Rakuten, Adtraction or Daisycon tracking link.
export function withNetworkSubId(target, clickRef) {
  const net = networkOfLink(target);
  if (!net) return null;
  const u = new URL(target.toString());
  const ref = String(clickRef || '');
  if (!ref) return u;
  if (net === 'cj') {
    if (!/^\/click-\d+-\d+/i.test(u.pathname) || has(u, 'sid')) return u;
    return insertParam(u, 'sid', ref, 'url');
  }
  if (net === 'bol') {
    const parts = u.search.replace(/^\?/, '').split('&').filter(Boolean);
    const i = parts.findIndex(p => decodeName(p) === 'subid');
    if (i >= 0 && parts[i].split('=').slice(1).join('=') !== '') return u;
    if (i >= 0) { parts[i] = `${parts[i].split('=')[0]}=${encodeURIComponent(ref)}`; u.search = `?${parts.join('&')}`; return u; }
    return insertParam(u, 'subid', ref, null);
  }
  if (net === 'rakuten') {
    if (has(u, 'u1')) return u;
    return insertParam(u, 'u1', ref, 'murl');
  }
  if (net === 'adtraction') {
    if (has(u, 'epi')) return u;
    return insertParam(u, 'epi', ref, 'url');
  }
  if (net === 'daisycon') {
    if (has(u, 'ws')) return u;
    return insertParam(u, 'ws', ref, 'dl');
  }
  if (!/^\/z\//i.test(u.pathname) || has(u, 'subid1')) return u;
  return insertParam(u, 'subid1', ref, 'lnkurl');
}
