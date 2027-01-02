// L323 (GR · Manager's decision in the plan, rev 380, 15 Dec 2026): on gearworld.gr the 5 English Christmas gift guides
// (£ prices, 53 of their 58 products do not deliver to Greece) and /christmas-delivery/ (only Royal Mail's passed date for
// Greece) are gone: no link on the Greek home page, one Greek line without a link where the delivery link was, no guide
// buttons in the PC season card, and gearworld.gr/guides/... and /christmas-delivery/ send to the Greek home page #gifts
// (302). gearworldhub.com does not change, for the UK, for Google and for a visitor from Greece alike.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import hub, { GR_XMAS_LINE, GR_GIFTS_HOME, GR_NO_ENGLISH_PAGES, grGiftLinksOut, grRedirect } from '../../sites/gwh/worker.js';

const PUB = 'sites/gwh/public';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const fileFor = path => `${PUB}${path.endsWith('/') ? path + 'index.html' : path}`;
const ASSETS = {
  fetch: async req => {
    const f = fileFor(new URL(req.url).pathname);
    if (!existsSync(f)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    const type = f.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream';
    return new Response(readFileSync(f), { status: 200, headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: '"x"' } });
  }
};
const LIVE = { ASSETS };
const PREVIEW = { ASSETS, GWH_PREVIEW: '1' };
function req(url, { cc = 'GB', ua = BROWSER, headers = {}, method = 'GET' } = {}) {
  const r = new Request(url, { method, headers: { 'User-Agent': ua, ...headers } });
  Object.defineProperty(r, 'cf', { value: { country: cc } });
  return r;
}
async function ask(url, opts = {}, env = LIVE) {
  const r = await hub.fetch(req(url, opts), env, { waitUntil: p => p });
  return { r, text: r.status >= 300 && r.status < 400 ? '' : await r.text() };
}
const GUIDE_HREFS = /href="\/guides\/|href="\/christmas-delivery/g;
const GUIDE_PATHS = ['/guides/christmas-gifts-for-him/', '/guides/christmas-gifts-for-her/', '/guides/christmas-gifts-for-kids/',
  '/guides/christmas-gifts-for-diy-lovers/', '/guides/christmas-gifts-for-travellers/', '/guides/', '/guides',
  '/guides/christmas-gifts-for-him/index.html', '/christmas-delivery/', '/christmas-delivery', '/christmas-delivery/index.html'];

test('L323: the Greek home page of gearworld.gr has no link to the English guides or /christmas-delivery/, and the Greek line', async () => {
  for (const opts of [{ cc: 'GR' }, { cc: 'GR', ua: PHONE }, { cc: 'GB' }, { cc: 'US', ua: GOOGLEBOT }, { cc: 'CY' }]) {
    for (const path of ['/', '/index.html', '/?utm_source=instagram']) {
      const { r, text } = await ask('https://gearworld.gr' + path, opts);
      assert.equal(r.status, 200, path);
      assert.equal((text.match(GUIDE_HREFS) || []).length, 0, `no guide or delivery link on ${path} (${opts.cc})`);
      assert.equal(text.split(GR_XMAS_LINE).length - 1, 1, `the Greek line once on ${path} (${opts.cc})`);
      assert.ok(text.includes(`<p class="gwh2-guides gwh2-gr-xmas">${GR_XMAS_LINE}</p>`), 'the line has no link');
      assert.ok(text.includes('id="gifts"'), 'the gift finder stays, #gifts lands on it');
      assert.ok(text.includes('id="gwh2Who"') && text.includes('id="gwh2Budget"'), 'the Greek form «Για ποιον; Μέχρι πόσο;» stays');
      assert.ok(!/Christmas gift guides|last order dates|Christmas delivery:/i.test(text), 'no English lead of the removed lines');
    }
  }
});

test('L323: gearworld.gr/guides/... and /christmas-delivery/ go to the Greek home page #gifts (302), crawlers too', async () => {
  for (const path of GUIDE_PATHS) {
    for (const opts of [{ cc: 'GR' }, { cc: 'GB', ua: GOOGLEBOT }, { cc: 'GR', method: 'HEAD' }]) {
      const { r } = await ask('https://gearworld.gr' + path + (path.includes('?') ? '' : '?utm_source=viber'), opts);
      assert.equal(r.status, 302, `${path} ${opts.cc} ${opts.method || 'GET'}`);
      assert.equal(r.headers.get('Location'), 'https://gearworld.gr' + GR_GIFTS_HOME, path);
      assert.equal(r.headers.get('Cache-Control'), 'no-store', path);
    }
  }
  assert.equal(GR_GIFTS_HOME, '/#gifts');
  // www and http first go to https://gearworld.gr (301), as before; then the 302 above.
  const www = grRedirect(req('https://www.gearworld.gr/guides/christmas-gifts-for-him/'));
  assert.equal(www.status, 301);
  assert.equal(www.headers.get('Location'), 'https://gearworld.gr/guides/christmas-gifts-for-him/');
  // Only those two: other paths that start alike are not touched.
  for (const p of ['/guidesx/', '/christmas-deliveryx/', '/about/', '/stores/', '/my-list/']) assert.ok(!GR_NO_ENGLISH_PAGES.test(p), p);
});

test('L323: gearworldhub.com does not change: the 6 links on the home page and the pages themselves, for the UK and Greece', async () => {
  const file = readFileSync(`${PUB}/index.html`, 'utf8');
  assert.equal((file.match(GUIDE_HREFS) || []).length, 6, 'the file keeps the 5 guides and the delivery link');
  for (const opts of [{ cc: 'GB' }, { cc: 'GR' }, { cc: 'US', ua: GOOGLEBOT }]) {
    const { r, text } = await ask('https://gearworldhub.com/', opts);
    assert.equal(r.status, 200);
    assert.equal((text.match(GUIDE_HREFS) || []).length, 6, `gearworldhub.com keeps the 6 links (${opts.cc})`);
    assert.ok(!text.includes(GR_XMAS_LINE), opts.cc);
    for (const path of ['/guides/christmas-gifts-for-him/', '/christmas-delivery/']) {
      const page = await ask('https://gearworldhub.com' + path, opts);
      assert.equal(page.r.status, 200, `${path} (${opts.cc})`);
    }
  }
  for (const path of GUIDE_PATHS) assert.equal(grRedirect(req('https://gearworldhub.com' + path, { cc: 'GR' })), null, path);
});

test('L323: on the test address only with X-GW-Edition: gr, sent to its own home page; without it the guides open', async () => {
  const base = 'https://gear-world-hub-preview.example.workers.dev';
  const gr = await ask(base + '/guides/christmas-gifts-for-kids/', { headers: { 'X-GW-Edition': 'gr' } }, PREVIEW);
  assert.equal(gr.r.status, 302);
  assert.equal(gr.r.headers.get('Location'), base + '/#gifts');
  const xd = await ask(base + '/christmas-delivery/', { headers: { 'X-GW-Edition': 'gr' } }, PREVIEW);
  assert.equal(xd.r.status, 302);
  const home = await ask(base + '/', { headers: { 'X-GW-Edition': 'gr' } }, PREVIEW);
  assert.equal((home.text.match(GUIDE_HREFS) || []).length, 0);
  assert.ok(home.text.includes(GR_XMAS_LINE));
  const plain = await ask(base + '/guides/christmas-gifts-for-kids/', {}, PREVIEW);
  assert.notEqual(plain.r.status, 302, 'the Hub preview without the header keeps the guides');
  const live = await ask('https://gearworldhub.com/guides/christmas-gifts-for-kids/', { headers: { 'X-GW-Edition': 'gr' } }, LIVE);
  assert.equal(live.r.status, 200, 'the header does nothing on the live Hub');
});

test('L323: grGiftLinksOut replaces exactly the two paragraphs; the PC season card has no guide buttons on gearworld.gr', () => {
  const file = readFileSync(`${PUB}/index.html`, 'utf8');
  const out = grGiftLinksOut(file);
  assert.equal((out.match(GUIDE_HREFS) || []).length, 0);
  assert.equal(out.length < file.length, true);
  assert.ok(out.includes('data-gwh2="giftDesc"'), 'the text above stays');
  assert.equal(grGiftLinksOut(out), out, 'twice is the same as once');
  // The Greek line: Greek only, no English words of L107, no promise of delivery.
  assert.ok(!/[A-Za-z]/.test(GR_XMAS_LINE));
  assert.ok(!/εγγυ|σίγουρα|σίγουρη/i.test(GR_XMAS_LINE));
  const js = readFileSync(`${PUB}/hub-v2.js`, 'utf8');
  assert.match(js, /const guideButtons = \(\) => \{\n\s+try \{ return document\.documentElement\.getAttribute\("data-gw-edition"\) !== "gr"; \} catch \(_\) \{ return true; \}/);
  assert.match(js, /\$\{season\.gifts && guideButtons\(\) \? `<nav class="gwh2-strip-guides"/);
  assert.match(file, /<script src="\/hub-v2\.js\?v=(20261215-gr1|20261217-app2|20261218-sites1|20270102-deals1)" defer><\/script>/, 'a new ?v= so browsers take the new hub-v2.js');
});

test('L323: the deploy checks: gwh-hub-v2.ps1 checks the Greek home page has no guide links and the 302s', () => {
  const ps = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.match(ps, /L323/);
  assert.ok(ps.includes("'links οδηγών/παράδοσης (L323)'"));
  assert.ok(ps.includes('Test-GrNoGuides'));
  assert.ok(readFileSync('docs/LESSONS.md', 'utf8').includes('| L323 |'));
});
