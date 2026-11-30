#!/usr/bin/env node
// Gear World Hub - "Will it arrive before Christmas?" (idea of the week of the growth adviser, 30 Nov 2026; owner's
// answer "A": the page also goes into the Hub sitemap; lessons L254). One page inside the Hub,
// gearworldhub.com/christmas-delivery/, at the same address every year:
//   (a) the visitor picks a country (the Hub Worker opens the visitor's own country first, the UK for crawlers);
//   (b) for that country, the last dates the carriers and the retailers have PUBLISHED for delivery before Christmas,
//       each with the day we checked it and where it was published. Never a date of ours: a retailer without a
//       published date has no date on this page;
//   (c) for each Gear World site, the retailers with a published date that deliver to that country, with a link to
//       their products on that Gear World site (search filtered by the retailer, in that country's view): only
//       products of retailers whose date has not passed.
// Every date carries data-end; /stores/stores.js hides it once its day has passed (UK day), even before the page is
// built again. The Hub links only to Gear World pages: never /out/, /go/ or a retailer's or carrier's address (L103).
// Never a saving, "official", "guaranteed delivery" of ours, a percentage or a countdown (L107).
// The data is sites/gwh/christmas/christmas-delivery.json, kept by the Gear World Manager: carriers' dates from the
// carrier's own page, retailers' dates from the retailer's own page or its affiliate email (the source says which).
//
// Usage:
//   node tools/gwh-christmas.mjs build      writes sites/gwh/public/christmas-delivery/index.html (nothing goes online)
//   node tools/gwh-christmas.mjs validate   OFFLINE: is the data valid? Exit 20 when not
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { esc, day, SITES, BAD_WORDS, londonToday, PUBLIC_DIR, head, FOOT, ASSETS } from './gwh-stores.mjs';

const DATA_FILE = fileURLToPath(new URL('../sites/gwh/christmas/christmas-delivery.json', import.meta.url));
export const PAGE = 'christmas-delivery/index.html';
export const PATH = '/christmas-delivery/';
export const SCRIPT = '/christmas-delivery/christmas.js?v=20261130-2';
export const CSS = '/christmas-delivery/christmas.css?v=20261130-1';
const ORIGIN = 'https://gearworldhub.com';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const longDay = iso => `${WEEKDAYS[new Date(`${iso}T12:00:00Z`).getUTCDay()]} ${day(iso)}`;
const name = s => `<span translate="no">${esc(s)}</span>`;
// Words of ours that the data may not bring in (L107), on top of the Stores words. A carrier's or retailer's own
// service name stays as they write it ("Special Delivery Guaranteed" is Royal Mail's).
const PROMISE = /\bofficial\b|\bwe (deliver|ship|post)\b|\bsale\b|\bdeals?\b/i;

export function loadData(file = DATA_FILE) { return JSON.parse(readFileSync(file, 'utf8')); }

// Everything the page may hold, checked before it is written: returns the problems (empty = fine).
export function validate(data) {
  const problems = [];
  const christmas = `${data.year}-12-24`;
  if (!Number.isInteger(data.year) || data.year < 2026) problems.push('year: a year like 2026');
  if (!DATE.test(data.checked || '')) problems.push('checked: a date like 2026-11-30');
  const codes = new Set();
  for (const c of data.countries || []) {
    if (!/^[A-Z]{2}$/.test(c.code || '') || !c.name || codes.has(c.code)) problems.push(`country ${c.code || '?'}: a code of 2 capital letters, once, and a name`);
    codes.add(c.code);
  }
  if (!codes.has('GB')) problems.push('countries: the United Kingdom is in the list');
  const dateOk = (at, d) => {
    if (!DATE.test(d || '')) { problems.push(`${at}: a date like 2026-12-18`); return; }
    if (d > christmas) problems.push(`${at}: ${d} is after Christmas Eve`);
    if (!d.startsWith(`${data.year}-12-`) && !d.startsWith(`${data.year}-11-`)) problems.push(`${at}: ${d} is not in November or December ${data.year}`);
  };
  for (const k of data.carriers || []) {
    const at = k.name || '(no carrier name)';
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(k.id || '') || !k.name) problems.push(`${at}: id and name`);
    if (!codes.has(k.from)) problems.push(`${at}: from, a country of the list`);
    if (!/^[a-z0-9.-]+\.[a-z]{2,}(\/[\w./-]*)?$/.test(k.source || '')) problems.push(`${at}: source, the carrier's own page (like royalmail.com/christmas/last-posting-dates)`);
    if (!DATE.test(k.checked || '')) problems.push(`${at}: checked, the day we read the carrier's page`);
    if (!Array.isArray(k.dates) || !k.dates.length) problems.push(`${at}: dates`);
    for (const d of k.dates || []) {
      if (!codes.has(d.to) || !d.service) problems.push(`${at}: each date has a country of the list and a service`);
      dateOk(`${at} ${d.to}`, d.date);
    }
  }
  const slugs = new Set();
  for (const r of data.stores || []) {
    const at = r.name || '(no retailer name)';
    if (!r.name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.slug || '') || slugs.has(r.slug)) problems.push(`${at}: name and a slug, once`);
    slugs.add(r.slug);
    if (!Array.isArray(r.sites) || !r.sites.length || r.sites.some(s => !SITES[s]) || new Set(r.sites).size !== r.sites.length) problems.push(`${at}: sites, each a Gear World site once`);
    if (!/^(the retailer's (Christmas )?delivery page|Awin email \d{4}-\d{2}-\d{2}|[A-Za-z]+ email \d{4}-\d{2}-\d{2})$/.test(r.source || '')) problems.push(`${at}: source, "the retailer's delivery page" or "<network> email <date>"`);
    if (!DATE.test(r.checked || '')) problems.push(`${at}: checked, the day we read it`);
    if (!Array.isArray(r.dates) || !r.dates.length) problems.push(`${at}: dates`);
    for (const d of r.dates || []) {
      if (!codes.has(d.to) || !d.service) problems.push(`${at}: each date has a country of the list and a service`);
      dateOk(`${at} ${d.to}`, d.last_order);
    }
  }
  const words = [
    ...(data.carriers || []).flatMap(k => [k.name, ...(k.dates || []).map(d => d.service)]),
    ...(data.stores || []).flatMap(r => [r.name, ...(r.dates || []).map(d => d.service)])
  ].join(' · ');
  const bad = words.match(BAD_WORDS) || words.match(PROMISE);
  if (bad) problems.push(`"${bad[0]}" (L103/L107)`);
  return problems;
}

// The Gear World page with this retailer's products on a site, in the view of the visitor's country (L160).
export function storeLink(r, code, country) {
  const u = new URL(`https://${SITES[code].domain}/search`);
  u.searchParams.set('q', r.name);
  u.searchParams.set('retailer', r.name);
  if (country !== 'GB') u.searchParams.set('for', country.toLowerCase());
  return u.toString();
}

const sid = c => `xd-${c.toLowerCase()}`;
// "the United Kingdom", "the Netherlands", "Greece" (in the middle of a sentence).
const THE = new Set(['GB', 'US', 'NL']);
const inText = (code, countryName) => `${THE.has(code) ? 'the ' : ''}${esc(countryName)}`;

function carrierBlock(k, country, countryName) {
  const dates = k.dates.filter(d => d.to === country).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!dates.length) return '';
  const from = country === k.from ? `within ${inText(country, countryName)}` : `from the ${k.from === 'GB' ? 'UK' : esc(k.from)} to ${inText(country, countryName)}`;
  const items = dates.map(d => `        <li class="gd-item rt-item rt-offer" data-end="${d.date}"><div class="gd-body"><h4>${longDay(d.date)}</h4><p class="gd-why">${esc(d.service)}</p></div></li>`).join('\n');
  return `      <h3>${name(k.name)}: last recommended posting dates ${from}</h3>
      <div class="rt-offers">
      <ul class="gd-list xd-dates">
${items}
      </ul>
      <p class="gd-note rt-none" hidden>These dates have passed.</p>
      </div>
      <p class="gd-note">Published by ${name(k.name)} on ${esc(k.source.replace(/\/.*$/, ''))}, checked ${day(k.checked)}. These are the carrier's recommendations for posting: a retailer posts after you order, so order before these dates.</p>`;
}

function storeItem(r, d, code, country) {
  return `        <li class="gd-item rt-item rt-offer" data-end="${d.last_order}">
          <div class="gd-body">
            <h4>${name(r.name)} · order by ${longDay(d.last_order)}</h4>
            <p class="gd-why">${esc(d.service)} · published on ${esc(r.source)}, checked ${day(r.checked)}</p>
            <a class="gd-btn" href="${esc(storeLink(r, code, country))}"><span>See ${name(r.name)} products on ${esc(SITES[code].name)}</span></a>
          </div>
        </li>`;
}

function storesBlock(data, country, countryName) {
  const groups = [];
  for (const code of Object.keys(SITES)) {
    const items = [];
    for (const r of data.stores || []) {
      if (!r.sites.includes(code)) continue;
      for (const d of r.dates.filter(x => x.to === country)) items.push({ r, d });
    }
    if (!items.length) continue;
    items.sort((a, b) => (a.d.last_order < b.d.last_order ? -1 : a.d.last_order > b.d.last_order ? 1 : a.r.name.localeCompare(b.r.name)));
    groups.push(`      <div class="rt-offers xd-world">
      <h4 class="xd-world-name">${esc(SITES[code].name)}</h4>
      <ul class="gd-list">
${items.map(({ r, d }) => storeItem(r, d, code, country)).join('\n')}
      </ul>
      <p class="gd-note rt-none" hidden>The dates published for ${esc(SITES[code].name)} have passed.</p>
      </div>`);
  }
  const none = `<p class="gd-note">No retailer on the Gear World sites has published its Christmas ${data.year} date for ${inText(country, countryName)} yet. We add each date when the retailer publishes it.</p>`;
  return `      <h3>Retailers on the Gear World sites</h3>
${groups.length ? groups.join('\n') : `      ${none}`}`;
}

function countrySection(data, c) {
  const carriers = (data.carriers || []).map(k => carrierBlock(k, c.code, c.name)).filter(Boolean);
  const noCarrier = `      <p class="gd-note">No carrier date for ${inText(c.code, c.name)} on this page yet.</p>`;
  return `    <section class="gd-group xd-country" id="${sid(c.code)}" data-country="${c.code}" aria-labelledby="${sid(c.code)}-h">
      <h2 id="${sid(c.code)}-h">${esc(c.name)}</h2>
${carriers.length ? carriers.join('\n') : noCarrier}
${storesBlock(data, c.code, c.name)}
    </section>`;
}

export function page(data) {
  const y = data.year;
  const title = `Will it arrive before Christmas? Last order and posting dates ${y} by country | Gear World Hub`;
  const description = `Pick your country: the last dates for delivery before Christmas ${y} that carriers and retailers on the Gear World sites have published, each with the day we checked it.`;
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: `Christmas delivery ${y}`, item: `${ORIGIN}${PATH}` }
    ]
  };
  const options = data.countries.map(c => `          <option value="${c.code}"${c.code === 'GB' ? ' selected' : ''}>${esc(c.name)}</option>`).join('\n');
  const jump = data.countries.map(c => `<a href="#${sid(c.code)}">${esc(c.name)}</a>`).join(' · ');
  const body = `
<main class="lg-wrap lg-main gd-main">
  <nav class="lg-crumbs" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> <span>Christmas delivery ${y}</span></nav>
  <article class="gd-article xd-page">
    <h1>Will it arrive before Christmas?</h1>
    <p class="gd-lead">Pick your country. You see the last dates for delivery before Christmas ${y} that carriers and the retailers on the Gear World sites have published, each with the day we checked it, and links to the products of those retailers on the Gear World sites.</p>
    <p class="gd-checked">Checked ${day(data.checked)}.</p>
    <div class="xd-pick">
      <label for="xd-country">Your country</label>
      <select id="xd-country" data-default="GB">
${options}
      </select>
    </div>
    <p class="gd-note xd-jump">${jump}</p>
${data.countries.map(c => countrySection(data, c)).join('\n')}
    <div class="gd-tips">
      <p class="gd-tip"><strong>How it works:</strong> the dates are the ones the carriers and retailers publish, and they can change. Gear World does not sell or send anything: each Gear World site shows the price and stock it last checked, and its button takes you to the retailer, where you check the final price and delivery date before you buy.</p>
    </div>
    <p class="gd-note"><a href="/guides/">Christmas gift guides</a> · <a href="/stores/">All stores on Gear World</a> · <a href="/">Search every Gear World</a></p>
  </article>
</main>
`;
  const foot = FOOT.replace(`<script src="${ASSETS.retailersJs}" defer></script>`, `<script src="${SCRIPT}" defer></script>\n<script src="${ASSETS.retailersJs}" defer></script>`);
  return `${head({ title, description, path: PATH, jsonLd }).replace('</head>', `<link rel="stylesheet" href="${CSS}">\n</head>`)}${body}${foot}`;
}

export function build(data = loadData()) {
  const problems = validate(data);
  if (problems.length) throw new Error('christmas-delivery.json: ' + problems.join('; '));
  return { [PAGE]: page(data) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const cmd = process.argv[2] || 'build';
  const data = loadData();
  const problems = validate(data);
  if (cmd === 'validate') {
    if (problems.length) { console.log(problems.join('\n')); process.exit(20); }
    console.log(`christmas-delivery.json: OK (${londonToday()})`);
  } else if (cmd === 'build') {
    if (problems.length) { console.log(problems.join('\n')); process.exit(20); }
    for (const [rel, html] of Object.entries(build(data))) {
      mkdirSync(`${PUBLIC_DIR}${rel.replace(/[^/]+$/, '')}`, { recursive: true });
      writeFileSync(`${PUBLIC_DIR}${rel}`, html);
      console.log(`wrote sites/gwh/public/${rel}`);
    }
  } else {
    console.log('usage: node tools/gwh-christmas.mjs build|validate');
    process.exit(2);
  }
}
