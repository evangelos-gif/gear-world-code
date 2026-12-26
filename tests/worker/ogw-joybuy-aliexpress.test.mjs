// Owner, 9 Dec 2026 («Kane to kai sto Amazon Kai eBay Kai joybay», «Kai AliExpress», «Ola pou ehoun tehnologia»): every
// gift idea marked `tech: true` gets, after the eBay button, «See prices on Joybuy» and «See prices on AliExpress»: a
// search on the store's own site (joybuy.co.uk/s?k=, aliexpress.com/w/wholesale-<words>.html, checked on 10 Dec 2026)
// as an Awin deep link (cread.php with our publisher ID, the advertiser ID, clickref ogw-<page>, ued = the search), only
// for UK visitors (the stores' deliversTo) and only under the AMAZON_LINKS switch, like eBay (L289): on = the Awin link,
// preview = the plain search, off = none. Text only, rel sponsored, never /out/ or /go/. The test works for any guide
// and any idea with `tech: true`. Fake fetch, a fixed day, never the network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import site from '../../sites/ogw/site.config.js';
import { createGuidesWorker, awinSearchUrl, awinSearchHere, AWIN_SEARCH_KEYS, JOYBUY_SEARCH, ALIEXPRESS_SEARCH } from '../../src/marketplace-guides.js';
import { AWIN_PUBLISHER_ID } from '../../promos/promos.js';
import dictionaries from '../../sites/ogw/i18n.js';

const LIVE = 'https://megastoresgearworld.com';
const NOW = Date.parse('2026-12-10T14:00:00Z');
const ON = { AMAZON_LINKS: 'on' };
const PRE = { AMAZON_LINKS: 'preview' };
const BROWSER = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const STORES = {
  joybuy: { mid: '123932', label: 'See prices on Joybuy', search: q => { const u = new URL('https://www.joybuy.co.uk/s'); u.searchParams.set('k', q); return u.toString(); } },
  aliexpress: { mid: '7035', label: 'See prices on AliExpress', search: q => `https://www.aliexpress.com/w/wholesale-${q.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}.html` }
};

function fakeFetch() {
  return async () => new Response(JSON.stringify({ ok: true, products: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
async function get(path, { cc = 'GB', env = ON, s = site } = {}) {
  const w = createGuidesWorker(s, { fetch: fakeFetch(), cache: null, now: () => NOW });
  const req = new Request(LIVE + path, { headers: { 'user-agent': BROWSER } });
  if (cc) Object.defineProperty(req, 'cf', { value: { country: cc } });
  const r = await w.fetch(req, env);
  return { r, text: await r.text() };
}
const unamp = s => s.replace(/&amp;/g, '&');
// The Joybuy or AliExpress buttons of a piece of a page: [whole tag, href].
const buttons = (text, key) => [...text.matchAll(new RegExp(`<a class="btn btn-market btn-${key}" href="([^"]*)"[^>]*>([^<]*)</a>`, 'g'))]
  .map(m => ({ tag: m[0], href: unamp(m[1]), label: m[2] }));
// The ideas of a guide page, in order: the HTML of each <li class="idea">.
const ideaBlocks = text => text.split('<li class="idea">').slice(1).map(b => b.split('</li>')[0]);
const techIdeas = g => g.ideas.filter(i => i.tech === true);

test('Joybuy/AliExpress: the config has our public Awin publisher ID, the two advertisers and their UK stores', () => {
  assert.equal(site.awinPublisherId, AWIN_PUBLISHER_ID);
  assert.equal(site.awinPublisherId, 3057233);
  assert.deepEqual(site.awinSearch, { joybuy: { store: 'joybuy', awinmid: 123932 }, aliexpress: { store: 'aliexpress-uk', awinmid: 7035 } });
  assert.deepEqual(AWIN_SEARCH_KEYS, ['joybuy', 'aliexpress'], 'after eBay: Joybuy, then AliExpress');
  assert.ok(JOYBUY_SEARCH && ALIEXPRESS_SEARCH, 'both search pages were checked, so both are on');
  for (const key of AWIN_SEARCH_KEYS) {
    const store = site.stores.find(s => s.slug === site.awinSearch[key].store);
    assert.deepEqual(store.deliversTo, ['GB'], key);
    assert.ok(awinSearchHere(site, key, 'GB'), key);
    for (const cc of ['GR', 'CY', 'DE', 'US', 'NL', 'IE', 'PL', 'XX']) assert.ok(!awinSearchHere(site, key, cc), `${key} ${cc}`);
    const without = { ...site, stores: site.stores.filter(s => s.slug !== site.awinSearch[key].store) };
    assert.ok(!awinSearchHere(without, key, 'GB'), `${key}: no store listed, no button`);
  }
  assert.ok(!awinSearchHere(site, 'temu', 'GB'), 'only the known stores');
});

test('Joybuy/AliExpress: the tech ideas are marked, the others are not', () => {
  const byName = (slug, name) => site.guides.find(g => g.slug === slug).ideas.find(i => i.name === name);
  for (const slug of ['tech-gift-ideas']) {
    const g = site.guides.find(x => x.slug === slug);
    assert.ok(g.ideas.length && g.ideas.every(i => i.tech === true), slug);
  }
  // Gamers: the electronic ideas only. Never a gift card (digital codes from third-party sellers on AliExpress are the
  // kind of CD-key sellers we never show), never a chair or a mouse mat (not electronic, site.config.js "tech: true").
  const gamers = site.guides.find(x => x.slug === 'gift-ideas-for-gamers');
  for (const i of gamers.ideas) {
    const notTech = ['Gift card for their platform', 'Gaming chair', 'Large mouse mat'].includes(i.name);
    assert.equal(i.tech === true, !notTech, `gift-ideas-for-gamers: ${i.name}`);
  }
  for (const [slug, name] of [['christmas-gift-ideas-for-him', 'Wireless earbuds'], ['christmas-gift-ideas-for-her', 'Fitness tracker'],
    ['christmas-gift-ideas-for-kids', 'Kids headphones'], ['gift-ideas-for-drivers', 'Dash cam'], ['travel-gift-ideas', 'Power bank'],
    ['home-and-kitchen-gift-ideas', 'Air fryer'], ['stocking-filler-ideas', 'Keyring torch'], ['gift-ideas-for-bikers-and-scooter-riders', 'Helmet intercom']]) {
    assert.equal(byName(slug, name).tech, true, `${slug}: ${name}`);
  }
  for (const [slug, name] of [['christmas-gift-ideas-for-him', 'Leather wallet'], ['christmas-gift-ideas-for-her', 'Pyjama set'],
    ['christmas-gift-ideas-for-kids', 'Soft toy'], ['gift-ideas-for-pet-lovers', 'Cat tree'], ['garden-gift-ideas', 'Bypass secateurs']]) {
    assert.ok(!('tech' in byName(slug, name)), `${slug}: ${name}`);
  }
  for (const g of site.guides) for (const i of g.ideas) assert.ok(!('tech' in i) || i.tech === true, `${g.slug}: ${i.name}: tech is true or absent`);
});

test('Joybuy/AliExpress: awinSearchUrl is an Awin deep link with "on", the plain search with "preview", nothing with "off"', () => {
  for (const key of AWIN_SEARCH_KEYS) {
    const st = STORES[key];
    const on = new URL(awinSearchUrl(site, key, 'wireless earbuds', 'on', 'ogw-guides-x'));
    assert.equal(on.origin + on.pathname, 'https://www.awin1.com/cread.php', key);
    assert.deepEqual(Object.fromEntries(on.searchParams), { awinmid: st.mid, awinaffid: '3057233', clickref: 'ogw-guides-x', ued: st.search('wireless earbuds') }, key);
    assert.equal(awinSearchUrl(site, key, 'wireless earbuds', 'preview', 'ogw-guides-x'), st.search('wireless earbuds'), `${key}: the test Worker carries nothing of ours`);
    assert.equal(awinSearchUrl(site, key, 'wireless earbuds', 'off'), '', key);
    assert.equal(awinSearchUrl(site, key, 'wireless earbuds', 'yes'), '', key);
    assert.equal(awinSearchUrl(site, key, '   ', 'on'), '', `${key}: no words, no link`);
    assert.equal(awinSearchUrl({ ...site, awinPublisherId: 0 }, key, 'x', 'on'), '', `${key}: never without our publisher ID`);
    assert.equal(awinSearchUrl({ ...site, awinSearch: { ...site.awinSearch, [key]: { ...site.awinSearch[key], awinmid: '' } } }, key, 'x', 'on'), '', `${key}: never without the advertiser ID`);
    assert.equal(awinSearchUrl({ ...site, awinSearch: {} }, key, 'x', 'on'), '', key);
    const long = new URL(awinSearchUrl(site, key, 'x', 'on', `ogw-${'a'.repeat(200)}&x=1`));
    assert.ok(long.searchParams.get('clickref').length <= 50 && /^[a-z0-9-]+$/.test(long.searchParams.get('clickref')), `${key}: a clean clickref`);
  }
  assert.equal(awinSearchUrl(site, 'temu', 'x', 'on'), '', 'only the known stores');
  // The words as each store writes them.
  assert.equal(new URL(awinSearchUrl(site, 'joybuy', 'power bank 10000mah usb c', 'preview')).searchParams.get('k'), 'power bank 10000mah usb c');
  assert.equal(awinSearchUrl(site, 'aliexpress', 'power bank 10000mah usb c', 'preview'), 'https://www.aliexpress.com/w/wholesale-power-bank-10000mah-usb-c.html');
  assert.equal(awinSearchUrl(site, 'aliexpress', 'e-reader', 'preview'), 'https://www.aliexpress.com/w/wholesale-e-reader.html');
  assert.equal(awinSearchUrl(site, 'aliexpress', 'Soft toy baby 0+', 'preview'), 'https://www.aliexpress.com/w/wholesale-soft-toy-baby-0.html');
  assert.equal(awinSearchUrl(site, 'aliexpress', '++', 'preview'), '', 'no words left, no link');
});

test('Joybuy/AliExpress: every UK guide has one Joybuy and one AliExpress button per tech idea, after eBay, none on the others', async () => {
  let tech = 0;
  for (const g of site.guides) {
    const { r, text } = await get(`/guides/${g.slug}/`);
    assert.equal(r.status, 200, g.slug);
    const blocks = ideaBlocks(text);
    assert.equal(blocks.length, g.ideas.length, g.slug);
    g.ideas.forEach((idea, n) => {
      const b = blocks[n];
      for (const key of AWIN_SEARCH_KEYS) {
        const st = STORES[key];
        const found = buttons(b, key);
        if (idea.tech !== true) { assert.equal(found.length, 0, `${g.slug}: ${idea.name}: no ${key}`); continue; }
        assert.equal(found.length, 1, `${g.slug}: ${idea.name}: one ${key}`);
        const [{ tag, href, label }] = found;
        const u = new URL(href);
        assert.equal(u.origin + u.pathname, 'https://www.awin1.com/cread.php');
        assert.equal(u.searchParams.get('awinmid'), st.mid);
        assert.equal(u.searchParams.get('awinaffid'), String(site.awinPublisherId));
        assert.equal(u.searchParams.get('clickref'), `ogw-guides-${g.slug}`.slice(0, 50));
        assert.equal(u.searchParams.get('ued'), st.search(idea.q));
        assert.equal(label, st.label, 'the button names the store before the click');
        assert.ok(/ rel="sponsored nofollow noopener" target="_blank"/.test(tag), tag);
      }
      if (idea.tech === true) {
        const ebay = b.indexOf('btn-ebay'), joy = b.indexOf('btn-joybuy'), ali = b.indexOf('btn-aliexpress'), gw = b.indexOf('btn-gw');
        assert.ok(b.indexOf('amazon.co.uk') >= 0 && ebay > 0 && ebay < joy && joy < ali && (gw < 0 || ali < gw), `${g.slug}: ${idea.name}: Amazon, eBay, Joybuy, AliExpress, then the Gear World site`);
        tech += 1;
      }
    });
    const ideas = text.slice(text.indexOf('<ol class="ideas">'), text.indexOf('</ol>', text.indexOf('<ol class="ideas">')));
    assert.ok(!/<img/i.test(ideas), `${g.slug}: text only, no logo`);
    assert.ok(!/href="[^"]*\/(out|go)\//.test(text), `${g.slug}: never /out/ or /go/`);
    if (techIdeas(g).length) assert.ok(/#ad/.test(text) && /may earn a commission/.test(text), `${g.slug}: the #ad line`);
  }
  assert.ok(tech >= 40, `${tech} tech ideas with the two buttons`);
});

test('Joybuy/AliExpress: none for Greece, Germany, the US or Cyprus, none with AMAZON_LINKS off; preview has the plain search', async () => {
  const g = site.guides.find(x => techIdeas(x).length && techIdeas(x).length < x.ideas.length) || site.guides.find(x => techIdeas(x).length);
  for (const cc of ['GR', 'DE', 'US', 'CY']) {
    const { text } = await get(`/guides/${g.slug}/`, { cc });
    for (const key of AWIN_SEARCH_KEYS) assert.equal(buttons(text, key).length, 0, `${cc} ${key}`);
    assert.ok(!text.includes('awin1.com'), cc);
  }
  const off = await get(`/guides/${g.slug}/`, { env: {} });
  for (const key of AWIN_SEARCH_KEYS) assert.equal(buttons(off.text, key).length, 0, `off ${key}`);
  assert.ok(!off.text.includes('awin1.com') && !/See prices on (Joybuy|AliExpress)/.test(off.text), 'off: no button at all');
  const pre = await get(`/guides/${g.slug}/`, { env: PRE });
  assert.ok(!pre.text.includes('awin1.com') && !pre.text.includes('awinmid'), 'preview: nothing of ours');
  for (const key of AWIN_SEARCH_KEYS) {
    const found = buttons(pre.text, key);
    assert.equal(found.length, techIdeas(g).length, `preview ${key}`);
    assert.deepEqual(found.map(b => b.href), techIdeas(g).map(i => STORES[key].search(i.q)), `preview ${key}: the plain search`);
  }
});

test('Joybuy/AliExpress: the search page has them on the tech ideas it finds, with clickref ogw-search', async () => {
  const { r, text } = await get('/search/?q=earbuds');
  assert.equal(r.status, 200);
  for (const key of AWIN_SEARCH_KEYS) {
    const found = buttons(text, key);
    assert.ok(found.length >= 1, key);
    for (const b of found) assert.equal(new URL(b.href).searchParams.get('clickref'), 'ogw-search', key);
  }
  const gr = await get('/search/?q=earbuds', { cc: 'GR' });
  for (const key of AWIN_SEARCH_KEYS) assert.equal(buttons(gr.text, key).length, 0, `GR ${key}`);
});

test('Joybuy/AliExpress: every dictionary has the two buttons, naming the store', () => {
  assert.equal(Object.keys(dictionaries).length, 11);
  for (const [lang, d] of Object.entries(dictionaries)) {
    assert.ok(typeof d['See prices on Joybuy'] === 'string' && d['See prices on Joybuy'].includes('Joybuy'), `${lang}: Joybuy`);
    assert.ok(typeof d['See prices on AliExpress'] === 'string' && d['See prices on AliExpress'].includes('AliExpress'), `${lang}: AliExpress`);
  }
  assert.equal(dictionaries['el-GR']['See prices on Joybuy'], 'Δείτε τιμές στο Joybuy');
  assert.equal(dictionaries['el-GR']['See prices on AliExpress'], 'Δείτε τιμές στο AliExpress');
});
