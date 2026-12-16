// Lessons L291 (9 Dec 2026, PCHUB.UK asked why Awin showed clicks with no orders): most clicks on our retailer links
// were not people on our pages. Technology Gear World had ~11,000 PCHUB.UK clicks on 24-31 Oct 2026, almost all from
// outside the UK and none from a page of ours; Gaming Gear World's 189 clicks of 1-9 Dec 2026 all came with no page of
// ours, the same browser from Russia, Brazil, Indonesia, Chile and Canada within minutes, straight to /out/<id>. The
// retailers saw those clicks through Awin and no orders.
//
// So a click on /out/<id> or /go/<id> goes on to the retailer at once only when it came from a page of the Gear World
// network: the browser says the page was ours (Sec-Fetch-Site: same-origin), or the Referer is this site or another
// Gear World address (the 13 sites, the Hub, Mega Stores, the Group page, gearworld.gr). Anything else (no page, another
// site, an app, a script) gets the "You are going to <retailer>" page (src/pages/continue.js) with the same "View at"
// button: the click goes to the retailer, and is recorded, only when someone presses it. Nothing changes for a visitor
// on our pages. A tool can still send these headers itself: this stops the scripts we saw, it is not a lock.
import { GEAR_WORLD_DOMAINS } from './ads.js';

// The Gear World addresses whose pages may send a visitor to a retailer link of a site (no www: it is taken off below).
export const NETWORK_HOSTS = Object.freeze([...GEAR_WORLD_DOMAINS, 'megastoresgearworld.com', 'gearworldgroup.com', 'gearworld.gr']);
const NETWORK = new Set(NETWORK_HOSTS);

const bare = host => String(host || '').toLowerCase().replace(/\.$/, '').replace(/^www\./, '');

// true when the request came from a page of this site or of the Gear World network.
export function fromOurPages(request, url) {
  const headers = request && request.headers;
  if (!headers) return false;
  if (String(headers.get('sec-fetch-site') || '').toLowerCase() === 'same-origin') return true;
  let ref;
  try { ref = new URL(headers.get('referer') || ''); } catch { return false; }
  if (ref.protocol !== 'https:' && ref.protocol !== 'http:') return false;
  const host = bare(ref.hostname);
  if (!host) return false;
  if (url && host === bare(url.hostname)) return true;
  return NETWORK.has(host);
}

// Lessons L327 (owner, 16 Dec 2026, testing the Gear World app on his phone: search, the app's product page, the
// Cloudflare check, the "You are going to GS Workwear" page, then the retailer; "why would anyone do this and not go to
// Google and make one click"). The app opens /out/<id> in the phone's browser, which sends no page of ours, so every app
// click got the Cloudflare check and the "You are going to" page. The app now opens /out/<id>?via=app, and such a click
// goes on at once, like one from our pages, only when ALL of these hold: the marker, a phone browser (user agent with
// "Mobile" or "Android", as the Cloudflare rule "Human check - out links") and a buyer country of that rule (L299:
// GB, IE, GR, CY, PL). Never the marker alone (L299: bots copy whatever is in a link or a header): a computer, another
// country, or no marker still gets the "You are going to" page, so the scripts of L291 (no page of ours, many
// countries) are stopped as before. Not a lock, the same strength as the website's own rule.
export const APP_MARK = Object.freeze({ param: 'via', value: 'app' });
export const BUYER_COUNTRIES = Object.freeze(['GB', 'IE', 'GR', 'CY', 'PL']);
const BUYERS = new Set(BUYER_COUNTRIES);
const PHONE = /Mobile|Android/;

// true when a click is the Gear World app's on a phone in a buyer country (see above).
export function fromOurApp(request, url) {
  if (!request || !request.headers || !url || !url.searchParams) return false;
  const marks = url.searchParams.getAll(APP_MARK.param);
  if (marks.length !== 1 || marks[0] !== APP_MARK.value) return false;
  if (!PHONE.test(String(request.headers.get('user-agent') || ''))) return false;
  const country = String((request.cf && request.cf.country) || '').toUpperCase();
  return BUYERS.has(country);
}
