// 10 Dec 2026 (chat 2, L107 list): the email sign-up box and the discount-code pages of the 13 sites still said "Get deal
// updates", "The best deals from …", "Email me deals", "Sales and campaigns", "<retailer> sale", and every code card had a big
// "10% off your order" headline. Now the box says what the weekly email has ("Get our weekly email": product picks and
// retailer codes), the codes pages speak of campaigns, and a code's terms are the retailer's own, labelled as such in the
// card's normal text. The privacy and cookies pages name the form by its new name. These tests read every page of the 13
// sites that has these texts, with the real codes on several days, and the 143 dictionaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { offersIndexPage, retailerOffersPage, promoBarHtml } from '../../src/pages/offers.js';
import { infoPage, dealUpdatesPage } from '../../src/pages/info.js';
import { promoRetailers } from '../../src/lib/promos.js';
import { homePage } from '../../src/pages/home.js';
import { comparePage } from '../../src/pages/compare.js';
import { guidePage, guidesIndexPage, guideProductIds } from '../../src/pages/guides.js';
import { toString } from '../../src/lib/html.js';
import * as db from '../../src/db.js';

const CODES = ['agw', 'bgw', 'cgw', 'ggw', 'hgw', 'kgw', 'mgw', 'pgw', 'sgw', 'tgw', 'vgw', 'wgw', 'zgw'];
const LANGS = ['de-DE', 'el-GR', 'es-ES', 'fr-FR', 'it-IT', 'nl-NL', 'pl-PL', 'pt-PT', 'ro-RO', 'ru-RU', 'sq-AL'];
const DAYS = ['2026-11-20', '2026-12-02', '2026-12-10', '2026-12-20'].map(d => Date.parse(`${d}T12:00:00Z`));
const sites = {};
for (const c of CODES) sites[c] = (await import(`../../sites/${c}/site.config.js`)).default;
const html = x => String((x && x.body) || x);
const text = s => s.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const main = s => (s.match(/<main[\s\S]*?<\/main>/) || [s])[0];
// The words of the L107 list in what a visitor reads (the box, the codes pages).
const L107 = /\b(deals?|best|sales?|save|saving|shop)\b/i;

test('the sign-up box of the 13 sites: "Get our weekly email", what the email has, "Sign up"; no deal, best, sale, save or shop word', () => {
  for (const c of CODES) {
    const site = { ...sites[c], dealUpdates: true, dealTurnstileKey: '0x4AAAAAAAtest_sitekey-01' };
    const page = html(infoPage(site, '/about/'));
    const box = (page.match(/<section class="deal-updates"[\s\S]*?<\/section>/) || [''])[0];
    assert.ok(box, `${c}: the box`);
    assert.match(box, /<h2 id="deal-updates-h">Get our weekly email<\/h2>/, c);
    assert.ok(box.includes('data-i18n="Product picks and retailer codes from {0} and the other Gear Worlds, about once a week. Free, and you can unsubscribe any time." data-i18n-0="'), c);
    assert.ok(text(box).includes(`Product picks and retailer codes from ${site.name.replace(/'/g, '&#39;')} and the other Gear Worlds`) || text(box).includes(`Product picks and retailer codes from ${site.name} and the other Gear Worlds`), c);
    assert.match(box, /required> Send me the weekly Gear World email\. <a href="\/privacy\/">/, c);
    assert.match(box, /<button type="submit">Sign up<\/button>/, c);
    assert.ok(!L107.test(text(box)), `${c}: ${text(box)}`);
    // The privacy and cookies pages call the form by the name it has, and the answer page too.
    const privacy = html(infoPage(site, '/privacy/'));
    const cookies = html(infoPage(site, '/cookies/'));
    for (const p of [privacy, cookies]) assert.ok(!/Get deal updates|Deal updates|deal and new-site/.test(text(main(p))), c);
    assert.match(privacy, /<strong>Weekly email\.<\/strong> If you sign up with the "Get our weekly email" form/, c);
    assert.match(privacy, /We use it only to send the weekly email and emails about new Gear World sites \(consent\)\./, c);
    assert.match(privacy, /Weekly email: until you unsubscribe\./, c);
    assert.match(cookies, /If you use the (&quot;|")Get our weekly email(&quot;|") form, Cloudflare Turnstile checks that you are a person\./, c);
    const updated = (privacy.match(/Last updated: (\d{1,2}) December 2026/) || [])[1];
    assert.ok(Number(updated) >= 10, `${c}: the legal pages carry the day of this change (10 Dec 2026, or the later day it goes live)`);
    const answer = html(dealUpdatesPage(site, true, 'Thanks. You are signed up for the weekly email. Every email has an unsubscribe link.'));
    assert.match(answer, /<title>Weekly email \| /, c);
    assert.ok(!L107.test(text(main(answer))), c);
  }
  // The texts the Worker and the site script send are the new ones.
  const engine = readFileSync('src/engine.js', 'utf8');
  assert.match(engine, /const thanks = 'Thanks\. You are signed up for the weekly email\. Every email has an unsubscribe link\.';/);
  assert.match(engine, /'Tick the box to agree to receive the weekly email\.'/);
  const js = readFileSync('sites/tgw/public/assets/site.js', 'utf8');
  assert.ok(!/t\('[^']*\b(deals?|best)\b/i.test(js), 'no deal or best word in a text of the site script');
  for (const c of CODES) assert.equal(readFileSync(`sites/${c}/public/assets/site.js`, 'utf8'), js, `${c}: the same site.js`);
});

test('the codes pages of the 13 sites (real codes, four days): campaigns, never "sale"; a code\'s terms only as the retailer\'s, in normal text', () => {
  let cards = 0;
  for (const c of CODES) {
    const site = sites[c];
    for (const at of DAYS) {
      const pages = [html(offersIndexPage(site, at)), ...promoRetailers(site, at).map(r => html(retailerOffersPage(site, r.slug, at)))];
      for (const page of pages) {
        const body = main(page);
        assert.ok(!L107.test(text(body)), `${c} ${new Date(at).toISOString().slice(0, 10)}: ${(text(body).match(L107) || [])[0]}`);
        // "off" only in the terms line of a code or coupon, right after "Terms set by <retailer>:".
        const lines = [...body.matchAll(/<p class="promo-offer">([\s\S]*?)<\/p>/g)].map(m => m[1]);
        for (const l of lines) {
          if (/ off /.test(text(l))) {
            assert.match(l, /^<span class="promo-terms-label"><span data-i18n="Terms set by \{0\}:" data-i18n-0="[^"]+" data-i18n-keep="0">Terms set by <span translate="no">[^<]+<\/span>:<\/span><\/span> /, `${c}: ${l}`);
            cards++;
          }
        }
        const outside = body.replace(/<p class="promo-offer">[\s\S]*?<\/p>/g, '');
        assert.ok(!/\d+% off|£\d+ off/.test(text(outside)), `${c}: an amount off outside a terms line`);
        const desc = (page.match(/<meta name="description" content="([^"]*)">/) || ['', ''])[1];
        assert.ok(!/% off|£\d+ off|\bsales?\b|\bdeals?\b|\bbest\b/i.test(desc), `${c}: ${desc}`);
      }
    }
  }
  assert.ok(cards > 20, `the real codes were read (${cards} terms lines)`);
  // The terms line is the card's normal text, not a headline (13 site.css).
  for (const c of CODES) {
    const css = readFileSync(`sites/${c}/public/assets/site.css`, 'utf8');
    assert.match(css, /\n\.promo-offer \{ margin: 0 0 6px; color: var\(--text\); font-size: \.95rem; \}\n\.promo-terms-label \{ color: var\(--text-2\); \}\n/, c);
    // A version of 10 Dec 2026 or later (another change of the same day may give its own name: one per paste, L31).
    const v = sites[c].assetVersion;
    assert.ok(/^\d{4}-\d{2}-\d{2}-/.test(v) && v.slice(0, 10) >= '2026-12-10' && v.includes(`-${c}-`), `${c}: browsers load the new dictionaries and CSS (L31): ${v}`);
  }
});

test('the 143 dictionaries: the new texts in every language, without the old deal, best or sale words; the old keys are gone', () => {
  const NEW = ['Get our weekly email', 'Product picks and retailer codes from {0} and the other Gear Worlds, about once a week. Free, and you can unsubscribe any time.',
    'Send me the weekly Gear World email.', 'Thanks. You are signed up for the weekly email. Every email has an unsubscribe link.',
    'Tick the box to agree to receive the weekly email.', "Get our weekly email: product picks and the retailers' codes.", 'Weekly email.',
    'Click records: up to 26 months. Weekly email: until you unsubscribe. Abuse protection: up to one hour.', 'Retailer campaigns', 'Campaign by {0}', 'Terms set by {0}:',
    'Codes and campaigns that retailers publish through their affiliate programmes. Every code has an end date and is removed when it ends.',
    'Codes and campaigns that {0} publishes through its affiliate programme. Every code has an end date and is removed when it ends.',
    'See codes and campaigns'];
  // "Deals", "offers", "the best", "sale" as the dictionaries used to say them (the old translations of these texts). Russian
  // "акция" and Dutch "actie" are a shop's sale or promotion, like German "Aktion" (11 Dec 2026: "Кампания", "Campagne").
  const OLD_WORDS = /deal|angebot|aktion|προσφορ|καλύτερ|εκπτώσ|ofert|rebaj|bons plans|soldes|offert|saldi|uitverkoop|okazj|wyprzeda|promoç|saldos|reduceri|скидк|распрод|лучш|ulje|акци|\bacties?\b/i;
  const ph = s => (String(s).match(/\{\d+\}/g) || []).sort().join(',');
  let files = 0;
  for (const c of CODES) {
    assert.deepEqual(readdirSync(`sites/${c}/public/assets/i18n`).map(f => f.replace('.json', '')).sort(), LANGS, c);
    for (const lang of LANGS) {
      const d = JSON.parse(readFileSync(`sites/${c}/public/assets/i18n/${lang}.json`, 'utf8'));
      for (const k of NEW) {
        assert.ok(d[k] && d[k].trim() && d[k] !== k, `${c}/${lang}: "${k}"`);
        assert.equal(ph(d[k]), ph(k), `${c}/${lang}: placeholders of "${k}"`);
        assert.ok(!OLD_WORDS.test(d[k]), `${c}/${lang}: "${k}" => "${d[k]}"`);
      }
      // The form's name is the same in the box's heading and in the privacy and cookies texts.
      const form = d['Get our weekly email'];
      for (const k of Object.keys(d).filter(x => x.includes('"Get our weekly email" form'))) assert.ok(d[k].includes(form), `${c}/${lang}: "${k}" names the form "${form}"`);
      for (const k of Object.keys(d)) assert.ok(!/Get deal updates|^Deal updates|The best deals|Email me deals|deal emails|^Sales and campaigns$|^\{0\} sale$|^Codes and sales that|prices we've checked/.test(k), `${c}/${lang}: old key "${k}"`);
      files++;
    }
  }
  assert.equal(files, 143);
});

// 11 Dec 2026 (chat 1, L107 list): the words still live on the 13 sites. The hero and the home page's meta description said
// "Find the deal", the home page's second step "Compare the deal", the compare page "Our pick · Best value" (a claim we cannot
// prove: the page says why it picks, in words), the Women's guide "Best perfume gift sets for her" and "today's lowest
// price", the guides "the facts the shops list", and the top bar "<retailer>: 10% off with code X". Russian and Dutch said
// "Акция"/"Actie" (a shop's sale) for a retailer's campaign. URLs and slugs stay as they are.
const dict = (c, lang) => JSON.parse(readFileSync(`sites/${c}/public/assets/i18n/${lang}.json`, 'utf8'));
// The sale and claim words of the 11 languages (deal, offer, bargain, best, lowest, campaign-as-sale), for the fixed texts.
const SALES = /\bdeals?\b|\bbest\b|lowest|angebot|aktion|προσφορ|καλύτερ|χαμηλότερ|ofert|offert|\boffre\b|bonne affaire|aanbied|\bbeste\b|okazj|najlepsz|najniższ|melhor|mejor|meilleur|miglior|niedrigst|laagste|cel mai bun|cel mai mic|më e mirë|më i ulët|акци|предложени|лучш|низк|\bacties?\b/i;

test('the hero, the home page and its description of the 13 sites: "Find the product", "Compare prices"; never "deal" (English and 11 languages)', () => {
  for (const c of CODES) {
    const site = sites[c];
    assert.ok(site.heroText.endsWith(' Find the product, then buy direct from the retailer.'), `${c}: ${site.heroText}`);
    assert.ok(site.homeDescription.endsWith(' Independent price comparison: find the product, then buy direct.'), `${c}: ${site.homeDescription}`);
    for (const t of [site.heroText, site.homeDescription, site.heroTitle]) assert.ok(!L107.test(t), `${c}: ${t}`);
    const home = html(homePage(site, { deals: [], newest: [], retailers: [], categoryCounts: {}, totalProducts: 0, lastUpdated: null }));
    assert.ok(home.includes('Find the product, then buy direct from the retailer.</p>'), c);
    assert.match(home, /<li><h3>Find the product<\/h3>[\s\S]*?<li><h3>Compare prices<\/h3><p>Filter by brand, price and stock\./, c);
    assert.ok(!/Compare the deal|Find the deal|find the deal/.test(home), c);
    assert.ok(!L107.test(text(main(home))), `${c}: ${(text(main(home)).match(L107) || [])[0]}`);
    // Greek, word for word; every language without a sale or claim word.
    const el = dict(c, 'el-GR');
    assert.ok(el[site.heroText].endsWith(' Βρείτε το προϊόν και αγοράστε απευθείας από το κατάστημα.'), `${c}: ${el[site.heroText]}`);
    assert.equal(el['Compare prices'], 'Συγκρίνετε τις τιμές', c);
    for (const lang of LANGS) {
      const d = dict(c, lang);
      for (const k of [site.heroText, 'Compare prices']) {
        assert.ok(d[k] && d[k] !== k, `${c}/${lang}: "${k}"`);
        assert.ok(!SALES.test(d[k]), `${c}/${lang}: "${k}" => "${d[k]}" (${(d[k].match(SALES) || [])[0]})`);
      }
      assert.ok(!Object.keys(d).some(k => /Find the deal|^Compare the deal$/.test(k)), `${c}/${lang}: old key`);
    }
  }
});

test('the compare page of the 13 sites: "Our pick" with the reason in words, never "Best value"', () => {
  for (const c of CODES) {
    const site = sites[c];
    const cat = site.categories[0].slug;
    const prod = (id, price) => ({ id, product_name: `P ${id}`, product_slug: `p-${id}`, retailer: 'Tooled Up', brand: 'B', category_slug: cat, price, currency: site.currency || 'GBP',
      image_url: 'https://img.example/x.jpg', in_stock: 1, last_seen_at: '2026-12-10 10:00:00', item_condition: 'new', gtin: '' });
    const page = html(comparePage(site, [prod(1, 20), prod(2, 30)], [1, 2]));
    assert.ok(page.includes('<span class="pick-badge">Our pick</span>'), c);
    assert.ok(page.includes('<p class="pick-label">Our pick</p>'), c);
    assert.ok(page.includes('cheaper than the next in-stock product you picked.'), `${c}: the reason, in words`);
    assert.ok(!/Best value|\bbest\b|\bvalue\b/i.test(text(main(page))), c);
    assert.equal(dict(c, 'el-GR')['Our pick'], 'Η επιλογή μας', c);
    for (const lang of LANGS) {
      const d = dict(c, lang);
      assert.ok(d['Our pick'] && !SALES.test(d['Our pick']) && !d['Our pick'].includes('·'), `${c}/${lang}: ${d['Our pick']}`);
      assert.ok(!('Our pick · Best value' in d), `${c}/${lang}: old key`);
    }
  }
});

test('the guides (Car, Construction, Women\'s): retailers, not shops; the Women\'s guide without "Best" or "today\'s lowest price", same address', async () => {
  const strings = (o, out = []) => { if (typeof o === 'string') out.push(o); else if (o && typeof o === 'object') for (const v of Object.values(o)) strings(v, out); return out; };
  for (const c of ['agw', 'cgw', 'wgw']) {
    const site = sites[c];
    const idx = html(guidesIndexPage(site));
    assert.ok(idx.includes('<p>Our guides compare a few products on the facts the retailers list and on the prices we compare. We do not test products and we do not score them.</p>'), c);
    assert.match(idx, /<meta name="description" content="Buying guides from [^"]+: products compared on the facts the retailers list and on price\.">/, c);
    assert.ok(!/\bshops?\b/i.test(text(main(idx))), c);
    // Every word of the guides: no shop, deal, best or lowest price (the slugs are addresses, not words).
    for (const g of site.guides) {
      for (const w of strings({ ...g, slug: '' })) assert.ok(!/\bshops?\b|\bdeals?\b|\bbest\b|lowest price|today's lowest/i.test(w), `${c}: "${w.slice(0, 90)}"`);
    }
    const el = dict(c, 'el-GR');
    assert.equal(el['Our guides compare a few products on the facts the retailers list and on the prices we compare. We do not test products and we do not score them.'],
      'Οι οδηγοί μας συγκρίνουν λίγα προϊόντα με βάση τα στοιχεία που δίνουν τα καταστήματα και τις τιμές που συγκρίνουμε. Δεν δοκιμάζουμε προϊόντα και δεν τα βαθμολογούμε.', c);
    for (const lang of LANGS) {
      const d = dict(c, lang);
      for (const w of new Set(strings(site.guides.map(g => ({ ...g, slug: '', written: '', prices: {} }))))) {
        if (!/\bretailers?\b/.test(w)) continue;
        assert.ok(d[w] && d[w] !== w, `${c}/${lang}: "${w.slice(0, 60)}"`);
      }
      assert.ok(!Object.keys(d).some(k => /the facts the shops list|as the shop lists|different shops|one shop only|the shops do not list|Best perfume|today's lowest/.test(k)), `${c}/${lang}: an old key`);
    }
  }
  // The Women's guide: same address, new title and lead, in English and Greek.
  const wgw = sites.wgw;
  const g = wgw.guides[0];
  assert.equal(g.slug, 'perfume-gift-sets-under-30');
  assert.equal(g.title, 'Perfume gift sets for her');
  assert.equal(g.lead[0], 'The table below works out the price per ml of each set from the smaller price in its row. If you would rather give one named bottle, look at the Ghost Sweetheart 30 ml Eau de Parfum gift set.');
  const products = guideProductIds(g).map(id => ({ id, product_name: `P ${id}`, product_slug: `p-${id}`, retailer: 'Bazta', price: g.prices[id], currency: 'GBP', image_url: 'https://img.example/x.jpg', in_stock: 1, last_seen_at: '2026-12-10 10:00:00' }));
  db.useLayout(wgw);
  const page = html(guidePage(wgw, g, products));
  assert.match(page, /<title>Perfume gift sets for her \| /);
  assert.match(page, /<link rel="canonical" href="https:\/\/[^"]+\/guides\/perfume-gift-sets-under-30\/">/);
  assert.ok(!/\bbest\b|lowest|\bshops?\b|\bdeals?\b/i.test(text(main(page))), (text(main(page)).match(/\bbest\b|lowest|\bshops?\b|\bdeals?\b/i) || [])[0]);
  const el = dict('wgw', 'el-GR');
  assert.equal(el['Perfume gift sets for her'], 'Σετ δώρου με άρωμα για εκείνη');
  assert.equal(el[g.lead[0]], 'Ο πίνακας πιο κάτω υπολογίζει την τιμή ανά ml κάθε σετ από τη μικρότερη τιμή της γραμμής του. Αν προτιμάτε να χαρίσετε ένα συγκεκριμένο μπουκάλι, δείτε το σετ δώρου Ghost Sweetheart 30 ml Eau de Parfum.');
  for (const lang of LANGS) {
    const d = dict('wgw', lang);
    for (const k of ['Perfume gift sets for her', g.lead[0]]) assert.ok(d[k] && d[k] !== k && !SALES.test(d[k]), `wgw/${lang}: "${k}" => "${d[k]}" (${((d[k] || '').match(SALES) || [])[0]})`);
  }
});

test('the top bar of the 13 sites: a code\'s terms only after "Terms set by <retailer>:", the code apart; never "<retailer>: 10% off with code X"', () => {
  const day = n => new Date(Date.parse('2026-12-11T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const at = Date.parse('2026-12-11T12:00:00Z');
  const base = { retailer: 'Joybuy', slug: 'joybuy', awinMid: 123932, currency: 'GBP', url: 'https://www.joybuy.co.uk/', start: day(-1), end: day(3), source: 'test' };
  const cases = [
    [{ id: 't-min', kind: 'code', code: 'TESTMIN', off: 4, minSpend: 20, bar: '🎁' }, '{0} off when you spend {1}', '£4 off when you spend £20', 'TESTMIN'],
    [{ id: 't-pct', kind: 'code', code: 'TESTPCT', pct: 10, minSpend: 0, bar: '🎁' }, '{0} off your order', '10% off your order', 'TESTPCT'],
    [{ id: 't-cpn', kind: 'coupon', off: 15, minSpend: 99, bar: '🎁' }, '{0} off when you spend {1}', '£15 off when you spend £99', '']
  ];
  for (const c of CODES) {
    for (const [p, key, words, code] of cases) {
      const site = { ...sites[c], promos: [{ ...base, sites: [sites[c].code], ...p }], promoView: null };
      const bar = toString(promoBarHtml(site, at));
      assert.ok(bar.includes(`<span data-i18n="Terms set by {0}:" data-i18n-0="Joybuy" data-i18n-keep="0">Terms set by <span translate="no">Joybuy</span>:</span> <span data-i18n="${key}"`), `${c} ${p.id}: ${bar}`);
      const flat = bar.replace(/<[^>]+>/g, '').replace(/&rarr;/g, '→').replace(/\s+/g, ' ');
      assert.ok(flat.includes(`Terms set by Joybuy: ${words}${code ? ` · Code ${code}` : ''} All codes →`), `${c} ${p.id}: ${flat}`);
      if (code) assert.ok(bar.includes(`<span class="promo-bar-code">· <span data-i18n="Code">Code</span> <strong translate="no">${code}</strong></span>`), `${c} ${p.id}`);
      else assert.ok(!bar.includes('promo-bar-code'), `${c} ${p.id}: a coupon has no code`);
      // No "%" or amount outside the terms, and never "with code".
      assert.ok(!/with code|Joybuy<\/span>: /.test(bar), `${c} ${p.id}`);
      const outside = flat.replace(`Terms set by Joybuy: ${words}`, '');
      assert.ok(!/%|£\d/.test(outside), `${c} ${p.id}: ${outside}`);
    }
    // The bar's words in every language: the card's own texts; the three old bar texts are gone from the dictionaries.
    for (const lang of LANGS) {
      const d = dict(c, lang);
      for (const k of ['Terms set by {0}:', 'Code', '{0} off when you spend {1}', '{0} off your order', 'All codes']) assert.ok(d[k] && d[k].trim(), `${c}/${lang}: "${k}"`);
      for (const k of ['{0}: {1} off {2}+ with code {3}', '{0}: {1} off with code {2}', '{0}: {1} off when you spend {2}']) assert.ok(!(k in d), `${c}/${lang}: old bar text "${k}"`);
    }
    assert.equal(dict(c, 'el-GR')['Terms set by {0}:'], 'Όροι του {0}:', c);
    assert.equal(dict(c, 'el-GR')['Code'], 'Κωδικός', c);
  }
});

test('Russian, Dutch and German: a retailer\'s campaign is "Кампания" / "Campagne" / "Kampagne", never "Акция" / "Actie" / "Aktion" (a sale), in all 13 sites', () => {
  const RU = { 'Campaign by {0}': 'Кампания {0}', 'Retailer campaigns': 'Кампании магазинов', 'See codes and campaigns': 'Смотреть коды и кампании',
    'Codes and campaigns that retailers publish through their affiliate programmes. Every code has an end date and is removed when it ends.': 'Коды и кампании, которые магазины публикуют в своих аффилиатных программах. У каждого кода есть дата окончания, после неё он удаляется.',
    'Codes and campaigns that {0} publishes through its affiliate programme. Every code has an end date and is removed when it ends.': 'Коды и кампании, которые {0} публикует в своей аффилиатной программе. У каждого кода есть дата окончания, после неё он удаляется.' };
  const NL = { 'Campaign by {0}': 'Campagne van {0}', 'Retailer campaigns': 'Campagnes van winkels', 'See codes and campaigns': 'Bekijk codes en campagnes',
    'Codes and campaigns that retailers publish through their affiliate programmes. Every code has an end date and is removed when it ends.': "Codes en campagnes die winkels via hun affiliateprogramma's publiceren. Elke code heeft een einddatum en verdwijnt daarna.",
    'Codes and campaigns that {0} publishes through its affiliate programme. Every code has an end date and is removed when it ends.': 'Codes en campagnes die {0} via zijn affiliateprogramma publiceert. Elke code heeft een einddatum en verdwijnt daarna.' };
  for (const c of CODES) {
    const ru = dict(c, 'ru-RU');
    const nl = dict(c, 'nl-NL');
    const de = dict(c, 'de-DE');
    for (const [k, v] of Object.entries(RU)) assert.equal(ru[k], v, `${c}/ru-RU: ${k}`);
    for (const [k, v] of Object.entries(NL)) assert.equal(nl[k], v, `${c}/nl-NL: ${k}`);
    assert.equal(de['See codes and campaigns'], 'Codes und Kampagnen ansehen', c);
    // Nowhere in these dictionaries ("actieve", active, is another word).
    for (const [k, v] of Object.entries(ru)) assert.ok(!/акци/i.test(v), `${c}/ru-RU: "${k}" => "${v}"`);
    for (const [k, v] of Object.entries(nl)) assert.ok(!/\bacties?\b/i.test(v), `${c}/nl-NL: "${k}" => "${v}"`);
    for (const [k, v] of Object.entries(de)) assert.ok(!/aktion/i.test(v), `${c}/de-DE: "${k}" => "${v}"`);
  }
});
