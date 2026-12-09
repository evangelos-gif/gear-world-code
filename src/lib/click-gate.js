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
