// «Will it arrive before Christmas?» strip (owner, 7 Dec 2026, chat 1 idea A of 7/12, lessons L284).
// A thin, still strip (no movement, no blinking) above every page of the 13 sites until the end of 24 Dec 2026 (London
// time; December is GMT, so 25 Dec 00:00 UTC). It always links to the Hub's page https://gearworldhub.com/christmas-delivery/
// (the sites have no such page), with utm_campaign=xmas-delivery so the clicks can be counted, and #c-<country> so the
// page opens on the visitor's country. It names only the dates that page already has (Royal Mail, checked 30 Nov 2026),
// always with "check the retailer's own dates": no promise of delivery, no "free delivery", no "we deliver" (L107).
// A date counts until the end of its day in London; once a country's dates have passed there is no strip.
// Added to each answer after the page cache, like the country bar (src/engine.js withXmasStrip), so no cached copy
// carries a country's dates. The × (assets/site.js) hides it in this browser only (localStorage, with try/catch).
import { html, toString } from './html.js';
import { tr } from '../pages/layout.js';

export const XMAS_PAGE = 'https://gearworldhub.com/christmas-delivery/';
// From 9 Dec 2026 00:00 (the day of the ALL UPDATES that brings it) to the end of 24 Dec, London time.
export const XMAS_FROM = Date.UTC(2026, 11, 9, 0, 0, 0);
export const XMAS_UNTIL = Date.UTC(2026, 11, 25, 0, 0, 0);
// The Royal Mail dates of the Hub page (sites/gwh/public/christmas-delivery/index.html, data-end), per country. The
// test tests/xmas-strip.test.mjs reads that page and fails when the two differ, so they change together.
export const XMAS_DATES = {
  GB: ['2026-12-18', '2026-12-19', '2026-12-21', '2026-12-23'],
  IE: ['2026-12-15'], US: ['2026-12-12'], CA: ['2026-12-12'], AU: ['2026-12-11'],
  DE: ['2026-12-15'], NL: ['2026-12-15'], BE: ['2026-12-15'], FR: ['2026-12-15'], ES: ['2026-12-15'],
  GR: ['2026-12-09']
};
// Greece and Cyprus (chat 1, 7 Dec 2026): no strip with the Royal Mail date from the UK. Their visitors see mostly
// Greek retailers; a strip there only once dates of Greek retailers are on the Hub page too (then added here).
export const XMAS_NO_STRIP = ['GR', 'CY'];
// The countries the page has a section for (with or without dates): the link opens that section.
export const XMAS_COUNTRIES = ['GB', 'IE', 'US', 'CA', 'AU', 'DE', 'AT', 'NL', 'BE', 'FR', 'ES', 'IT', 'GR', 'CY', 'PL'];
const COUNTRY_NAMES = {
  GB: 'United Kingdom', IE: 'Ireland', US: 'United States', CA: 'Canada', AU: 'Australia', DE: 'Germany', NL: 'Netherlands',
  BE: 'Belgium', FR: 'France', ES: 'Spain', GR: 'Greece'
};

export const XMAS_TEXT_ONE = "Christmas delivery to {0}: Royal Mail's last posting date is {1}. Check the retailer's own dates.";
export const XMAS_TEXT_UK = "Christmas delivery in the UK: Royal Mail's last posting date is {0}. Check the retailer's own dates.";
export const XMAS_TEXT_UK_RANGE = "Christmas delivery in the UK: Royal Mail's last posting dates are {0} to {1}. Check the retailer's own dates.";
export const XMAS_TEXTS = [XMAS_TEXT_ONE, XMAS_TEXT_UK, XMAS_TEXT_UK_RANGE];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dateArg = d => ({ date: d, text: `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` });
// A date of the table counts until the end of that day in London (GMT in December).
const stillOpen = (d, at) => at < Date.parse(`${d}T00:00:00Z`) + 86400000;

export function xmasShown(at = Date.now()) {
  return Number.isFinite(at) && at >= XMAS_FROM && at < XMAS_UNTIL;
}

// The dates of a country that have not passed yet (sorted), or [].
export function xmasDates(country, at = Date.now()) {
  const cc = String(country || '').toUpperCase();
  const list = XMAS_NO_STRIP.includes(cc) ? [] : (XMAS_DATES[cc] || []);
  return list.filter(d => stillOpen(d, at)).sort();
}

export function xmasLink(site, country) {
  const cc = String(country || '').toUpperCase();
  const u = new URL(XMAS_PAGE);
  u.searchParams.set('utm_source', String((site && site.code) || 'site').toLowerCase());
  u.searchParams.set('utm_medium', 'strip');
  u.searchParams.set('utm_campaign', 'xmas-delivery');
  if (XMAS_COUNTRIES.includes(cc)) u.hash = `c-${cc.toLowerCase()}`;
  return u.toString();
}

// The strip for one visitor, or '' (chat 1, 7 Dec 2026): only while the visitor's country has a date that has not
// passed, from 9 to 24 Dec (London); no plain line anywhere else. country: the view's code (crawlers count as the UK).
export function xmasStripHtml(site, country, at = Date.now()) {
  if (!xmasShown(at)) return '';
  const cc = String(country || '').toUpperCase();
  const dates = xmasDates(cc, at);
  if (!dates.length || (cc !== 'GB' && !COUNTRY_NAMES[cc])) return '';
  let text;
  if (cc === 'GB' && dates.length > 1) text = tr(XMAS_TEXT_UK_RANGE, dateArg(dates[0]), dateArg(dates[dates.length - 1]));
  else if (cc === 'GB') text = tr(XMAS_TEXT_UK, dateArg(dates[0]));
  else text = tr(XMAS_TEXT_ONE, { text: COUNTRY_NAMES[cc], country: cc }, dateArg(dates[dates.length - 1]));
  return toString(html`<div class="xmas-strip" data-xmas-strip role="note"><p class="wrap xmas-row"><a class="xmas-link" href="${xmasLink(site, cc)}">${text} <span aria-hidden="true">&rarr;</span></a><button type="button" class="xmas-close" data-xmas-close aria-label="Close" hidden><span aria-hidden="true">&times;</span></button></p></div>`);
}
