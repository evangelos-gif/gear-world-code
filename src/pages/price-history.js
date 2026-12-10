// The «Price history» block of the product page (src/lib/price-history.js): a line drawn on the server as SVG, with no
// chart library and no script. Colours (the owner sees red and green as one): blue for the line and the days alone,
// orange for the newest day, a pale blue for the two guide lines; the page's own text colours for every word and number.
// The axes are HTML, so the dates are written in the visitor's language by the site script (<time datetime>, lessons
// L24) and the prices stay in the currency of the page. Words: only what the line is (lessons L101, L103, L107, L109).
import { html, raw } from '../lib/html.js';
import { formatPrice, formatDate } from '../lib/text.js';
import { tr } from './layout.js';

export const CHART_W = 600;
export const CHART_H = 160;
const PAD_X = 8;
const PAD_Y = 12;
export const LINE_BLUE = '#1f5fad';
export const LAST_ORANGE = '#d97000';
export const GUIDE_BLUE = '#cbd8ea';
const RING = '#ffffff';

const dayText = (site, day) => formatDate(`${day}T12:00:00Z`, site.locale);
const n1 = v => (Math.round(v * 10) / 10).toString();

// The geometry of the line: x by day over the recorded span, y by price between the lowest and highest recorded price
// (a flat line sits in the middle). Runs of days next to each other are joined; a gap breaks the line.
export function chartGeometry(series) {
  const points = series.points;
  const firstIdx = points.findIndex(Boolean);
  let lastIdx = -1;
  for (let i = points.length - 1; i >= 0; i--) if (points[i]) { lastIdx = i; break; }
  const prices = points.filter(Boolean).map(p => p.price);
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const span = Math.max(1, lastIdx - firstIdx);
  const x = i => PAD_X + ((i - firstIdx) / span) * (CHART_W - 2 * PAD_X);
  const y = p => (hi === lo ? CHART_H / 2 : PAD_Y + ((hi - p) / (hi - lo)) * (CHART_H - 2 * PAD_Y));
  const runs = [];
  let cur = [];
  for (let i = firstIdx; i <= lastIdx; i++) {
    const p = points[i];
    if (p) cur.push([x(i), y(p.price)]);
    else if (cur.length) { runs.push(cur); cur = []; }
  }
  if (cur.length) runs.push(cur);
  const last = points[lastIdx];
  return { runs, lo, hi, end: [x(lastIdx), y(last.price)], flat: hi === lo, yTop: hi === lo ? CHART_H / 2 : PAD_Y, yBottom: hi === lo ? CHART_H / 2 : CHART_H - PAD_Y };
}

function chartSvg(series) {
  const g = chartGeometry(series);
  const lines = g.runs.filter(r => r.length > 1)
    .map(r => `M${r.map(([a, b]) => `${n1(a)} ${n1(b)}`).join('L')}`).join(' ');
  // A day with no neighbour is a dot (a line of length 0 with a round end keeps its size when the chart is stretched).
  const dots = g.runs.filter(r => r.length === 1).map(([[a, b]]) => `M${n1(a)} ${n1(b)}h0`).join(' ');
  const [ex, ey] = g.end;
  const guides = g.flat
    ? `<path d="M0 ${n1(g.yTop)}H${CHART_W}" stroke="${GUIDE_BLUE}" stroke-width="1" vector-effect="non-scaling-stroke"/>`
    : `<path d="M0 ${n1(g.yTop)}H${CHART_W}M0 ${n1(g.yBottom)}H${CHART_W}" stroke="${GUIDE_BLUE}" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
  return raw(`<svg class="ph-svg" viewBox="0 0 ${CHART_W} ${CHART_H}" width="${CHART_W}" height="${CHART_H}" preserveAspectRatio="none" aria-hidden="true" focusable="false">`
    + guides
    + (lines ? `<path d="${lines}" fill="none" stroke="${LINE_BLUE}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : '')
    + (dots ? `<path d="${dots}" fill="none" stroke="${LINE_BLUE}" stroke-width="8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` : '')
    + `<path d="M${n1(ex)} ${n1(ey)}h0" fill="none" stroke="${RING}" stroke-width="14" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + `<path d="M${n1(ex)} ${n1(ey)}h0" fill="none" stroke="${LAST_ORANGE}" stroke-width="10" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + '</svg>');
}

// series: from priceHistoryFor() (at least 7 recorded days), or null for no block.
export function priceHistorySection(site, series) {
  if (!series || !series.recorded || !series.first || !series.last) return '';
  const currency = String(site.currency || 'GBP').toUpperCase();
  const g = chartGeometry(series);
  const money = v => formatPrice(v, currency, site.locale);
  const first = { date: series.first, text: dayText(site, series.first) };
  const last = { date: series.last, text: dayText(site, series.last) };
  // For screen readers (the drawing is hidden from them): the first recorded day and every day the price changed.
  const steps = [];
  for (const p of series.points) if (p && (!steps.length || steps[steps.length - 1].price !== p.price)) steps.push(p);
  return html`<section class="section price-history" id="price-history" aria-labelledby="ph-h" data-price-history="${series.recorded}">
    <h2 id="ph-h">Price history</h2>
    <div class="ph-box">
      <div class="ph-plot${g.flat ? ' ph-flat' : ''}">
        <p class="ph-y" translate="no"><span class="ph-y-top">${money(g.hi)}</span>${g.flat ? '' : html`<span class="ph-y-bottom">${money(g.lo)}</span>`}</p>
        ${chartSvg(series)}
        <p class="ph-x"><time datetime="${series.first}">${first.text}</time><time datetime="${series.last}">${last.text}</time></p>
      </div>
      <p class="ph-note">${tr('Prices we recorded on our site, {0} – {1}.', first, last)}</p>
      <ul class="visually-hidden">${steps.map(p => html`<li><time datetime="${p.day}">${dayText(site, p.day)}</time>: <span translate="no">${money(p.price)}</span></li>`)}</ul>
    </div>
  </section>`;
}
