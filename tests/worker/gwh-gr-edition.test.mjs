// gearworld.gr, the Greek page of Gear World (lessons L293; owner 10 Dec 2026: "thelo to GR live", decision «Β» of 9 Dec
// 2026): the same Hub Worker, Greek from the server for everyone, crawlers too, the country Greece for everything, its own
// robots.txt and sitemap, www and gearworldhub.com/gr/ send to it, and gearworldhub.com itself does not change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import hub, {
  GR_TITLE, GR_DESCRIPTION, GR_EYEBROW, GR_H1, GR_LEAD, GR_SITEMAP_PATHS, GR_ORIGIN,
  isGrEdition, markGrPreview, grRedirect, visitorCountry, megaCountry, needsCountryBar, useHubXmasClock,
  COUNTRY_BAR_TEXT, GR_COUNTRY_BAR_TEXT
} from '../../sites/gwh/worker.js';
import { withoutBlogHome } from '../../sites/gwh/blog.js';

const PUB = 'sites/gwh/public';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const fileFor = path => {
  if (path.endsWith('/')) path += 'index.html';
  return `${PUB}${path}`;
};
const ASSETS = {
  fetch: async req => {
    const f = fileFor(new URL(req.url).pathname);
    if (!existsSync(f)) return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    const type = f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.txt') ? 'text/plain; charset=utf-8' : 'application/octet-stream';
    return new Response(readFileSync(f), { status: 200, headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: '"x"' } });
  }
};
const LIVE = { ASSETS };
const PREVIEW = { ASSETS, GWH_PREVIEW: '1' };
function req(url, { cc = 'GB', ua = BROWSER, headers = {} } = {}) {
  const r = new Request(url, { headers: { 'User-Agent': ua, ...headers } });
  Object.defineProperty(r, 'cf', { value: { country: cc } });
  return r;
}
async function ask(url, opts = {}, env = LIVE) {
  const r = await hub.fetch(req(url, opts), env, { waitUntil: p => p });
  return { r, text: r.status === 301 ? '' : await r.text() };
}
const htmlTag = text => (text.match(/<html\b[^>]*>/i) || [''])[0];
const head = text => (text.match(/<head>[\s\S]*?<\/head>/i) || [''])[0];
const canonical = text => (text.match(/<link rel="canonical" href="([^"]+)">/) || [])[1];
const BANNED = /\b(shop|shopping|cart|buy now|uk retailers|save \d+%|was £|official|partner|sale|lowest price|% off)\b/i;

test('L293: gearworld.gr is Greek from the server for a visitor from the UK and for Googlebot alike', async () => {
  for (const opts of [{ cc: 'GB' }, { cc: 'US', ua: GOOGLEBOT }, { cc: 'GR' }]) {
    const { r, text } = await ask('https://gearworld.gr/', opts);
    assert.equal(r.status, 200);
    const tag = htmlTag(text);
    assert.match(tag, /lang="el-GR"/);
    assert.match(tag, /data-country-lang="el-GR"/);
    assert.match(tag, /data-gw-edition="gr"/);
    assert.equal((tag.match(/\slang=/g) || []).length, 1, 'one lang attribute');
    assert.equal(canonical(text), 'https://gearworld.gr/');
    assert.ok(text.includes(`<title>${GR_TITLE}</title>`));
    assert.ok(text.includes(`<meta name="description" content="${GR_DESCRIPTION}">`));
    assert.ok(text.includes(`<span class="eyebrow">${GR_EYEBROW}</span>`));
    assert.ok(text.includes(`<h1>${GR_H1}</h1>`));
    assert.ok(text.includes(`data-gwh2="lead">${GR_LEAD}</div>`));
    assert.ok(!/Gear World Hub/.test(text), 'no «Gear World Hub» anywhere on the page');
    assert.ok(text.includes('<div id="newsletter" hidden></div>'), 'the #newsletter anchor stays');
    assert.ok(!text.includes('<small>Hub</small>') && !text.includes('<strong>Gear World Hub</strong>'), 'only «Gear World»');
    assert.ok(!text.includes('id="gwhEmailForm"'), 'no email box: its Turnstile knows only gearworldhub.com');
    assert.ok(text.includes('class="gwh2-country-bar"'), 'the bar for a visitor outside the UK, as from Greece');
    for (const [lang, href] of [['en-GB', 'https://gearworldhub.com/'], ['el-GR', 'https://gearworld.gr/'], ['x-default', 'https://gearworldhub.com/']]) {
      assert.ok(text.includes(`<link rel="alternate" hreflang="${lang}" href="${href}">`), lang);
    }
    assert.equal(r.headers.get('Cache-Control'), 'private, max-age=60');
  }
});

test('L293: the country of gearworld.gr is Greece for everyone: search, picks, Mega Stores bar, no Christmas strip', async () => {
  for (const opts of [{ cc: 'GB' }, { cc: 'DE' }, { cc: 'US', ua: GOOGLEBOT }]) {
    const r = req('https://gearworld.gr/api/search?q=x', opts);
    assert.equal(isGrEdition(r), true);
    assert.equal(visitorCountry(r), 'GR');
    assert.equal(megaCountry(r), 'GR');
    assert.equal(needsCountryBar(r), true);
  }
  const hubReq = req('https://gearworldhub.com/', { ua: GOOGLEBOT, cc: 'GR' });
  assert.equal(isGrEdition(hubReq), false);
  assert.equal(visitorCountry(hubReq), 'GB', 'gearworldhub.com: Google still reads the UK view');
  try {
    useHubXmasClock(() => Date.parse('2026-12-10T10:00:00Z'));
    const gr = await ask('https://gearworld.gr/', { cc: 'GB' });
    assert.ok(!gr.text.includes('GWH-XMAS'), 'Royal Mail dates never on the Greek page');
    const uk = await ask('https://gearworldhub.com/', { cc: 'GB' });
    assert.ok(uk.text.includes('GWH-XMAS'), 'the Hub keeps its strip for the UK');
  } finally {
    useHubXmasClock(() => Date.parse('2026-10-21T12:00:00Z'));
  }
  const bar = (await ask('https://gearworld.gr/', { cc: 'GB' })).text;
  assert.ok(bar.includes('Kouzinika GR'), 'the Greek stores in the Mega Stores bar');
});

test('L293: gearworldhub.com does not change: English for the UK and Google, its own canonical, Greek only by country', async () => {
  const file = readFileSync(`${PUB}/index.html`, 'utf8');
  const uk = await ask('https://gearworldhub.com/', { cc: 'GB' });
  // L361: the season card is always inside <div hidden> (and the blog's card with articles), between the GWH-BLOG marks.
  assert.ok(uk.text.includes('<div hidden><!--/GWH-BLOG--><div class="gwh2-strip-box" id="gwh2Campaigns"'), 'L361: the season card off');
  assert.equal(withoutBlogHome(uk.text), file, 'byte for byte the file for a UK visitor without the blog marks (the strip is off on the test clock)');
  const g = await ask('https://gearworldhub.com/', { cc: 'US', ua: GOOGLEBOT });
  assert.equal(canonical(g.text), 'https://gearworldhub.com/');
  assert.ok(!g.text.includes('data-gw-edition'));
  assert.ok(g.text.includes('<title>Gear World Hub – Compare Prices Across All Our Sites</title>'));
  const gr = await ask('https://gearworldhub.com/', { cc: 'GR' });
  assert.match(htmlTag(gr.text), /data-country-lang="el-GR"/);
  assert.ok(!gr.text.includes('data-gw-edition'), 'a Greek visitor on the Hub keeps the Hub page');
  assert.equal(canonical(gr.text), 'https://gearworldhub.com/');
  assert.ok(gr.text.includes('id="gwhEmailForm"'));
});

test('L293: www.gearworld.gr and gearworldhub.com/gr/... send to gearworld.gr (301), the rest of the address kept', async () => {
  const cases = [
    ['https://www.gearworld.gr/', 'https://gearworld.gr/'],
    ['https://www.gearworld.gr/about/?utm_source=x', 'https://gearworld.gr/about/?utm_source=x'],
    ['http://gearworld.gr/privacy/', 'https://gearworld.gr/privacy/'],
    ['http://www.gearworld.gr/', 'https://gearworld.gr/'],
    ['https://gearworldhub.com/gr', 'https://gearworld.gr/'],
    ['https://gearworldhub.com/gr/', 'https://gearworld.gr/'],
    ['https://gearworldhub.com/gr/about/', 'https://gearworld.gr/about/'],
    ['https://gearworldhub.com/GR/?q=1', 'https://gearworld.gr/?q=1']
  ];
  for (const [from, to] of cases) {
    const { r } = await ask(from);
    assert.equal(r.status, 301, from);
    assert.equal(r.headers.get('Location'), to, from);
  }
  for (const path of ['/', '/greek-gifts', '/guides/', '/gr-x']) assert.equal(grRedirect(req('https://gearworldhub.com' + path)), null, path);
  assert.equal(grRedirect(req('https://gearworld.gr/gr/')), null, 'no loop on gearworld.gr itself');
});

test('L293: robots.txt and sitemap.xml of gearworld.gr; gearworldhub.com keeps its own', async () => {
  const robots = await ask('https://gearworld.gr/robots.txt');
  assert.equal(robots.r.status, 200);
  assert.ok(robots.text.includes('Sitemap: https://gearworld.gr/sitemap.xml'));
  assert.ok(!robots.text.includes('gearworldhub.com'));
  assert.ok(robots.text.includes('User-agent: SERankingBacklinksBot') && robots.text.includes('Disallow: /api/'), 'the same rules as the Hub');
  assert.equal((robots.text.match(/^Sitemap:/gm) || []).length, 1);
  const hubRobots = await ask('https://gearworldhub.com/robots.txt');
  assert.equal(hubRobots.text, readFileSync(`${PUB}/robots.txt`, 'utf8'));
  const map = await ask('https://gearworld.gr/sitemap.xml');
  assert.equal(map.r.status, 200);
  assert.match(map.r.headers.get('Content-Type'), /application\/xml/);
  const locs = [...map.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  // L302: the static pages first, then the published pages of gr-pages.js (/video/, /dora/<name>/).
  assert.deepEqual(locs.slice(0, GR_SITEMAP_PATHS.length), GR_SITEMAP_PATHS.map(p => GR_ORIGIN + p));
  assert.ok(locs.slice(GR_SITEMAP_PATHS.length).every(u => /^https:\/\/gearworld\.gr\/(video|dora)\/[a-z0-9\/-]*$/.test(u)), 'only /video/ and /dora/ pages after them');
  assert.ok(map.text.includes('<xhtml:link rel="alternate" hreflang="en-GB" href="https://gearworldhub.com/"/>'));
  for (const p of GR_SITEMAP_PATHS) assert.ok(existsSync(fileFor(p)), `${p} exists`);
});

test('L293: /about/, the legal pages and /my-list/ are Greek on gearworld.gr, with their own canonical and only «Gear World»', async () => {
  for (const p of ['/about/', '/privacy/', '/cookies/', '/terms/', '/affiliate-disclosure/', '/contact/', '/my-list/']) {
    const { r, text } = await ask('https://gearworld.gr' + p, { ua: GOOGLEBOT, cc: 'US' });
    assert.equal(r.status, 200, p);
    assert.match(htmlTag(text), /lang="el-GR"/, p);
    assert.match(htmlTag(text), /data-gw-edition="gr"/, p);
    assert.equal(canonical(text), 'https://gearworld.gr' + p, p);
    assert.ok(!/Gear World Hub/.test(text), p);
    assert.ok(!/class="lg-brand"[^>]*>Gear <span>World<\/span> Hub/.test(text), p);
    assert.ok(!text.includes('<small>Hub</small>'), p);
  }
  // English-only pages are served as they are, their canonical on the Hub (L323: not the gift guides, see
  // gwh-gr-no-guides.test.mjs: they send to the Greek home page).
  const stores = await ask('https://gearworld.gr/stores/');
  assert.equal(stores.text, readFileSync(`${PUB}/stores/index.html`, 'utf8'));
});

test('L293: on the test address the Greek page only with X-GW-Edition: gr (or ?gw_edition=gr); never on the live Hub', async () => {
  const url = 'https://gear-world-hub-preview.example.workers.dev/';
  const withHeader = await ask(url, { headers: { 'X-GW-Edition': 'gr' } }, PREVIEW);
  assert.match(htmlTag(withHeader.text), /data-gw-edition="gr"/);
  assert.equal(canonical(withHeader.text), 'https://gearworld.gr/');
  const withQuery = await ask(url + '?gw_edition=gr', {}, PREVIEW);
  assert.match(htmlTag(withQuery.text), /data-gw-edition="gr"/);
  const plain = await ask(url, {}, PREVIEW);
  assert.ok(!plain.text.includes('data-gw-edition'));
  const live = await ask('https://gearworldhub.com/', { headers: { 'X-GW-Edition': 'gr' } }, LIVE);
  assert.ok(!live.text.includes('data-gw-edition'), 'the header does nothing on the live Hub');
  const r = req(url, { headers: { 'X-GW-Edition': 'gr' } });
  markGrPreview(r, LIVE);
  assert.equal(isGrEdition(r), false);
  markGrPreview(r, PREVIEW);
  assert.equal(isGrEdition(r), true);
  const robots = await ask(url + 'robots.txt', { headers: { 'X-GW-Edition': 'gr' } }, PREVIEW);
  assert.equal(robots.text, 'User-agent: *\nDisallow: /\n', 'the test address is never indexed');
});

test('L293: the Greek texts name only «Gear World», match translations.js, and use none of the L107 words', () => {
  const tr = readFileSync(`${PUB}/translations.js`, 'utf8');
  const title = JSON.parse('"' + tr.match(/const GR_TITLE = "(.*?)";/)[1] + '"');
  assert.equal(title, GR_TITLE, 'translations.js sets the same title');
  const metaEl = tr.match(/metaDesc: \[\s*"[^"]*",\s*"([^"]*)"/)[1];
  assert.equal(metaEl, GR_DESCRIPTION, 'the Greek description of translations.js');
  assert.ok([...GR_DESCRIPTION].length >= 120 && [...GR_DESCRIPTION].length <= 160);
  const lead = readFileSync(`${PUB}/hub-v2.js`, 'utf8').match(/lead: \["[^"]*", "([^"]*)"/)[1];
  assert.equal(lead, GR_LEAD, 'the Greek lead of hub-v2.js');
  const grTexts = tr.match(/const GR_TEXTS = \{([\s\S]*?)\};/)[1];
  for (const s of [GR_TITLE, GR_DESCRIPTION, GR_EYEBROW, GR_H1, GR_LEAD, grTexts]) {
    assert.ok(!/\bhub\b/i.test(s), s);
    assert.ok(!BANNED.test(s), s);
  }
  assert.match(tr, /document\.title = GR_EDITION && locale === "el-GR" \? GR_TITLE :/);
  assert.match(tr, /window\.GWH_languageChosen = \(\) => chosenLocale \|\| \(GR_EDITION && currentLocale === "el-GR"\);/, 'site links open the sites in Greek');
});

test('L293: the cookie banner and /about/ name only «Gear World» on gearworld.gr, and it is counted like the Hub', () => {
  const an = readFileSync(`${PUB}/analytics.js`, 'utf8');
  assert.ok(an.includes('const LIVE = /^(www\\.)?(gearworldhub\\.com|gearworld\\.gr)$/.test(window.location.hostname);'));
  assert.ok(an.includes('if (text) text.textContent = GR_EDITION ? t.text.replace(/Gear World Hub/g, "Gear World") : t.text;'));
  const ab = readFileSync(`${PUB}/about/about.js`, 'utf8');
  assert.ok(ab.includes('=== "gr" ? " | Gear World" : " | Gear World Hub"'));
  assert.ok(readFileSync(`${PUB}/about/index.html`, 'utf8').includes('/about/about.js?v=20261218-sites1'));
});

test('L293: legal.js on gearworld.gr: the Greek policies name «Gear World» and gearworld.gr, never «Hub»', () => {
  const js = readFileSync(`${PUB}/legal/legal.js`, 'utf8');
  const grText = new Function(js.match(/function grText\(v\) \{[\s\S]*?\n  \}/)[0] + '; return grText;')();
  const el = JSON.parse(readFileSync(`${PUB}/legal/i18n/el-GR.json`, 'utf8'));
  let changed = 0;
  for (const [k, v] of Object.entries(el)) {
    const out = grText(v);
    assert.ok(!/\bHub\b/.test(out), out.slice(0, 80));
    if (out !== v) changed++;
    assert.equal((out.match(/contact@gearworldhub\.com/g) || []).length, (v.match(/contact@gearworldhub\.com/g) || []).length, 'the email stays');
    assert.ok(k.length > 0);
  }
  assert.ok(changed >= 20);
  assert.ok(Object.values(el).some(v => grText(v).includes('το gearworld.gr και το gearworldhub.com, που τα λειτουργεί')), 'the terms name gearworld.gr');
  assert.ok(Object.values(el).some(v => grText(v).includes('Gear World (gearworld.gr και gearworldhub.com)')), 'the privacy policy names gearworld.gr');
  assert.match(js, /dict = grEdition\(d, lang\)/);
  for (const p of ['about', 'privacy', 'cookies', 'terms', 'affiliate-disclosure', 'contact']) {
    assert.ok(readFileSync(`${PUB}/${p}/index.html`, 'utf8').includes('/legal/legal.js?v=20261226-push1'), p); // L332, L373: a new ?v= (the privacy page changed)
  }
});

test('L293: gwh-hub-v2.ps1: the phrases of this release, the Greek checks, and gr-domain with all 4 domains', () => {
  const tool = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.ok(tool.includes("$PhrasePreview = 'ΕΓΚΡΙΝΩ HUB GR PREVIEW'") && tool.includes("$PhraseLive = 'ΕΓΚΡΙΝΩ HUB GR LIVE'"));
  assert.ok(tool.includes("$PhraseDomain = 'ΕΓΚΡΙΝΩ HUB GR DOMAIN'"));
  assert.ok(tool.includes("[ValidateSet('check', 'preview', 'live', 'register', 'remove-preview', 'indexnow', 'gr-domain')]"));
  // wrangler keeps only the Custom Domains it is given: the Hub's own two must always be in the list.
  assert.ok(tool.includes("$HubDomains = @('gearworldhub.com', 'www.gearworldhub.com', 'gearworld.gr', 'www.gearworld.gr')"));
  assert.ok(tool.includes(`'{{ pattern = "{0}", custom_domain = true }}' -f $_`));
  assert.ok(tool.includes("$t = Invoke-Wrangler $gwh ('triggers deploy --config \"{0}\"' -f $grCfg) -Retry"), 'triggers only, the code is not uploaded again');
  assert.ok(/Remove-Item -LiteralPath \$grCfg/.test(tool), 'the temporary copy goes');
  assert.ok(tool.includes("if (-not (Confirm-Approval $PhraseDomain))"));
  assert.ok(tool.indexOf("if ($Step -eq 'gr-domain')") < tool.indexOf("if (-not (Confirm-Approval $PhraseDomain))"));
  // Only after the live step: gearworldhub.com/gr/ must already send to gearworld.gr.
  const step = tool.slice(tool.indexOf("if ($Step -eq 'gr-domain') {"));
  assert.ok(step.indexOf("Get-Web ($LiveUrl + '/gr/?gwcheck=' + $stamp) '' '' $true") < step.indexOf('Confirm-Approval $PhraseDomain'));
  assert.ok(tool.includes("$GrTitle = 'Gear World ' + [char]0x2013 + ' Σύγκριση τιμών για ό,τι ψάχνετε'"));
  assert.equal('Gear World – Σύγκριση τιμών για ό,τι ψάχνετε', GR_TITLE, 'the tool checks the title the Worker writes');
  assert.ok(tool.includes("$req.Headers.Add('X-GW-Edition', $edition)") && tool.includes('$req.AllowAutoRedirect = $false'));
  assert.ok(tool.includes('Test-GrEdition $base $isLive $html'));
  assert.ok(!/-ForegroundColor (Green|Red)|'(Green|Red)'/.test(tool), 'no red or green (L35)');
  // 10/12/2026 14:39: Cloudflare left the NEW test Worker half made; only the test Worker is deleted and uploaded again.
  const prev = tool.slice(tool.indexOf("$cfg = Write-PreviewConfig $gwh $dbId"));
  assert.ok(prev.indexOf(`$d.text -match "reading 'tag'" -and $PreviewName -ne $HubWorker -and $PreviewName -match '-preview$'`) > 0);
  assert.ok(prev.indexOf("Invoke-Wrangler $emptyHalf ('delete {0}' -f $PreviewName)") < prev.indexOf("if ($d.code -ne 0) { Say 'Το ανέβασμα απέτυχε."));
  // 10/12/2026 16:40: 2 of the 8 /stores/ pages of a test Worker made a minute before did not answer 200 once.
  assert.ok(tool.includes("for ($rt = 1; $rt -le 2 -and $rp.status -ne 200; $rt++) { Start-Sleep -Seconds 5;"));
  assert.ok(tool.includes("if ($rp.status -ne 200) { $rbad += ('{0} (απάντηση {1})' -f $rs, $rp.status) }"), 'the report names the answer');
  // 10/12/2026 17:46: the new test Worker answered some requests with Cloudflare's 404; the checks wait for 6 answers in a row.
  const warm = tool.slice(tool.indexOf('$warmRow = 0'));
  assert.ok(warm.indexOf("for ($w = 1; $w -le 60 -and $warmRow -lt 6; $w++)") > 0 && warm.indexOf("Test-Site $url $false") > warm.indexOf("if ($wa.status -eq 200 -and $wb.status -eq 200) { $warmRow++ } else { $warmRow = 0 }"));
});

// Chat 1's checker, 14 Dec 2026 (GR · Manager's words of 13 Dec): on gearworld.gr the search and the picks ask
// deliver_to=GR, so the bar no longer says "...deliver to the UK only"; gearworldhub.com keeps its bar.
test('gearworld.gr: the bar says Greek-delivering retailers come first; gearworldhub.com keeps the UK bar', async () => {
  const barOf = text => (text.match(/<div class="gwh2-country-bar"[^>]*>[\s\S]*?<\/div>/) || [''])[0];
  for (const opts of [{ cc: 'GB' }, { cc: 'GR' }, { cc: 'US', ua: GOOGLEBOT }]) {
    const gr = barOf((await ask('https://gearworld.gr/', opts)).text);
    assert.ok(gr.includes(GR_COUNTRY_BAR_TEXT), gr);
    assert.ok(!/Ηνωμένο Βασίλειο|UK only/.test(gr), gr);
    assert.ok(!gr.includes('data-gwh2='), 'no key for hub-v2.js to put the UK words back');
  }
  const de = barOf((await ask('https://gearworldhub.com/', { cc: 'DE' })).text);
  assert.ok(de.includes('data-gwh2="countryBar"') && de.includes(COUNTRY_BAR_TEXT.replace(/'/g, '&#39;')), de);
  assert.equal(barOf((await ask('https://gearworldhub.com/', { cc: 'GB' })).text), '', 'none for the UK');
});

// L156 for the Hub (chat 1's checker, 14 Dec 2026: gearworld.gr/api/version answered 404).
test('L156: /api/version on gearworldhub.com and gearworld.gr gives the deployed commit (GW_COMMIT), never cached', async () => {
  const sha = 'c29cba455004f5e538fcce46a4a3bb6f91e142a3';
  for (const host of ['https://gearworldhub.com', 'https://gearworld.gr']) {
    const { r, text } = await ask(`${host}/api/version`, { cc: 'GR' }, { ...LIVE, GW_COMMIT: sha });
    assert.equal(r.status, 200, host);
    assert.deepEqual(JSON.parse(text), { commit: sha });
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
    const none = await ask(`${host}/api/version`, {}, { ...LIVE, GW_COMMIT: 'main' });
    assert.deepEqual(JSON.parse(none.text), { commit: null }, 'only a full commit');
  }
  const tool = readFileSync('tools/gwh-hub-v2.ps1', 'utf8');
  assert.match(tool, /\('deploy --config "\{0\}"\{1\}' -f \$config, \$GwCommitVar\)/);
  assert.match(tool, /\$GwCommitVar = \(' --var GW_COMMIT:\{0\}' -f \$gwCommitMatch\.Groups\[1\]\.Value\)/);
});
