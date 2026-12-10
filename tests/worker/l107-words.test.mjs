// 10 Dec 2026 (chat 2, L107 list): the email sign-up box and the discount-code pages of the 13 sites still said "Get deal
// updates", "The best deals from …", "Email me deals", "Sales and campaigns", "<retailer> sale", and every code card had a big
// "10% off your order" headline. Now the box says what the weekly email has ("Get our weekly email": product picks and
// retailer codes), the codes pages speak of campaigns, and a code's terms are the retailer's own, labelled as such in the
// card's normal text. The privacy and cookies pages name the form by its new name. These tests read every page of the 13
// sites that has these texts, with the real codes on several days, and the 143 dictionaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { offersIndexPage, retailerOffersPage } from '../../src/pages/offers.js';
import { infoPage, dealUpdatesPage } from '../../src/pages/info.js';
import { promoRetailers } from '../../src/lib/promos.js';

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
    'Codes and campaigns that {0} publishes through its affiliate programme. Every code has an end date and is removed when it ends.'];
  // "Deals", "offers", "the best", "sale" as the dictionaries used to say them (the old translations of these texts).
  const OLD_WORDS = /deal|angebot|aktion|προσφορ|καλύτερ|εκπτώσ|ofert|rebaj|bons plans|soldes|offert|saldi|uitverkoop|okazj|wyprzeda|promoç|saldos|reduceri|скидк|распрод|лучш|ulje/i;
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
