<#
.SYNOPSIS
  Gear World Hub V2 ("Συνδυασμός"): the new home page of gearworldhub.com.
  Read-only unless -Step preview/live with -Apply and the typed approval phrase.

.DESCRIPTION
  The change is 5 files of the Hub, nothing else:
    worker.js              the search also takes worlds=... and max_price/min_price (for the gift finder; without them
                           it answers as before) and puts the products with all the words first (not accessories)
    public/index.html      the new page: search first, campaigns with arrows, 10 worlds, gift finder, deals, quiet
                           "Sell Your Business" card at the bottom, search dock on the phone
    public/hub-v2.css      its styles (styles.css and gwh-hero.png stay in the folder for going back, unused)
    public/hub-v2.js       campaigns, photo button, gift finder, deals and dock, with its texts in 11 languages
    public/hub-deals.json  the deals, made from promos/promos.js by tools/gwh-deals.mjs (end dates, site links)
  The D1, the 10 sites and the other Workers (gwh-sitemap too) do NOT change. The wrangler.toml of the Hub on this PC
  is used as it is (with its POSTERS line).

  -Step check    READ-ONLY. Is the hub folder on this PC still exactly the version that runs live
                 (sites/gwh/live-baseline.txt, its "# version:" line names it), and gearworldhub.com too? Cloudflare
                 login, the live version of the Worker (needed to go back), the poster counting (it goes first).
  -Step preview  CHANGES CLOUDFLARE, one approval: ΕΓΚΡΙΝΩ HUB GUIDE PRICES PREVIEW. The test Worker "gear-world-hub-preview" on a
                 *.workers.dev address gets this version (noindex, no Google Analytics, e-mail sign-up closed, no
                 poster counting; the same D1 and Workers AI, read only). gearworldhub.com does NOT change.
  -Step live     CHANGES THE LIVE HUB, one approval: ΕΓΚΡΙΝΩ HUB GUIDE PRICES LIVE. Only when the hub folder on this PC and the
                 live site are still the version of live-baseline.txt (or already this version) and the posters count
                 already. First a zip of the hub folder and the number of the live version (for rollback), then the
                 changed files go into the hub folder, then gearworldhub.com is deployed from it and checked. If the
                 deploy fails, the old files go back into the hub folder, so it stays the same as the live site.
  -Step register CHANGES THE HUB D1 (one row), one approval: ΕΓΚΡΙΝΩ HUB ZGW SEARCH. Adds Pets Gear World (ZGW,
                 petsgearworld.com) to the list of sites in the D1 "gear-world-registry", so the Hub search and the photo
                 search ask it too. Time Travel restore point first. Nothing else in the D1 changes; running it twice
                 adds nothing (INSERT OR IGNORE).
  -Step remove-preview  CHANGES CLOUDFLARE (the test Worker only), one approval: ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW. Deletes the
                 test Worker "gear-world-hub-preview" (owner, 29/10/2026: no test address is left running after a live
                 update). gearworldhub.com, its D1 and the sites do NOT change.
  -Step indexnow  Tells IndexNow (Bing, Yandex and others) that the pages of the Hub sitemap changed. Needs -Apply, no phrase:
                 it changes nothing on the Hub, its D1 or the sites. The live step does it by itself after a deploy.
  Biker card (31/10/2026, live): index.html, translations.js, hub-v2.js, hub-v2.css and hub-bgw.jpg.
  Gaming card (31/10/2026, live): the same 4 files and hub-pgw.jpg, "12 Gear Worlds" in the texts.
  Pets card (1/11/2026, live): the same 4 files and hub-zgw.jpg, "13 Gear Worlds" in the texts. One paste: live, register,
  remove-preview, each with its own phrase (BGW and PGW are already in the D1 list of sites).
  Bing Webmaster Tools (31/10/2026, live): robots.txt with the Sitemap line, the new title of the home page, meta
  descriptions of 120-160 characters and the IndexNow key file.
  Email step 5a (2/11/2026, live, tools/gwh-mailerlite.ps1): mailerlite.js, sign-ups to the Hub D1 and MailerLite.
  Get deal updates (L92): members.js and worker.js, the sign-ups of the sites (service binding HUB) into the same list.
  Gift guides (4/11/2026): /guides/ and 5 guide pages made by tools/gwh-guides.mjs from sites/gwh/guides/guides.json,
  their links under the gift finder (index.html, hub-v2.js, hub-v2.css). Phrases of this release: ΕΓΚΡΙΝΩ HUB GUIDES PREVIEW,
  then ΕΓΚΡΙΝΩ HUB GUIDES LIVE together with remove-preview (ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW) in the same paste.
  Shop categories (owner, 4/11/2026, option A): worker.js only, /api/registry gets shop_categories from the sites'
  site.config.js (tools/gwh-shop-categories.mjs). Phrases of this release: ΕΓΚΡΙΝΩ HUB REGISTRY PREVIEW, then ΕΓΚΡΙΝΩ HUB
  REGISTRY LIVE together with remove-preview. The D1 and /api/classify do not change (L70).
  Google Ads review (7/11/2026, lessons L101): the new page /about/ (who runs Gear World, that it sells nothing,
  contact@gearworldhub.com, in 11 languages by about.js), "About" in the menu opens it, the "Sell Your Business"
  sponsored card is gone, and every page's footer says "Run by Evangelos Kalogerakis, United Kingdom · We don't sell
  products" (owner's decision, 7/11/2026). The deals line says "From retailers listed on Gear World" and the Christmas
  slide speaks of gifts, not offers. worker.js does not change. Phrases of this release: ΕΓΚΡΙΝΩ HUB ADS PREVIEW, then ΕΓΚΡΙΝΩ HUB ADS LIVE
  together with remove-preview (ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW) in the same paste. Live since 7/11/2026 (f4c8c35).
  Product search and price comparison, not shops (lessons L102, after the appeal): "The idea" of the home page says
  "Independent product search and price comparison.", the world cards say "Explore →" (not "Shop →"), the campaign
  texts have no "13 specialist shops", "Shop sport", "our retailers" or Halloween "offers", privacy says "a product
  search and price-comparison service", and the styles of the sponsored card are gone; all 11 languages, new ?v= for
  hub-v2.css, hub-v2.js and translations.js. worker.js does not change. Phrases of that release: ΕΓΚΡΙΝΩ HUB WORDING
  PREVIEW / LIVE (live since 7/11/2026 21:54, 5842265).
  Clean-up after the appeal (lessons L103): the affiliate disclosure and privacy say what is there (the Hub links only to
  the Gear World sites and has no affiliate links, true until L121 of 14/11/2026; since L176 they name that one Sovrn
  link; the retailer links of the sites go through Awin), contact says
  "business enquiries", terms say who runs Gear World, the 3 changed legal pages get a new "Last updated"; the deals
  slides (Halloween, Black Friday, the winter slide) speak of the retailers' codes only while one runs, otherwise they
  show the sign-up text and button; the winter slide is "After Christmas across 13 Gear Worlds"; the Greek "partner
  shops", the French "paniers"/"Baskets" and the English "retailer" inside other languages are gone; the gift guides
  say "retailer" instead of "shop"; styles.css (not loaded by the page) loses the rules of the sponsored card. New ?v=
  for hub-v2.css, hub-v2.js and translations.js. worker.js and the D1 do not change. Phrases of this release: ΕΓΚΡΙΝΩ HUB
  CLEANUP PREVIEW, then ΕΓΚΡΙΝΩ HUB CLEANUP LIVE together with remove-preview (ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW) in the same paste.
  Live since 7/11/2026 23:50 (faf047a).
  robots.txt (lessons L105, 8/11/2026): public/robots.txt starts with "User-agent: SERankingBacklinksBot" and "Disallow: /"
  (an SEO crawler that opened about 1,000 product pages an hour on cargearworld.com); every other line stays as it was.
  Only that file changes; worker.js and the D1 do not. The test address always answers robots.txt with its own
  "Disallow: /", so a preview cannot show this change and is not needed: the live step does not ask for one. After the
  deploy the live check reads gearworldhub.com/robots.txt: the Sitemap line and the SERankingBacklinksBot lines.
  Phrases of that release: ΕΓΚΡΙΝΩ HUB ROBOTS LIVE (live since 8/11/2026 15:28, a0b1901).
  Security fixes (lessons L106, 8/11/2026): security.js (new), worker.js, mailerlite.js, members.js, public/index.html,
  public/email-signup.js and public/privacy/index.html. Turnstile on the Hub sign-up form (loaded only when the form is
  used) and the Hub checks the tokens of the 13 sites' "Get deal updates" box; one daily limit of sign-ups for the network
  (the app, without a widget, has its own small one); the translations of the search are kept for a day, never for bots,
  within one daily limit, and the sites get translate=0 when the Hub has translated already; charset=utf-8 and the full
  Content-Security-Policy as Report-Only (reports to /api/csp-report); the live Hub's wrangler.toml gets workers_dev = false
  and preview_urls = false. The live step refuses until the Hub has its Turnstile keys (tools/gw-security-fixes.ps1
  -Step turnstile, ΕΓΚΡΙΝΩ TURNSTILE) and the 13 sites already send the token (tools/ads-fixes-sites.ps1, ΕΓΚΡΙΝΩ ADS FIXES).
  Phrases of that release: ΕΓΚΡΙΝΩ HUB SECURITY PREVIEW, then ΕΓΚΡΙΝΩ HUB SECURITY LIVE (live since 8/11/2026, 0577b79).
  Google Ads compliance (lessons L107, 9/11/2026): worker.js passes the visitor's country to every site (?deliver_to=, so
  the search shows only retailers that deliver there), hub-v2.js has the season switches of promos/promos.js (Black
  Friday and its countdown OFF until the owner turns them on; nothing switches on by its dates alone), hub-deals.json
  has no Joybuy Halloween codes, the email box says what it sends (no "prices we've checked"), and the affiliate
  disclosure, privacy and cookies name Awin and CJ. Second round (checker of 9/11/2026): /api/search is private and
  sends deliver_to=GB for an unknown country and for Google's crawlers; a visitor outside the UK sees the bar "We're
  adding retailers for your country..." above the header of the home page (added per answer, never stored); the gift
  guides show the real price, "RRP" and the days their prices were checked (no "previous price"), and the Joybuy sales
  have no percentages. The preview and the live step read every product a gift guide links to from the live D1 of its
  site (SELECT by primary key, tools/gwh-guide-guard.mjs): the report lists any that would show a notice or were checked
  more than 14 days ago, and the live step refuses while one would show a notice.
  The 13 sites go FIRST (tools/ads-fixes-sites.ps1, ΕΓΚΡΙΝΩ ADS FIXES), so
  every site already reads ?deliver_to when the Hub sends it. Phrases of that release: ΕΓΚΡΙΝΩ HUB COMPLIANCE PREVIEW,
  then ΕΓΚΡΙΝΩ HUB COMPLIANCE LIVE together with remove-preview (ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW) in the same paste
  (live since 09/11/2026 20:35, fb9953f).
  Gift guide prices (lessons L109, 9/11/2026): only the gift guides change (public/guides/index.html and the 5 guide
  pages, made by tools/gwh-guides.mjs from sites/gwh/guides/guides.json). Every price is the price its site shows,
  with the day it was checked; the products of Coes, Bazta UK and the older Joybuy rows (no new price check since
  24-26 Oct, so "Check price and stock at the retailer" and later a notice) are replaced by similar products of the
  same site checked on 8-9 Nov. worker.js, the other pages and the D1 do not change. The guard now stops the live step
  on a PRICE line too (another price in guides.json than on the site, exit 20), like a NOTICE; OLD stays a warning.
  Phrases of that release: ΕΓΚΡΙΝΩ HUB GUIDE PRICES PREVIEW, then ΕΓΚΡΙΝΩ HUB GUIDE PRICES LIVE together with
  remove-preview (ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW) in the same paste (live since 09/11/2026 21:46).
  Mitgo verification and guide prices (lessons L119, 13/11/2026): worker.js adds <meta name="mitgo-verification"
  content="<code>"> at the end of the <head> of the home page while the Worker secret MITGO_VERIFICATION has a code of
  that form. The code has the form of a UUID, so it is never in the repo: -MitgoCode '<code>' sets it, on the test Worker
  in the preview step and on gear-world-hub in the live step, right before the deploy (it stays for later deploys).
  The gift guides get the prices their sites showed on 13/11 (8 Joybuy products had other prices) and the day each
  product was last checked there. -AfterPreview (live step): goes on only when the newest preview report is of this code
  version, from the last 2 hours, ended ΕΤΟΙΜΟ and has no ΠΡΟΒΛΗΜΑ, so preview, live and remove-preview can be in one
  paste. Phrases of that release, in this order: ΕΓΚΡΙΝΩ HUB MITGO PREVIEW, ΕΓΚΡΙΝΩ HUB MITGO LIVE, ΕΓΚΡΙΝΩ HUB REMOVE
  PREVIEW (live since 13/11/2026 22:50).
  Sovrn Commerce (lessons L121, 14/11/2026): the home page gets ONE product link of Sovrn Commerce, for the approval of
  gearworldhub.com there: a «Featured pick» card (STRAUSS e.s. S3 safety boots Okomu mid, engelbert-strauss.co.uk) with
  rel="sponsored nofollow noopener", the words «Affiliate link» and the commission note like the product links of the
  sites. No Sovrn script (it would rewrite links, Awin and CJ too). The checks here count the link and its rel, and never
  open it: Sovrn counts only real clicks of visitors. Phrases of that release, in this order: ΕΓΚΡΙΝΩ HUB SOVRN PREVIEW,
  ΕΓΚΡΙΝΩ HUB SOVRN LIVE, ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (live since 14/11/2026 16:50).
  Impact verification (lessons L150, 14/11/2026): worker.js adds <meta name='impact-site-verification' value='<code>'>,
  exactly as Impact gives it (single quotes, value=), after the Mitgo tag at the end of the <head> of the home page, while
  the Worker secret IMPACT_VERIFICATION has a code of that form. A UUID, so never in the repo: -ImpactCode '<code>' sets
  it on the test Worker (preview) and on gear-world-hub right before the deploy (live); it stays for later deploys. The
  Mitgo tag stays as it is. Phrases of that release, in this order: ΕΓΚΡΙΝΩ HUB IMPACT PREVIEW, ΕΓΚΡΙΝΩ HUB IMPACT LIVE,
  ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (one paste, live with -AfterPreview; live since 14/11/2026 18:48). Exit codes 21 and 22 as
  for -MitgoCode. -ImpactCode is not needed again: the secret stays for later deploys.
  Delivery badges (lessons L153, 14/11/2026, after the open-country rule of the sites, L151): every product card of the
  Hub (search, gift finder, photo search) says "<retailer> delivers to: <countries>", from the delivery countries each
  site gives (/api/products delivers_to), the retailer name untranslated, the country names in the visitor's language.
  worker.js asks every site with badges=1, so a visitor from a country that is not open sees all the products there, as
  on the sites; a site of before L151 ignores it and answers as before (no line on its cards). New ?v= for the 4 changed
  scripts in index.html. Phrases of this release, in this order: ΕΓΚΡΙΝΩ HUB BADGES PREVIEW, ΕΓΚΡΙΝΩ HUB BADGES LIVE,
  ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (one paste, live with -AfterPreview).
  Stores (owner's option B, lessons L166, 16/11/2026): a new section of the Hub instead of a new site. /stores/ lists
  big retailers (Joybuy, AliExpress PL, Tooled Up, PCHUB.UK, GS Workwear, Back to the Office, My Tool Shed, DHgate) by the
  country they deliver to, and /stores/<slug>/ shows, per retailer, where it delivers, its codes and sales with their
  end dates, and the Gear World sites that list its products (each site's search filtered by the retailer, ?for=pl for a
  retailer that delivers only to Poland). Made by tools/gwh-stores.mjs from sites/gwh/stores/stores.json, like the
  gift guides; links only to Gear World pages (never /out/, /go/ or a retailer), so the Hub has no new affiliate link.
  The home page gets a 14th card «Stores» after the 13 worlds (own classes, so the 13 world cards stay as they are;
  texts in 11 languages in hub-v2.js; the picture hub-stores.jpg is the photos of 4 world cards). The banner place on
  a retailer page stays empty until a banner is checked. worker.js, translations.js, the D1 and gwh-sitemap do not change.
  Phrases of this release, in this order: ΕΓΚΡΙΝΩ HUB STORES PREVIEW, ΕΓΚΡΙΝΩ HUB STORES LIVE, ΕΓΚΡΙΝΩ HUB REMOVE
  PREVIEW (one paste, live with -AfterPreview). The live check opens /stores/ and the 8 store pages. The preview
  reports and the live step refuses (exit 24) while a code or sale of stores.json has ended on the UK day
  (node tools/gwh-stores.mjs validate): the titles and counts of the pages would still name it.
  Live since 16/11/2026 20:12 (88e65d5).
  Search model (lessons L173, 17/11/2026): Cloudflare retires @cf/meta/llama-3.1-8b-instruct-fp8 on 20/11/2026 (404
  model_not_found after that). worker.js translated a foreign search with it (and retried an English one with no
  result); both now use the model of the photo search, @cf/google/gemma-4-26b-a4b-it, without thinking, from
  photo-search.js (TEXT_MODEL, translationInput, answerText: the answer in any shape, one line only). The pages, the
  D1, translations.js and gwh-sitemap do not change. Phrases of this release, in this order: ΕΓΚΡΙΝΩ HUB AI PREVIEW,
  ΕΓΚΡΙΝΩ HUB AI LIVE, ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (one paste, live with -AfterPreview), before 20/11/2026.
  Language (lessons L174, 17/11/2026, from Linkwise's review): the «Featured pick» card was English on every language of
  the Hub, and the world cards opened the sites in English (each site keeps its own language). hub-v2.js now has the
  card's texts in the 11 languages (the retailer and its website in their own translate="no", {name}) and adds
  ?lang=<language> to a link to one of the 13 sites when it is used, only for a language the visitor chose on the Hub,
  English included (never on /go/ or /out/); the page keeps the plain addresses. Same release and phrases as L173.
  Country language (lessons L175, owner 17/11/2026: "every country opens in its own language"): worker.js names the
  language of the visitor's country on <html data-country-lang> of the home page and /about/ (the same countries as the sites, in
  the 11 languages of the Hub; Belgium, Switzerland, Luxembourg by the browser; never for Google, never on a stored
  copy, never for a crawler); translations.js and about.js use it only without a choice of the visitor's own and do
  not save it (an en-GB saved before L175 is a choice only with the menu's mark gwh-language-chosen). The live checks of
  this tool and of gwh-mailerlite, gwh-photo, gwh-search-labels and poster-setup take the mark out before comparing.
  Legal pages (lessons L176, owner 17/11/2026): privacy, cookies, terms, affiliate disclosure and contact (and the
  footer of /about/) in the 11 languages: legal.js loads public/legal/i18n/<language>.json (each block by its English
  HTML, the same links and tags) for pages with <html data-lg-i18n>, with a note that the English text applies; the
  Worker names the country language on those pages too. The affiliate disclosure, privacy, cookies and /about/ name the
  one affiliate link of the Hub itself, the "Featured pick" card (Sovrn Commerce, L121), in the 11 languages, with the
  Sovrn privacy policy (until then they said "The Hub itself has no affiliate links"); the footer of the home page is
  in the 11 languages too, and so are the campaign names of the deals (from the dictionary of the deal's site, made
  by tools/gwh-deals.mjs as campaignNames).
  Search order (lessons L177, 17/11/2026): the Hub orders the answers of the 13 sites with rankHubResults (worker.js):
  what the product IS (subcategory, category, the retailer's path) first, then whole words of its name; accessories and
  look-alikes go down unless asked for. Test-Site makes 13 searches for a UK visitor (?country=GB): one of the first 3
  results must come from the Gear World that sells it; 2 or more wrong orders, or the Hub's search failing twice, are a
  ΠΡΟΒΛΗΜΑ, so -AfterPreview stops the live; a Gear World that does not answer twice is a ΠΡΟΣΟΧΗ (L74). The full list
  of 65 searches: node tools/gwh-search-check.mjs (--replay before a deploy).
  Live since 17/11/2026 18:39 (ec76e012, L174-L177, phrases ΕΓΚΡΙΝΩ HUB AI PREVIEW / LIVE / REMOVE PREVIEW).
  A search typed as a sentence (Idea 9 phase 1, lessons L180, owner's ΕΓΚΡΙΝΩ ΙΔΕΑ 9 ΦΑΣΗ 1 of 17/11/2026): worker.js
  reads "i want to buy a tablet for my son under £200" first with rules that cost nothing (understandQuery: the words
  around the product go, a price phrase becomes max/min, "for my son / for her / for my dog" pushes kgw / wgw / mgw / zgw
  first, never a filter), and asks the search model (TEXT_MODEL, the same daily limit, never for a bot, L106) only for a
  sentence the rules leave. A price written in a currency is compared at the sites' daily rates (/api/fx). The answer has
  "understood"; app.js shows it above the results in the 11 languages with "Search exactly for ..." (exact=1); the
  photo search and the gift finder are as before. The privacy page says a sentence may be read by Cloudflare Workers AI
  (11 languages, 17 November 2026). Test-Site also checks 3 sentences for a UK visitor (the tool is a bot, so rules
  only): the product, the price limit, the Gear World named first, and a plain search stays as typed. Phrases of this
  release, in this order: ΕΓΚΡΙΝΩ HUB SEARCH PREVIEW, ΕΓΚΡΙΝΩ HUB SEARCH LIVE, ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (one paste,
  live with -AfterPreview). Full list: node tools/gwh-search-check.mjs --sentences.
  Live since 17/11/2026 21:19 (1d34366c). The same phrases carry its follow-up release (the privacy date: 17 November,
  not 20: the page went live three days early at the owner's request).
  Release order (L175): the 13 sites go live FIRST (sites-update-all, phrase ΕΓΚΡΙΝΩ ALL UPDATES), and only after their
  report this Hub release. Check that https://<site>/api/version of the sites is on the release with L175 first;
  otherwise a visitor in Greece who made no choice gets a Greek Hub and English sites.
  Exit codes added by L119: 21 the -MitgoCode has another form, 22 the code did not go into the live Worker (nothing went
  live), 23 -AfterPreview without a clean preview report of this version (nothing changed).
  Mega Stores bar and /black-friday/ by country (owner, 21/11/2026, lessons L211): worker.js changes the home page's bar
  and /black-friday/ for a visitor outside the UK (the stores of megastoresgearworld.com for that country as text, no bar
  where none is listed; only the retailers and codes that deliver there); the UK page is the file itself. The checks ask
  for Greece and the US with X-GW-QA-Country. Phrases unchanged: ΕΓΚΡΙΝΩ HUB SEARCH PREVIEW, ΕΓΚΡΙΝΩ HUB SEARCH LIVE,
  ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (one paste, live with -AfterPreview).
  Convertiser verification (Poland, owner, 21/11/2026, lessons L213): worker.js adds
  <meta name="convertiser-verification" content="<code>"> right before the Mitgo tag in the <head> of the home page,
  while the Worker secret CONVERTISER_VERIFICATION has a code of 40 hex characters. -ConvertiserCode '<code>' sets it on
  the test Worker (preview) and on gear-world-hub right before the deploy (live), the same way as -ImpactCode; it stays for
  later deploys. Phrases unchanged: ΕΓΚΡΙΝΩ HUB SEARCH PREVIEW, ΕΓΚΡΙΝΩ HUB SEARCH LIVE, ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (one
  paste, live with -AfterPreview). Exit codes 21 and 22 as for -MitgoCode.
  Linkwise stores (owner, 22/11/2026, lessons L215: "we will declare it but we will hide it"): Linkwise approved
  megastoresgearworld.com on 23/11/2026 (email "Your account changes were approved"), so MEGA_HIDDEN_NETWORKS in worker.js
  is empty again, like hiddenNetworks in sites/ogw/site.config.js: from Greece the bar names the 7 Greek stores, from Cyprus
  Parex and Tsakiris Mallas. The check from Greece asks for the 7.
  Phrases unchanged: ΕΓΚΡΙΝΩ HUB SEARCH PREVIEW, ΕΓΚΡΙΝΩ HUB SEARCH LIVE, ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW.
  Quick answers in the gift guides (owner, 22/11/2026, idea 7, lessons L216): each guide page gets one question per group
  ("What are some Christmas gifts for him under £25?"), answered only with its own products, prices, retailers and check
  days, and the same as FAQPage in its structured data (for Google and AI assistants). The check opens one guide.
  Mega Stores for Greece (owner, 21/11/2026, lessons L214): from Greece the Mega Stores bar, the Stores card and the line
  of /black-friday/ open https://megastoresgearworld.com/gr/ (the card names the Greek stores); from Cyprus they open the
  Mega Stores home page. The preview and live steps go on only when https://megastoresgearworld.com/gr/ is live (200): the
  Mega Stores release with /gr/ (tools/ogw-site.ps1) goes FIRST. Exit code 25: /gr/ is not live yet (nothing changed).
  Phrases unchanged: ΕΓΚΡΙΝΩ HUB SEARCH PREVIEW, ΕΓΚΡΙΝΩ HUB SEARCH LIVE, ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW.
  Sovrn turned the Hub down (owner, 23/11/2026, lessons L222): Sovrn Commerce denied gearworldhub.com, so the «Featured
  pick» card of L121 (STRAUSS, sovrn.co) is gone from the home page with its texts in hub-v2.js, and the legal pages say
  again, in the 11 languages, that the Hub itself has no affiliate links (the words of before L176), Last updated
  24 November 2026. The check wants 0 Sovrn links and no Sovrn script on the home page. New application to Sovrn in
  February 2027. Phrases unchanged: ΕΓΚΡΙΝΩ HUB SEARCH PREVIEW, ΕΓΚΡΙΝΩ HUB SEARCH LIVE, ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW.
  Will it arrive before Christmas? (idea of the week, 30/11/2026; owner's answer "A", lessons L254): the new page
  /christmas-delivery/ (tools/gwh-christmas.mjs from sites/gwh/christmas/christmas-delivery.json): the visitor picks a
  country and sees only the dates carriers and retailers published for delivery before Christmas (Royal Mail checked
  30/11/2026), each with the day it was checked, and links to the products of those retailers on the Gear World sites.
  worker.js opens the page at the visitor's own country (the UK for crawlers). The home page's Black Friday line becomes
  "Christmas delivery: last order dates by country" (11 languages, new ?v= for hub-v2.js); /black-friday/ stays, without
  what ended on 30/11 (SGS Engineering, Omlet, Joybuy), so the release is not refused from 1/12. The sitemap gets the
  page with its own tool (tools/gwh-sitemap.ps1, after the live step). Live since 1/12/2026 (16fff2e).
  No TEMU (lessons L271, 2/12/2026): the TEMU programme (Daisycon 18371) disapproved Gear World and its products are hidden
  on the 5 sites, so worker.js drops TEMU from the Mega Stores bar of the US and from /app-config.json (the app's Mega
  Stores card); the US bar starts Amazon, Tameson. Nothing else changes. Phrases of this release, in this order:
  ΕΓΚΡΙΝΩ HUB NO TEMU PREVIEW, ΕΓΚΡΙΝΩ HUB NO TEMU LIVE, ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (live since 3/12/2026, 8ac717b).
  New look (lessons L282, owner 4-5 Dec 2026, proposals 3, 3b and 4): one product card for the search, the gift finder
  and the photo search (the product's own page on its Gear World site, never /out/ or a retailer: the Hub keeps no
  affiliate links; "Price checked" when the site sends the day), "+ Save" to "My list" (/my-list/, this browser only),
  "Settings" with the page colours Dark / Light (theme.js, localStorage, no cookie, named on the cookies page in 11
  languages), «Picked from 8 Gear Worlds» (worker.js /api/picks: one search per Gear World for the visitor's country,
  kept 3 hours), the results of the search inside the page, the Mega Stores bar 46 px without «Big stores in one
  place», no «Deals» in the title or the menu (L107). Also goes live: ?q= from Mega Stores (L278) and no "sale" word
  on the Stores pages (L275), and the Tooled Up / My Tool Shed codes that ended on 6/12 leave stores.json, the Stores
  pages and /black-friday/ (built again for 7/12, so the validate step passes). Phrases of this release, in this order:
  ΕΓΚΡΙΝΩ HUB LOOK PREVIEW, ΕΓΚΡΙΝΩ HUB LOOK LIVE,
  ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (live since 6/12/2026 13:42, 1dd741f).
  White first (lessons L282, owner 6 Dec 2026: "first I want the white to show"): every visitor sees the Light (white)
  page colours; Dark only for a visitor who picks it in Settings, and the choice is saved only then (theme.js,
  hub-look.js, new ?v= on the home page and /my-list/; the static header marks Light). 
  Idea A (owner 6 Dec 2026): «Picked from N Gear Worlds» moves next to the search, in place of the seasonal card (the
  fireplace video was too dark on the light page): 4 products of /api/picks at a time with arrows, under the search on
  the phone, and only there. The season becomes one line of text under the products (hub-v2.js, hub-look.css), without
  picture or video; from 25/12 00:00 it counts down to New Year, to midnight of 1 January in the visitor's own time
  (promos.js SEASONS_ON 'new-year'). The seasonal files stay for the sites' banners.
  The deals button reads «See codes and campaigns» in 12 languages, as in the app (L107), and /api/picks takes
  ?country= like /api/search, for the app's delivery country (the home page does not send it).
  Owner, 7 Dec 2026: on the phone the products come right under the search (Option B), and outside the UK the
  products that deliver to the visitor's country come first.
  Phrases of this release, in this order: ΕΓΚΡΙΝΩ HUB LIGHT PREVIEW, ΕΓΚΡΙΝΩ HUB LIGHT LIVE,
  ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW.
  gearworld.gr (lessons L293; owner 10/12/2026: "thelo to GR live", decision «Β» of 9/12/2026): the same Worker answers
  gearworld.gr, the Greek page of Gear World: Greek from the server for everyone (crawlers too), the country Greece for
  the search, «Picked from», the Mega Stores bar and the country bar, canonical gearworld.gr, only the name «Gear World»,
  no email box there yet (its Turnstile knows only gearworldhub.com), its own robots.txt and sitemap.xml; www.gearworld.gr
  and gearworldhub.com/gr/... send to gearworld.gr; the Hub home page names both (hreflang el-GR / en-GB, x-default the
  Hub). The preview checks the Greek page with the header X-GW-Edition: gr; the live check reads gearworldhub.com/gr/.
  -Step gr-domain CHANGES CLOUDFLARE (the domains of the Hub Worker only), one approval: ΕΓΚΡΙΝΩ HUB GR DOMAIN. Only after
  the live step (gearworldhub.com/gr/ must already send to gearworld.gr): wrangler triggers deploy from a copy of the Hub's
  wrangler.toml with the 4 Custom Domains gearworldhub.com, www.gearworldhub.com, gearworld.gr and www.gearworld.gr
  (wrangler keeps only the domains it is given, so the Hub's own two are always in the list; the code is not uploaded
  again, the D1 and the sites do not change), then it tries https://gearworld.gr/ up to 24 times, 20 seconds apart.
  Phrases of this release, in this order: ΕΓΚΡΙΝΩ HUB GR PREVIEW, ΕΓΚΡΙΝΩ HUB GR LIVE, ΕΓΚΡΙΝΩ HUB GR DOMAIN,
  ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW (one paste: gw-chain -Job gearworld-gr, one phrase ΕΓΚΡΙΝΩ GEARWORLD.GR LIVE).
  gearworld.gr without the English gift guides (lessons L323, GR · Manager 15/12/2026): the Greek home page has no link
  to /guides/ or /christmas-delivery/, one Greek line in their place; gearworld.gr/guides/... and /christmas-delivery/
  send to the Greek home page #gifts (302). The preview and the live step check both; gearworldhub.com does not change.
  The blog on the home page (lessons L361, owner 23/12/2026): worker.js takes the season card off the home page of
  gearworldhub.com and gearworld.gr (it stays in the HTML inside <div hidden>), and with a published article of the page's
  language adds «Blog» («Άρθρα») to the top menu and, in the card's place, the 3 newest articles, each title a link. Every
  piece is between <!--GWH-BLOG--> and <!--/GWH-BLOG-->, which Get-LiveSha takes out (the file comes back byte for byte).
  The preview and the live step check both home pages against the number of articles of /blog/.
  On gearworld.gr the card stands right under the search, before «Ποιος γιορτάζει» (lessons L362, owner 23/12/2026).
  Live checks that say ΠΡΟΒΛΗΜΑ (lessons L360, 23/12/2026): the live step ends «ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ» with exit 26 (no
  rollback: the new Hub is live), so gwh-hub-all.ps1 and the notification never say a plain ΕΤΟΙΜΟ over a ΠΡΟΒΛΗΜΑ line.
  A page that only the new version has (the blog) is asked again up to 3 times, 10 seconds apart, when the live answers
  404 right after the deploy: for a few seconds an edge can still answer from the old version.
  Report: <home>\gear-world-reports\GWH_HUB_V2_<STEP>_<time>.txt (also copied to the clipboard)
#>
param(
    [ValidateSet('check', 'preview', 'live', 'register', 'remove-preview', 'indexnow', 'gr-domain')]
    [string]$Step = 'check',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$HubDir = '',
    [string]$WorkDir = '',
    [string]$BaselineFile = '',
    [string]$OutDir = '',
    [switch]$SkipInstall,
    [switch]$NoClipboard,
    [switch]$NoHttpCheck,
    [string]$MitgoCode = '',
    [string]$ImpactCode = '',
    [string]$ConvertiserCode = '',
    [switch]$AfterPreview
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$HubWorker = 'gear-world-hub'
$PreviewName = 'gear-world-hub-preview'
$DbName = 'gear-world-registry'
$PhrasePreview = 'ΕΓΚΡΙΝΩ HUB GR PREVIEW'
$PhraseLive = 'ΕΓΚΡΙΝΩ HUB GR LIVE'
# L293: gearworld.gr on the Hub Worker (Custom Domains). The list is ALWAYS all 4: wrangler keeps only the domains it is given.
$PhraseDomain = 'ΕΓΚΡΙΝΩ HUB GR DOMAIN'
$GrUrl = 'https://gearworld.gr'
$HubDomains = @('gearworldhub.com', 'www.gearworldhub.com', 'gearworld.gr', 'www.gearworld.gr')
$GrTitle = 'Gear World ' + [char]0x2013 + ' Σύγκριση τιμών για ό,τι ψάχνετε'
$PhraseRegister = 'ΕΓΚΡΙΝΩ HUB ZGW SEARCH'
$PhraseRemovePreview = 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW'
$LiveUrl = 'https://gearworldhub.com'
# IndexNow (Bing Webmaster Tools, 31/10/2026): the key is public by design, it is served as /<key>.txt.
$IndexNowKey = 'gearworldhub-indexnow-k7q4m9x2w5'
$HomeTitle = 'Gear World Hub ' + [char]0x2013 + ' Compare Prices Across All Our Sites'
# Security fixes (lessons L106): the Hub's Turnstile keys (names only; the values are Worker secrets, never here), and the
# 13 sites whose "Get deal updates" box must already send the Turnstile token before the Hub checks it.
$HubTurnstileSecrets = @('TURNSTILE_SECRET_KEY', 'TURNSTILE_SECRET_KEY_2', 'TURNSTILE_SITE_KEY')
$SiteDomains = @('constructiongearworld.com', 'mensgearworld.com', 'womensgearworld.com', 'kidsgearworld.com', 'homegearworld.com', 'gardengearworld.com', 'technologygearworld.com', 'cargearworld.com', 'travelgearworld.com', 'sportygearworld.com', 'bikergearworld.com', 'gaminggearworld.com', 'petsgearworld.com')
if (-not $HubDir) { $HubDir = Join-Path $HOME 'gear-world-hub' }
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'gear-world-hub-v2' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$sep = [System.IO.Path]::DirectorySeparatorChar
# Colours without red and green (lessons L35): cyan = OK, yellow = attention, magenta = problem.
$Ok = 'Cyan'
$Warn = 'Yellow'
$Bad = 'Magenta'

# What each file of the change does, in the words of the report.
$About = @{
    'worker.js' = 'L410 2/1: «δώρο για γυναίκα / άντρα / παιδί» φέρνει αληθινά δώρα από το σωστό site, «δώρο για Μανώλη» και κάθε όνομα των σελίδων γιορτών βρίσκει προϊόντα· στο gearworld.gr ο επισκέπτης από Κύπρο βλέπει (αναζήτηση, επιλογές, γραμμή πάνω) όσα στέλνουν στην Κύπρο· οι κωδικοί κάθε χώρας μόνο στους δικούς της επισκέπτες· κουμπί Google Play και σε Γερμανία, Ολλανδία · L388 29/12: στο gearworld.gr οι «βασιλόπιτα», «ρεβεγιόν», «φόρεμα Πρωτοχρονιάς», «δώρο Πρωτοχρονιάς» και «δώρο για <όνομα>» βρίσκουν πια προϊόντα (ταψιά, σερβίτσια, φορέματα, τα προϊόντα της σελίδας δώρων)· L387: το Hub αρνείται αποστολή ειδοποιήσεων με χαλασμένη λίστα γλωσσών · L370 24/12: η αναζήτηση περιμένει κάθε site έως 7 δευτ. (ήταν 4,5) και ξαναρωτά μία φορά, έως 3 δευτ., όποιο site έλειψε· όλα μέσα σε 12 δευτ., και η απάντηση γράφει ποια ρωτήθηκαν δεύτερη φορά (retried_sites) · L361 23/12: στην αρχική του gearworldhub.com και του gearworld.gr φεύγει η κάρτα «Compare prices, for you or as a gift / What are you looking for?» (υπάρχει πιο κάτω), και όταν υπάρχει άρθρο: «Blog» («Άρθρα» στο gearworld.gr) στο μενού πάνω μετά το «Gift finder» και, στη θέση της κάρτας, τα 3 νεότερα άρθρα με link στον τίτλο τους · L350 21/12: στο gearworld.gr, κάτω από την αναζήτηση, το κουτί «Ποιος γιορτάζει» (οι γιορτές των /dora/ των επόμενων 21 ημερών, έως 3, με link σε κάθε σελίδα και στο /video/)· το gearworldhub.com δεν αλλάζει · L336: gearworld.gr με «ιστοσελίδες» στην περιγραφή (και og:description), στο μικρό τίτλο και στο κείμενο κάτω από την αναζήτηση · L332: η γραμμή της εφαρμογής: το κουμπί App Store μόνο για Ηνωμένο Βασίλειο και Ελλάδα (η Ελλάδα με το ελληνικό App Store στο link), χωρίς αυτό για Κύπρο, Πολωνία και ΗΠΑ (μόνο Google Play), όλη η γραμμή έξω για τις άλλες χώρες· η σελίδα για το Ηνωμένο Βασίλειο μένει ίδια με το αρχείο · L323: στο gearworld.gr χωρίς τους 5 αγγλικούς οδηγούς δώρων και το /christmas-delivery/: μία ελληνική γραμμή χωρίς link στη θέση τους, και τα /guides/... και /christmas-delivery/ του gearworld.gr πάνε στην ελληνική αρχική #gifts (302)· το gearworldhub.com δεν αλλάζει · L312: τίτλος του gearworld.gr «Gear World – Σύγκριση τιμών για ό,τι ψάχνετε» · L293: το gearworld.gr, η ελληνική σελίδα του Gear World από τον ίδιο Worker - ελληνικά από τον server για όλους (και για τη Google), χώρα Ελλάδα για αναζήτηση, «Picked from», μπάρα Mega Stores και μπάρα χώρας, canonical gearworld.gr, μόνο «Gear World», δικό του robots.txt και sitemap.xml, το www.gearworld.gr και το gearworldhub.com/gr/ στέλνουν στο gearworld.gr · L305: στο gearworld.gr κάθε ελληνική σελίδα (αρχική, «Σχετικά», «Η λίστα μου», πολιτικές, επικοινωνία) βγαίνει ελληνική από τον server: κείμενα, κουμπιά, ετικέτες, τίτλος, περιγραφή, το μενού γλώσσας στα Ελληνικά, το ελληνικό σήμα Google Play και η ελληνική προεπισκόπηση για Viber/Facebook (og:*, εικόνα og-gr.jpg)· το gearworldhub.com μένει όπως είναι · L357 23/12: το κουμπί App Store και για Κύπρο, Πολωνία, ΗΠΑ και Γερμανία (η Γερμανία μόνο App Store, χωρίς Google Play), με το App Store της χώρας στο link · οι κωδικοί (/hub-deals.json) μόνο της χώρας του επισκέπτη: στο gearworld.gr και εκτός UK δεν φαίνονται πια οι κωδικοί του UK σε £ · στην αναζήτηση, προϊόν με «έλεγξε τιμή και διαθεσιμότητα» πιο κάτω από ένα ίδιο με φρέσκια τιμή'
    'photo-search.js' = 'κρατά το μοντέλο της μετάφρασης της αναζήτησης (ίδιο με της φωτογραφίας) και διαβάζει την απάντησή του σε κάθε μορφή (L173)· η αναζήτηση με φωτογραφία δεν αλλάζει'
    'security.js'           = 'νέο αρχείο: έλεγχος Turnstile, ημερήσια όρια του δικτύου (εγγραφές, μεταφράσεις), headers (L106)'
    'mailerlite.js'         = 'η φόρμα του Hub θέλει το token του Turnstile· ημερήσιο όριο εγγραφών για όλο το δίκτυο, μικρό δικό της για την εφαρμογή (L106) · L255: οι εγγραφές με γλώσσα pl-PL (από το Hub και από τα sites) κρατούν pl-PL αντί για en-GB'
    'members.js'            = 'η φόρμα «Get deal updates» των sites: το Hub ελέγχει το token του Turnstile κάθε site, ίδιο ημερήσιο όριο, ημερήσιο όριο μεταφράσεων για τα sites (/internal/ai-slot) (L106)'
    'remind.js'             = 'νέο αρχείο: «Remind me on 27 Nov» των sites (L182): πρώτα στη D1 (πίνακας remind_signups, χωριστό εργαλείο gwh-remind-d1.ps1), μετά στο MailerLite μόνο στην ομάδα «Gear World Remind me 27 Nov»· κλειστό χωρίς τον πίνακα και μετά τις 27/11· το cron σβήνει τις γραμμές από 28/11'
    'public/email-signup.js' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · το κουτί email λέει τι στέλνει: κωδικούς που δημοσιεύουν τα καταστήματα και νέα των sites, όχι «prices we''ve checked», 11 γλώσσες (L107)· Turnstile όταν αρχίζει η φόρμα (L106) · L182: το μικρό παράθυρο εγγραφής στην αρχική (κάτω στην οθόνη, μετά τα cookies, 30 δευτ. ή στη μέση, μία φορά τον μήνα, ποτέ μετά την εγγραφή), με τον τίτλο και τη συγκατάθεση του κουτιού · L255: τα κείμενα του κουτιού και του μικρού παραθύρου και στα Πολωνικά (12 γλώσσες)'
    'photos-blocked.js'     = 'νέο αρχείο (L303): τα 15 ελληνικά καταστήματα που οι φωτογραφίες τους δεν φορτώνουν (έλεγχος Cloudflare)· στην αναζήτηση πάνε μετά από όσα έχουν φωτογραφία, ποτέ στις επιλογές, στον βοηθό δώρων και στο «Είδες στο βίντεο»· τίποτα δεν κρύβεται'
    'public/og-hub.jpg' = 'L312: η εικόνα προεπισκόπησης του gearworldhub.com γράφει «Compare prices» αντί για «Gift ideas» (1200x630)'
    'public/blog-air-fryer-scene.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-allagi-dorou.jpg' = 'νέο αρχείο (L374, Blog · Άρθρα 25/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-friteza-aeros-posa-litra.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-giortes-ianouariou-2027.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-january-2027-scene.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-january-sales-2027.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-unwanted-gift-return.jpg' = 'νέο αρχείο (L374, Blog · Άρθρα 25/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-unwanted-gift-scene.jpg' = 'νέο αρχείο (L374, Blog · Άρθρα 25/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-argies-pasxa-2027.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-electric-blanket-cost.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-electric-blanket-scene.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-ilektriki-kouverta-revma.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-isothermika.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-kettlebell-posa-kila.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-thermals-base-layer.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-thermals-scene.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-walking-pad-scene.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-walking-pad.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-window-condensation-scene.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-window-condensation.jpg' = 'νέο αρχείο (L379, Blog · Άρθρα 27/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-afygrantiras-posa-litra.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-air-fryer-sausages-scene.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-air-fryer-sausages.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-cabin-bag-scene.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-cabin-bag-size-2027.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-jump-start-car.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-jump-start-scene.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-mpataria-aytokinitou.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-mpiftekia-air-fryer.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-winter-duvet-scene.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-winter-duvet-tog.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-xeiraposkevi-2027.jpg' = 'νέο αρχείο (L391, Blog · Άρθρα 29/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-what-size-air-fryer.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-winter-site-kit.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-winter-site-scene.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/blog-xeimerines-ekptoseis-2027.jpg' = 'νέο αρχείο (L361, Blog · Άρθρα 23/12): εικόνα άρθρου 1400x788, μπλε και πορτοκαλί, για το gearworldhub.com και το gearworld.gr'
    'public/og-gr.jpg' = 'L312: η εικόνα προεπισκόπησης του gearworld.gr γράφει «Σύγκριση τιμών» αντί για «Ιδέες για δώρα» (1200x630)'
    'gr-lists.js'           = 'L410 2/1: στη /video/ 4–10/1 τα 84 προϊόντα των 28 βίντεο· νέες σελίδες /dora/antonis/, /dora/thanasis/, /dora/tasos/, /dora/grigoris/· στη /dora/fotis/ το φωτιστικό Viper αντί για το χριστουγεννιάτικο σετ · L390 29/12: στη /video/ τα 3 προϊόντα της βασιλόπιτας (Τετ 30/12) και η λίστα 4–10/1 (19 προϊόντα, φαίνεται από Δευ 4/1)· 3 νέα προϊόντα στις /dora/fotis/ και /dora/giannis/ · L350 21/12: νέα σελίδα /dora/fotis/ (11 προϊόντα, 12 ονόματα της GR · Γιορτές), στη /dora/christos/ το πορτοφόλι Sergio Valentini και το γούρι μπρελόκ αντί για την κουρευτική και το Autoglym, στη /dora/vasilis/ τα γάντια Guess αντί για την κουρευτική · νέο αρχείο (L309): οι λίστες της GR για τις σελίδες του gearworld.gr (4 σελίδες γιορτών: Βασίλης, Γιάννης, Χρήστος, Στέφανος· «Είδες στο βίντεο» της εβδομάδας 7/12)· τιμές και αποστολή πάντα ζωντανά από τα sites· αντικαταστάτης μόνο από την ίδια υποκατηγορία, όχι κάτω από τη μισή τιμή · L351 21/12: «Είδες στο βίντεο;» της εβδομάδας 21-27/12 (91 προϊόντα της GR · Social) στη /video/, η εβδομάδα 14/12 στη /video/2026-12-14/'
    'public/gr-copy.js'     = 'νέο αρχείο (L309): το κουμπί «Αντιγραφή» δίπλα στις ευχές των σελίδων γιορτών του gearworld.gr'
    'gr-texts.js'           = 'νέο αρχείο (L305): τα ελληνικά κείμενα του gearworld.gr από τον server (φτιάχνεται από το tools/gwh-gr-texts.mjs με τα ελληνικά που έχουν ήδη τα scripts του Hub και τα νομικά κείμενα el-GR)· έτσι η Google, η Bing, ο έλεγχος του Microsoft Ads, το Viber και το Facebook βλέπουν ελληνικά, όχι αγγλικά · L370 24/12: στην αρχική του gearworld.gr «υπολογιστές για παιχνίδια», «ακουστικά», «φορητοί υπολογιστές», «κάμπινγκ» αντί για «gaming PC», «headsets», «Laptop», «camping»'
    'gr-pages.js'           = 'νέο αρχείο (L302): οι ελληνικές σελίδες του gearworld.gr για τη Google, «Είδες στο βίντεο;» (/video/) και «Δώρο για τη γιορτή του …» (/dora/<όνομα>/), με τα προϊόντα που διάλεξε η GR, ζωντανά από τα sites (?ids=), μόνο όσα στέλνουν στην Ελλάδα, σε €, με «τιμή ελέγχου»· κάθε κάρτα ανοίγει τη σελίδα του προϊόντος στα ελληνικά, ποτέ /out/ ή /go/· στον χάρτη του gearworld.gr · L344 21/12: στις /dora/ και /video/ τα ονόματα των προϊόντων και οι ευχές γράφονται σκούρα (#0b2a4a) πάνω στις λευκές κάρτες, και η γραμμή «Γιορτάζει» ανοιχτή (#c9d4e3) πάνω στο σκούρο φόντο, όλα πάνω από 4,5:1 (πριν: σχεδόν λευκά πάνω σε λευκό, 1,07:1)· νέα έκδοση στο κλειδί της cache, ώστε η νέα σελίδα να φαίνεται αμέσως · L350 21/12: το κουτί «Ποιος γιορτάζει» (grNameDayBox) και «Δες το προϊόν» στις κάρτες των /dora/ και /video/ · L351: έως 96 προϊόντα την εβδομάδα (GR_VIDEO_MAX) · L357: στις /dora/ ο αριθμός «N ιδέες» της εισαγωγής μετρά τις κάρτες που φαίνονται σήμερα · νέα έκδοση στο κλειδί της cache (20261223-l357) · L370 24/12: και η περιγραφή (για τη Google) μιας σελίδας γιορτής μετρά όσες ιδέες φαίνονται σήμερα (/dora/stefanos/: 9, όχι 10)· νέα έκδοση στο κλειδί της cache (20261227-l370) · L390 29/12: οι σελίδες γιορτής δείχνουν ως 14 προϊόντα (ήταν 12) · L410 2/1: νέα σελίδα /ekptoseis/ (χειμερινές εκπτώσεις 11/1–27/2, κείμενα της GR) με κουτί στην αρχική μόνο εκείνες τις μέρες· το έτος στο κάτω μέρος αλλάζει μόνο του· «σύνδεσμο μιας ιστοσελίδας»'
    'blog.js'               = 'νέο αρχείο (L359): το blog του gearworldhub.com/blog/ (αγγλικά) και του gearworld.gr/blog/ (ελληνικά), από τον πίνακα blog_articles της D1 του Hub (χωριστό εργαλείο gwh-blog-d1.ps1, «ΕΓΚΡΙΝΩ BLOG HUB ΚΑΙ GEARWORLD.GR»). Τα άρθρα τα γράφει η «Blog · Άρθρα»· μόνο απλό κείμενο, links μόνο στα δικά μας domains, ποτέ /out/ ή /go/· εικόνα μόνο δική μας· κάρτες [[product:cgw-123]] ζωντανά από τα sites (GB / GR), κρυμμένες χωρίς απόθεμα ή αποστολή · L361: η κάρτα της αρχικής με τα 3 νεότερα άρθρα και το link «Blog» του μενού (μόνο με άρθρο) · L363: οι μεταφράσεις στο gearworldhub.com/blog/<γλώσσα>/<slug>/ (11 γλώσσες), λίστα ανά γλώσσα και φανερό «Language / Γλώσσα» σε κάθε άρθρο· το gearworld.gr μένει μόνο ελληνικό · L378 25/12: ο κατάλογος του blog για το Google στο gearworldhub.com/blog/sitemap.xml (αγγλικά άρθρα και μεταφράσεις, με τις άλλες γλώσσες του καθενός)· ο gwh-sitemap δεν αλλάζει · L362 23/12: στο gearworld.gr τα 3 νεότερα άρθρα πρώτα, ακριβώς κάτω από την αναζήτηση, και μετά το «Ποιος γιορτάζει»· το gearworldhub.com δεν αλλάζει · L410 2/1: «Αρχική / Άρθρα /» και «σύνδεσμο μιας ιστοσελίδας» στα ελληνικά· το έτος στο κάτω μέρος αλλάζει μόνο του'
    'push.js'               = 'L387 29/12: η αποστολή ειδοποιήσεων αρνείται κενή ή χαλασμένη λίστα γλωσσών, χωρών ή ειδών (πριν σήμαινε «σε όλους») · νέο αρχείο (L373): ειδοποιήσεις: η κάρτα «Θέλω ειδοποιήσεις» / «Yes, notify me» στην αρχική του gearworldhub.com και του gearworld.gr (κρυμμένη μέχρι να μπορεί ο browser), /api/push/* για browser και εφαρμογή (Expo), /sw.js, αποστολή μόνο με το κλειδί του εργαλείου· πίνακας push_subscriptions (migrations/0006_push.sql)'
    'day-pick.js'           = 'νέο αρχείο (L367): η κάρτα της ημέρας στην αρχική του gearworldhub.com (αγγλικά, κάτω από την αναζήτηση) και του gearworld.gr (ελληνικά, μετά τα άρθρα): ένα προϊόν που διαλέγει κάθε μέρα ένα site για τη χώρα του επισκέπτη (/api/day-pick των sites), «Pick of the day / Επιλογή της ημέρας» με «Below RRP» ή «Idea of the day / Ιδέα της ημέρας»· link μόνο στη σελίδα του προϊόντος μέσα από το /pick/<site>-<id>/ του Hub (μέτρηση), ποτέ /out/ ή /go/· χωρίς απάντηση από τα sites δεν μπαίνει κάρτα'
    'poster-scan.js'        = 'η μέτρηση των αφισών (ίδια με αυτή που μπήκε με το POSTER STATS)'
    'public/index.html' = 'L410: νέα ?v= για το hub-v2.js · L336: «WHAT ARE YOU LOOKING FOR?», μενού «Our sites», «Search all our sites», «Picked from 8 of our sites», τίτλος «Compare Prices Across All Our Sites» και νέα ?v= των scripts · L332: στη γραμμή της εφαρμογής το επίσημο κουμπί «Download on the App Store» της Apple πριν από το Google Play, με link στη σελίδα του Gear World στο App Store, χωρίς το κουμπί κλεισίματος · νέα ?v= για τα hub-v2.js και hub-v2.css · L323: νέα ?v= για το hub-v2.js · L312: τίτλος «Gear World Hub – Compare Prices Across All Our Sites» και περιγραφή με σύγκριση τιμών · L293: η αρχική λέει και τις δύο διευθύνσεις (hreflang el-GR = gearworld.gr, en-GB και x-default = gearworldhub.com) · νέα ?v= για translations.js και hub-look.js · L305: προεπισκόπηση για Viber, Facebook, WhatsApp και X (og:* και twitter:*, εικόνα og-hub.jpg)'
    'public/legal/i18n/el-GR.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα el-GR για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/de-DE.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα de-DE για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/fr-FR.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα fr-FR για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/it-IT.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα it-IT για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/es-ES.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα es-ES για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/pt-PT.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα pt-PT για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/nl-NL.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα nl-NL για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/sq-AL.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα sq-AL για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/ro-RO.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα ro-RO για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/ru-RU.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα ru-RU για το legal.js (L176) · L182: οι νέες γραμμές του απορρήτου και των cookies (μικρό παράθυρο, Remind me) και «Last updated: 18 November 2026» · L218: η νέα γραμμή gwh2-app-closed των cookies και «Last updated: 23 November 2026» · L222: ξανά «The Hub itself has no affiliate links» στο disclosure και στο απόρρητο, τα cookies χωρίς το Sovrn, έφυγε η «μόνη εξαίρεση» (κάρτα «Featured pick»), «Last updated: 24 November 2026» (έφυγαν οι 17, 18 και 23 Νοεμβρίου) · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/legal/i18n/pl-PL.json' = 'νέο αρχείο: τα κείμενα των νομικών σελίδων στα Πολωνικά για το legal.js (L255), τα ίδια αγγλικά κείμενα της 24ης Νοεμβρίου 2026 με τα ίδια links · L332: «Last updated: 17 December 2026» (η μέρα που μπήκε live) στη θέση της 7ης Δεκεμβρίου, χωρίς τη γραμμή για την κλειστή γραμμή της εφαρμογής · L336: «the site cards», και στα ελληνικά «ιστοσελίδα» αντί για «site»'
    'public/analytics.js' = 'L255: το μήνυμα των cookies (Google) και στα Πολωνικά'
    'public/legal/legal.js' = 'L336: νέα VERSION 20261218-sites1, για να φορτώνονται τα νέα λεξικά · L332: νέα VERSION για τα λεξικά (η νέα ημερομηνία των cookies) · L293: στο gearworld.gr οι ελληνικές πολιτικές λένε μόνο «Gear World» και αναφέρουν και τη διεύθυνση gearworld.gr · L305: η σημείωση «Αυτή είναι μετάφραση» μία φορά (στο gearworld.gr τη γράφει ήδη ο server)'
    'public/about/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L332: νέα ?v= για το legal.js · L293: νέα ?v= για το legal.js (gearworld.gr)'
    'public/about/about.js' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · το ίδιο κείμενο για το Sovrn Commerce σε 11 γλώσσες (L176)· χωρίς δική του επιλογή γλώσσας ο επισκέπτης βλέπει τη σελίδα στη γλώσσα της χώρας του, όπως την αρχική (L175)· η σελίδα /about/ στη γλώσσα που διάλεξε ο επισκέπτης, 11 γλώσσες (νέο αρχείο, L101) · L222: το ίδιο κείμενο χωρίς το Sovrn Commerce σε 11 γλώσσες · L255: η σελίδα /about/ και στα Πολωνικά (12 γλώσσες)'
    'public/privacy/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L332: νέα ?v= για το legal.js · L293: νέα ?v= για το legal.js (gearworld.gr)'
    'public/cookies/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L332: νέα ?v= για το legal.js · η γραμμή gwh2-app-closed έφυγε (η γραμμή της εφαρμογής δεν κλείνει πια) και «Last updated: 17 December 2026» (η μέρα που μπήκε live) · L293: νέα ?v= για το legal.js (gearworld.gr)'
    'public/affiliate-disclosure/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L332: νέα ?v= για το legal.js · L293: νέα ?v= για το legal.js (gearworld.gr)'
    'public/hub-v2.css'     = 'L332: το κουμπί App Store 40 px (όσο το ορατό μέρος του Google Play), χωρίς το ✕ · L282: η μπάρα Mega Stores μικρότερη (46/56/64 px) · στο κινητό το Pets και το Stores μικρά, το ένα δίπλα στο άλλο (όπως οι άλλες κάρτες)· κάτω από 380 px εικόνα 40 px και τίτλος 13 px, ώστε το «Καταστήματα» να χωράει σε μία γραμμή (L166) · L182: η εμφάνιση του μικρού παραθύρου εγγραφής (έως 30% της οθόνης στο κινητό, πάνω από τη μπάρα αναζήτησης) · L192: η εμφάνιση της μπάρας Mega Stores: στο κινητό όσο 2 κάρτες κόσμων δίπλα-δίπλα (72 px ύψος), στον υπολογιστή όσο 7 κάρτες (όλο το πλάτος) και μισό ύψος κάρτας (145 px), οι κάρτες 7 ανά γραμμή (13 κόσμοι + Stores = 2 γραμμές), ύψους 290 px· τα ονόματα κυλούν μόνο με CSS, σταματούν όταν περνά το ποντίκι ή η εστίαση, ακίνητα με «λιγότερη κίνηση»· λογότυπα σε λευκό πλαίσιο, ποτέ τεντωμένα ή κομμένα · L218: η εμφάνιση της γραμμής Google Play (κουμπί 60 px, στο κινητό 54 px, ✕ 44 px)'
    'public/hub-v2.js' = 'L410 2/1: οι κωδικοί με ποσοστό φαίνονται ως «Με κωδικό» με τη λήξη τους (χωρίς ποσοστό, L107), μία κάρτα ανά κατάστημα · L336: «13 ΙΣΤΟΣΕΛΙΔΕΣ · ΜΙΑ ΑΝΑΖΗΤΗΣΗ», «Τι ψάχνετε;», «Αναζήτηση σε όλες τις ιστοσελίδες μας» σε 12 γλώσσες · L332: η γραμμή της εφαρμογής δείχνει το App Store σε iPhone και iPad (χωρίς Google Play) και το Google Play σε Android (χωρίς App Store), τα δύο σε υπολογιστή· χωρίς κουμπί κλεισίματος (μένει πάντα, ένα παλιό «κλειστό» σβήνεται)· το κουμπί της Apple στη γλώσσα του επισκέπτη (11 γλώσσες, τα Αλβανικά αγγλικά) και τα λόγια του σε 12 γλώσσες · L323: στο gearworld.gr χωρίς τα κουμπιά των οδηγών δώρων στην κάρτα της εποχής (PC) · L312: το μπάνερ των Χριστουγέννων «Compare prices, for you or as a gift» με κουμπί προς τα 13 Gear Worlds (οι 5 οδηγοί δώρων μένουν) · L282: η κάρτα του gift finder είναι η νέα κάρτα (hub-look.js), «Codes & campaigns» αντί για «Deals» σε 12 γλώσσες, χωρίς τη γραμμή «Big stores in one place» · το όνομα της καμπάνιας μιας προσφοράς στη γλώσσα του επισκέπτη, όπως στο λεξικό του site της (campaignNames, L176)· η κάρτα «Featured pick» σε 11 γλώσσες (το κατάστημα και το site του αμετάφραστα), και ένα link προς ένα από τα 13 sites παίρνει τη γλώσσα που διάλεξε ο επισκέπτης στο Hub (?lang=) τη στιγμή που πατιέται (L174)· όλα τα άλλα όπως είναι live · L188: τα κείμενα του link Black Friday σε 11 γλώσσες · L192: τα κείμενα της μπάρας Mega Stores σε 11 γλώσσες (megaLine, megaNames· τα ονόματα των καταστημάτων αμετάφραστα) · L218: η γραμμή Google Play: φαίνεται εκτός από iPhone/iPad και αν ο επισκέπτης την έκλεισε, το κουμπί της Google στη γλώσσα του επισκέπτη, κείμενα σε 11 γλώσσες · L222: τα κείμενα της κάρτας «Featured pick» (featured*) έφυγαν · L254: τα κείμενα του link «Christmas delivery» σε 11 γλώσσες (xdLead, xdLink) · L255: όλα τα κείμενα και στα Πολωνικά (12 γλώσσες)· στα Πολωνικά το κουμπί Google Play μένει το αγγλικό, με τις αγγλικές λέξεις του (δεν υπάρχει πολωνικό αρχείο της Google στο play/) · L282 (6/12, ιδέα Α): η εποχή σε μία γραμμή κειμένου κάτω από τα προϊόντα, χωρίς βίντεο· από 25/12 αντίστροφη μέτρηση για την Πρωτοχρονιά (12 γλώσσες) · το κουμπί «See the deals» γίνεται «See codes and campaigns» (12 γλώσσες, όπως στην εφαρμογή, L107) · 7/12: τα 5 κουμπιά των οδηγών δώρων στην κάρτα των Χριστουγέννων (υπολογιστής, 12 γλώσσες)'
    'public/play/google-play-en.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Αγγλικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-el.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Ελληνικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-de.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Γερμανικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-fr.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Γαλλικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-it.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Ιταλικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-es.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Ισπανικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-pt.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Πορτογαλικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-nl.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Ολλανδικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-ro.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Ρουμανικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/google-play-ru.png' = 'νέο αρχείο: το επίσημο κουμπί «Get it on Google Play» της Google (Ρωσικά), όπως το δίνει η Google, χωρίς καμία αλλαγή (L218)'
    'public/play/app-store-en.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Αγγλικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-el.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Ελληνικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-de.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Γερμανικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-fr.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Γαλλικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-it.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Ιταλικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-es.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Ισπανικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-pt.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Πορτογαλικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-nl.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Ολλανδικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-pl.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Πολωνικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-ro.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Ρουμανικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/play/app-store-ru.svg' = 'νέο αρχείο: το επίσημο μαύρο κουμπί «Download on the App Store» της Apple (Ρωσικά), όπως το δίνουν τα marketing tools της Apple, χωρίς καμία αλλαγή (L332)'
    'public/mega/joybuy.png' = 'νέο αρχείο: το επίσημο λογότυπο του Joybuy για τη μπάρα Mega Stores, όπως το δίνει το προφίλ του στο Awin, χωρίς αλλαγή (L192)'
    'public/mega/tooled-up.png' = 'νέο αρχείο: το επίσημο λογότυπο του Tooled Up για τη μπάρα Mega Stores, όπως το δίνει το προφίλ του στο Awin, χωρίς αλλαγή (L192)'
    'public/mega/my-tool-shed.png' = 'νέο αρχείο: το επίσημο λογότυπο του My Tool Shed για τη μπάρα Mega Stores, όπως το δίνει το προφίλ του στο Awin, χωρίς αλλαγή (L192)'
    'public/mega/pchub-uk.png' = 'νέο αρχείο: το επίσημο λογότυπο του PCHUB.UK για τη μπάρα Mega Stores, όπως το δίνει το προφίλ του στο Awin, χωρίς αλλαγή (L192)'
    'public/mega/gs-workwear.jpg' = 'νέο αρχείο: το επίσημο λογότυπο του GS Workwear (το λογότυπο γράφει «Goldstar Workwear») για τη μπάρα Mega Stores, όπως το δίνει το προφίλ του στο Awin, χωρίς αλλαγή (L192)'
    'public/mega/back-to-the-office.png' = 'νέο αρχείο: το επίσημο λογότυπο του Back to the Office για τη μπάρα Mega Stores, όπως το δίνει το προφίλ του στο Awin, χωρίς αλλαγή (L192)'
    'public/hub-stores.jpg' = 'η φωτογραφία της κάρτας «Stores»: οι φωτογραφίες 4 κόσμων μαζί (Pexels, ήδη στο Hub)'
    'public/stores/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · νέα σελίδα /stores/: τα μεγάλα καταστήματα ανά χώρα παράδοσης (L166)'
    'public/stores/stores.css' = 'η εμφάνιση των σελίδων /stores/ (νέο αρχείο, L166)'
    'public/stores/stores.js' = 'κρύβει μόνο του κωδικό, έκπτωση ή μπάνερ που έληξε (νέο αρχείο, L166)'
    'public/christmas-delivery/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · νέα σελίδα /christmas-delivery/ «Will it arrive before Christmas?» (L254): ο επισκέπτης διαλέγει χώρα και βλέπει μόνο τις ημερομηνίες που δημοσίευσαν οι μεταφορείς (Royal Mail, ελεγμένες 30/11) και τα καταστήματα, η καθεμία με την ημέρα ελέγχου, και links μόνο σε σελίδες Gear World'
    'public/christmas-delivery/christmas.js' = 'νέο αρχείο: η λίστα χωρών της σελίδας /christmas-delivery/ (δείχνει μόνο τη χώρα που διάλεξε ο επισκέπτης, τίποτα δεν αποθηκεύεται, L254)'
    'public/christmas-delivery/christmas.css' = 'νέο αρχείο: η εμφάνιση της σελίδας /christmas-delivery/ (μπλε και πορτοκαλί, τίποτα δεν κινείται, L254)'
    'public/black-friday/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · νέα σελίδα /black-friday/ (L188): ημερομηνίες Black Friday 27/11 και Cyber Monday 30/11, 6 καταστήματα που ξεκίνησαν (από τα emails τους) και 9 κωδικοί/κουπόνια με λήξη, μόνο links Gear World· από 27/11 το Price Watch · L211: κάθε κατάστημα και κωδικός με data-delivers (πού παραδίδει), έφυγε ο κωδικός EARLYBF10 του Angel Barocco (έληξε 21/11) · L254: έφυγαν όσα έληξαν στις 30/11 (SGS Engineering, Omlet, Joybuy και τα 2 κουπόνια του)'
    'public/stores/joybuy/index.html' = 'σελίδα Joybuy: UK, 4 εκπτώσεις έως 31/12, 12 sites (L166)'
    'public/stores/aliexpress-pl/index.html' = 'σελίδα AliExpress PL: μόνο Πολωνία, 12 sites με ?for=pl (L166)'
    'public/stores/tooled-up/index.html' = 'σελίδα Tooled Up: UK, κωδικοί CLAIMFIFTY και CLAIMSEVFY έως 6/12, 4 sites (L166)'
    'public/stores/pchub-uk/index.html' = 'σελίδα PCHUB.UK: UK, 2 sites (L166)'
    'public/stores/gs-workwear/index.html' = 'σελίδα GS Workwear: UK, 2 sites (L166)'
    'public/stores/back-to-the-office/index.html' = 'σελίδα Back to the Office: UK, 6 sites (L166)'
    'public/stores/my-tool-shed/index.html' = 'σελίδα My Tool Shed: UK, κωδικοί CLAIMFIFTY και CLAIMSEVFY έως 6/12, 2 sites (L166)'
    'public/stores/dhgate/index.html' = 'σελίδα DHgate: UK, παιδικές μπότες στο Kids (L166)'
    'public/gear-world-camera.js' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · κάθε κάρτα της αναζήτησης με φωτογραφία λέει «<κατάστημα> delivers to: …» (L153) · L255: τα κείμενα της αναζήτησης με φωτογραφία και στα Πολωνικά'
    'public/app.js' = 'L282: τα αποτελέσματα της αναζήτησης με τη νέα κάρτα (σελίδα του προϊόντος στο site, «+ Save») · κάθε κάρτα της αναζήτησης λέει «<κατάστημα> delivers to: …» κάτω από το κατάστημα (L153)'
    'public/styles.css'     = 'φεύγουν οι κανόνες της κάρτας «Sell Your Business» (.gwh-business-*) και τα σχόλια «shop» (το αρχείο δεν το φορτώνει η σελίδα· μένει για τα παλιά εργαλεία) (L103)'
    'public/contact/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L332: νέα ?v= για το legal.js · L293: νέα ?v= για το legal.js (gearworld.gr)'
    'public/guides/guides.css' = 'η εμφάνιση των οδηγών δώρων: «RRP» αντί για διαγραμμένη τιμή και «n% below» (L107)'
    'public/guides/index.html' = 'L109 2/1: οι ημερομηνίες ελέγχου των οδηγών · L109 30/12: «Prices checked between 17 Dec 2026 and 30 Dec 2026» · L109 28/12: «Prices checked between 15 Dec 2026 and 27 Dec 2026» · L109 21/12: «Prices checked between 7 Dec 2026 and 19 Dec 2026» · L109 18/12: «Prices checked between 7 Dec 2026 and 18 Dec 2026» · L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L109 15/12: «Prices checked between 7 Dec 2026 and 15 Dec 2026», ο τίτλος του οδηγού για παιδιά «from £12 to £80» · L109 14/12: «Prices checked between 7 Dec 2026 and 14 Dec 2026» · οι οδηγοί δώρων: «Prices checked between 15 Nov 2026 and 21 Nov 2026», «for him, from £19», «for her, from £19», «for kids, by age, from £16» (L119, L211)'
    'public/guides/christmas-gifts-for-him/index.html' = 'L109 2/1: σκούφος Fila £27.26 και κασκόλ Hechter £42.10 αντί για δύο που έφυγαν από το Sneakin UK, μανικετόκουμπα Suitable £24.95 αντί για τη γραβάτα Santoro (τιμή ελέγχου 17/12), backpack Eastpak £47.45 όπως το site · L109 30/12: Calvin Klein card holder £21.04, Colorful Standard scarf £43.44 και Eastpak backpack £49.15 όπως το site, τίτλος «from £19 to £160» · L109 28/12: Napapijri beanie £29.72, Colorful Standard scarf £39.06 και Eastpak backpack £47.45 όπως το site · L109 21/12: Calvin Klein card holder £17.62 και backpack £49.30 όπως το site, τίτλος «from £17 to £160» · L109 18/12: Calvin Klein card holder £23.30 όπως το site · L109 15/12: Calvin Klein card holder £21.50 και backpack £59.50 όπως το site· Bvlgari Man Rain Essence αντί για το Narciso Rodriguez (έκλεισε στο site) · οδηγός δώρων για εκείνον, τιμές του Men''s Gear World στις 21/11 (L211) · L216: νέο κομμάτι «Quick answers» (μία ερώτηση για κάθε ομάδα τιμών, π.χ. «What are some Christmas gifts for him under £25?», με απάντηση μόνο από τα προϊόντα του οδηγού, τις τιμές και τα καταστήματά τους) και τα ίδια ως FAQPage στα structured data, για τη Google και τους βοηθούς AI'
    'public/guides/christmas-gifts-for-her/index.html' = 'L109 2/1: Calvin Klein card holder £25.36 όπως το site · L109 30/12: Calvin Klein card holder £25.65 όπως το site · L109 25/12: Louboutin miniatures £76.00 όπως το site · L109 21/12: Calvin Klein card holder £24.75 και tote £73.94 όπως το site · L109 18/12: Calvin Klein card holder £26.01 και tote £78.26 όπως το site · L109 15/12: Calvin Klein card holder £24.81 και tote £74.14 όπως το site · L109 14/12: Louboutin miniatures £54.52, όπως το site μετά τη νυχτερινή ανανέωση · οδηγός δώρων για εκείνη, τιμές του Women''s Gear World στις 21/11 (L211) · L216: νέο κομμάτι «Quick answers» (μία ερώτηση για κάθε ομάδα τιμών, με απάντηση μόνο από τα προϊόντα του οδηγού) και τα ίδια ως FAQPage στα structured data, για τη Google και τους βοηθούς AI'
    'public/guides/christmas-gifts-for-kids/index.html' = 'L109 2/1: τηλεσκόπιο Science Mad £26.25 όπως το site · L109 30/12: Bluey guitar £12.99, LEGO DUPLO truck £34.99, Peppa Pig £8.99, LEGO AT-AT £59.99 και LEGO Minecraft £60.99 όπως το site, τίτλος «from £8 to £61» · L109 21/12: μόνο ο τίτλος του οδηγού για εκείνον στη λίστα των οδηγών («from £17») · L109 18/12: LEGO DUPLO Number Train £17.99 και LEGO AT-AT £59.99 όπως το site· το τηλεσκόπιο Science Mad! 50mm αντί για το K''NEX Creation Zone (έκλεισε στο site) · L109 15/12: Bluey £15.99, Cluedo £24.99, LEGO Minecraft £79.99 όπως το site· LEGO DUPLO Number Train, Peppa''s Bedroom και Machine Works Engine Kit αντί για 3 που έκλεισαν στο site · οδηγός δώρων για παιδιά, τιμές του Kids'' Gear World στις 21/11 (L211) · L216: νέο κομμάτι «Quick answers» (μία ερώτηση για κάθε ηλικία, με απάντηση μόνο από τα προϊόντα του οδηγού) και τα ίδια ως FAQPage στα structured data, για τη Google και τους βοηθούς AI'
    'public/guides/christmas-gifts-for-diy-lovers/index.html' = 'L109 30/12: Stanley FatMax claw hammer £38.95 αντί για το brick hammer και το ραδιόφωνο Makita από το My Tool Shed £155.95 (τα δύο παλιά είχαν τιμή ελεγμένη πριν από 15 μέρες) · L109 21/12: μόνο ο τίτλος του οδηγού για εκείνον στη λίστα των οδηγών («from £17») · L109 15/12: μόνο η γραμμή «Prices checked» · οδηγός δώρων για μάστορες, τιμές ελεγμένες 21/11 (L211) · L216: νέο κομμάτι «Quick answers» (μία ερώτηση για κάθε ομάδα τιμών, με απάντηση μόνο από τα προϊόντα του οδηγού) και τα ίδια ως FAQPage στα structured data, για τη Google και τους βοηθούς AI'
    'public/guides/christmas-gifts-for-travellers/index.html' = 'L109 30/12: μόνο οι τίτλοι των οδηγών για εκείνον και για παιδιά στη λίστα · L109 21/12: μόνο ο τίτλος του οδηγού για εκείνον στη λίστα των οδηγών («from £17») · L109 15/12: Antler 45L Discovery αντί για το Osprey Transporter 44L (έκλεισε στο site) · L109 14/12: Joules Duffle £25.50, όπως το site μετά τη νυχτερινή ανανέωση · οδηγός δώρων για ταξιδιώτες, τιμές ελεγμένες 15/11 (L211) · L216: νέο κομμάτι «Quick answers» (μία ερώτηση για κάθε ομάδα τιμών, με απάντηση μόνο από τα προϊόντα του οδηγού) και τα ίδια ως FAQPage στα structured data, για τη Google και τους βοηθούς AI'
    'public/translations.js' = 'L370: στα ελληνικά «υπολογιστές για παιχνίδια», «ακουστικά», «φορητοί υπολογιστές», «κάμπινγκ» · L336: «Οι ιστοσελίδες μας», «ΤΙ ΨΑΧΝΕΤΕ;», «Διαλέξτε ιστοσελίδα» και τα άλλα κείμενα με «ιστοσελίδες» σε 12 γλώσσες · L312: η περιγραφή της αρχικής σε 12 γλώσσες λέει «αναζητήστε και συγκρίνετε τιμές» (όχι «ιδέες για δώρα») · L293: στο gearworld.gr τα ελληνικά λένε μόνο «Gear World» (όχι «Hub») και ο τίτλος της σελίδας μένει ο ελληνικός'
    'public/robots.txt'     = 'L378 25/12: και δεύτερη γραμμή Sitemap, για τον κατάλογο του blog (/blog/sitemap.xml) · robots.txt του Hub: πρώτα «User-agent: SERankingBacklinksBot» με «Disallow: /» (L105), από κάτω ίδιο όπως ήταν, με τη γραμμή Sitemap: https://gearworldhub.com/sitemap.xml (το Cloudflare βάζει από πάνω τα Content Signals του)'
    'public/gearworldhub-indexnow-k7q4m9x2w5.txt' = 'το κλειδί του IndexNow (δημόσιο, έτσι δουλεύει το IndexNow)'
    'public/terms/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L332: νέα ?v= για το legal.js · L293: νέα ?v= για το legal.js (gearworld.gr)'
    'public/hub-bgw.jpg'    = 'η φωτογραφία της κάρτας Biker (Pexels, χωρίς μάρκες)'
    'public/hub-pgw.jpg'    = 'η φωτογραφία της κάρτας Gaming (Pexels, χωρίς μάρκες)'
    'public/hub-zgw.jpg'    = 'η φωτογραφία της κάρτας Pets (Pexels, χωρίς μάρκες)'
    'public/hub-deals.json' = 'L410 2/1: όσοι κωδικοί τρέχουν τώρα, με τη χώρα τους (Ηνωμένο Βασίλειο, Ελλάδα: Spartoo, ΗΠΑ, Γερμανία) · το όνομα της καμπάνιας και στις 10 άλλες γλώσσες από το λεξικό του site (campaignNames, L176)· οι προσφορές με ημερομηνία λήξης, από το promos.js, χωρίς τους κωδικούς Halloween του Joybuy και χωρίς ποσοστά στις εκπτώσεις (L107) · L255: και στα Πολωνικά (pl-PL) από το λεξικό του site'
    'public/seasonal/halloween.mp4' = 'Halloween (βίντεο) για το μπάνερ των προσφορών'
    'public/seasonal/halloween.jpg' = 'Halloween (σταθερή εικόνα) για το μπάνερ των προσφορών'
    'public/seasonal/black-friday.mp4' = 'Black Friday (βίντεο) για το μπάνερ των προσφορών'
    'public/seasonal/black-friday.jpg' = 'Black Friday (σταθερή εικόνα) για το μπάνερ των προσφορών'
    'public/seasonal/christmas.mp4' = 'Χριστούγεννα (βίντεο) για το μπάνερ των προσφορών'
    'public/seasonal/christmas.jpg' = 'Χριστούγεννα (σταθερή εικόνα) για το μπάνερ των προσφορών'
    'public/theme.js' = 'νέο αρχείο (L282): τα χρώματα σελίδας που διάλεξε ο επισκέπτης (Σκούρο ή Λευκό) πριν φανεί η σελίδα· μόνο στον browser του (localStorage «gwh-theme»), ποτέ cookie · L282 (6/12): λευκό για όλους από την αρχή, σκούρο μόνο αν το διαλέξει ο επισκέπτης'
    'public/hub-look.js' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L293: ο τίτλος της «Λίστας μου» στο gearworld.gr λέει μόνο «Gear World»'
    'public/hub-look.css' = 'L388 29/12: στο κινητό το μενού σπάει σε γραμμές και η γλώσσα πάει από κάτω, για να φαίνονται τα «Άρθρα» και «Σχετικά» · νέο αρχείο (L282): το νέο look (header με «My list» και «Settings», κάρτες, αποτελέσματα μέσα στη σελίδα, η σελίδα «My list») και τα λευκά χρώματα σελίδας· χωρίς κόκκινο/πράσινο, κουμπιά 44 px · L282 (6/12, ιδέα Α): τα 4 προϊόντα δίπλα στην αναζήτηση και η γραμμή της εποχής, σε Λευκό και Σκούρο · 7/12: στον υπολογιστή ο τίτλος και η αναζήτηση μένουν πάνω, στο ύψος του «Picked from» · 7/12 Επιλογή Β: στο κινητό τα προϊόντα αμέσως κάτω από την αναζήτηση, πριν από «Popular» · 7/12 υπολογιστής: η κάρτα της εποχής στην αριστερή στήλη, στο ύψος του «+ Save» της 2ης σειράς· «1 / 4» δίπλα στον τίτλο· εικόνες 72px, κουμπιά 38px, λιγότερο κενό· το κινητό ίδιο'
    'public/xmas-strip.js' = 'νέο αρχείο (L286): η λωρίδα Χριστουγέννων στη γλώσσα του επισκέπτη (12 γλώσσες, ίδια λόγια με τα sites) και το «×» που τη θυμάται'
    'public/xmas-strip.css' = 'νέο αρχείο (L286): η λωρίδα Χριστουγέννων, λεπτή και σταθερή, χρυσό και σκούρο μπλε (χωρίς κόκκινο/πράσινο)'
    'public/my-list/index.html' = 'L336: «ιστοσελίδες» αντί για «Gear Worlds / κόσμοι» σε 12 γλώσσες (ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ) · L293: νέα ?v= για το hub-look.js (gearworld.gr)'
}

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Hide-Ids([string]$Text) {
    $t = [regex]::Replace($Text, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b', '${1}-masked-id')
    return [regex]::Replace($t, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{28}\b', '${1}-masked-id')
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('GWH_HUB_V2_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('GWH_HUB_V2_{0}_{1}_{2}.txt' -f $Step.ToUpper(), $stamp, $n); $n++ }
    $text = Hide-Ids ($L -join "`r`n")
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude και πάτα Ctrl+V.' -ForegroundColor $Ok }
    exit $code
}

# Normalise an approval phrase: no accents, upper case, single spaces; Latin "EGKRINO" also accepted.
function Normalize-Phrase([string]$s) {
    $d = ([string]$s).Normalize([System.Text.NormalizationForm]::FormD)
    $sb = New-Object System.Text.StringBuilder
    foreach ($ch in $d.ToCharArray()) {
        if ([System.Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch) -ne [System.Globalization.UnicodeCategory]::NonSpacingMark) { [void]$sb.Append($ch) }
    }
    $t = ($sb.ToString().ToUpperInvariant() -replace '\s+', ' ').Trim()
    return ($t -replace '^EGKRINO ', 'ΕΓΚΡΙΝΩ ')
}

# -Approve may hold several phrases separated by ";" (one per change). Without it the phrase is typed.
function Confirm-Approval([string]$phrase) {
    $given = @()
    if ($Approve) { $given = @($Approve -split ';') }
    else {
        Write-Host ''
        Write-Host ('Για να συνεχίσω, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor $Warn
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        # Lines left over from the paste (an empty last line) would answer the prompt by themselves (8 Nov 2026).
        try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
        $given = @(Read-Host 'Έγκριση')
    }
    foreach ($g in $given) { if ((Normalize-Phrase $g) -eq (Normalize-Phrase $phrase)) { return $true } }
    return $false
}

# Runs wrangler through a temporary .cmd file, so output is plain text in Windows PowerShell 5.1.
function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$Retry) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $tries = 1
    if ($Retry) { $tries = 3 }
    $result = $null
    for ($try = 1; $try -le $tries; $try++) {
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-hubv2-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
        [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
        try {
            $out = @(& $cmdFile)
            $code = $LASTEXITCODE
        } finally {
            Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        }
        $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
        $result = @{ code = $code; text = $text }
        $network = $text -match '(?i)fetch failed|connectivity issue|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|code: 7403|code: 10000|Not currently importing anything'
        if ($code -eq 0 -or -not $network -or $try -eq $tries) { break }
        Say ('Πρόβλημα δικτύου με το Cloudflare. Ξαναδοκιμάζω σε {0} δευτερόλεπτα...' -f (5 * $try)) $Warn
        Start-Sleep -Seconds (5 * $try)
    }
    return $result
}

# The JSON array in wrangler's output. Windows PowerShell 5.1 gives a JSON array back as ONE object (the array):
# it is flattened here, so the items are real items (lessons L76).
function Get-JsonArray([string]$text) {
    $m = [regex]::Match($text, '(?m)^\s*\[')
    $j = $text.LastIndexOf(']')
    if (-not $m.Success -or $j -le $m.Index) { return $null }
    try { $parsed = ConvertFrom-Json -InputObject $text.Substring($m.Index, $j - $m.Index + 1) } catch { return $null }
    $items = New-Object System.Collections.ArrayList
    foreach ($x in @($parsed)) { if ($null -ne $x) { [void]$items.Add($x) } }
    return , $items.ToArray()
}

# Lessons L107: every product a Hub gift guide links to, read from the live D1 of its site by primary key (one SELECT per
# site, never a write) and judged like its page in the UK view by tools/gwh-guide-guard.mjs. Returns
# @{ ok; notices; old; prices; lines }: notices = products whose page would show a notice instead of the product;
# prices = products whose price in guides.json is not the price their site shows (lessons L109).
function Test-GuideProducts([string]$folder) {
    $res = @{ ok = $true; notices = 0; old = 0; prices = 0; lines = @() }
    $guard = Join-Path (Join-Path $repo 'tools') 'gwh-guide-guard.mjs'
    $guardPlan = @(& node $guard plan)
    if ($LASTEXITCODE -ne 0 -or $guardPlan.Count -eq 0) { $res.ok = $false; return $res }
    foreach ($line in $guardPlan) {
        $parts = ([string]$line).Split([char]9)
        if ($parts.Count -ne 3 -or $parts[2] -notmatch '^SELECT [a-z_, ]+ FROM products WHERE id IN \([0-9,]+\)$') { $res.ok = $false; continue }
        $q = Invoke-Wrangler $folder ('d1 execute {0} --remote --json --command "{1}"' -f $parts[1], $parts[2]) -Retry
        $tmpIn = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-guard-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
        $tmpOut = $tmpIn + '.txt'
        [System.IO.File]::WriteAllText($tmpIn, $q.text, (New-Object System.Text.UTF8Encoding($false)))
        & node $guard judge $parts[0] $tmpIn --out $tmpOut | Out-Null
        $found = $false
        if (Test-Path -LiteralPath $tmpOut) {
            foreach ($t in @([System.IO.File]::ReadAllText($tmpOut, [System.Text.Encoding]::UTF8) -split "`n")) {
                $m = [regex]::Match($t, '^GUARD \S+ checked=\d+ notices=(\d+) old=(\d+) prices=(\d+)')
                if ($m.Success) { $found = $true; $res.notices += [int]$m.Groups[1].Value; $res.old += [int]$m.Groups[2].Value; $res.prices += [int]$m.Groups[3].Value }
                elseif ($t.Trim()) { $res.lines += $t.Trim() }
            }
        }
        Remove-Item -LiteralPath $tmpIn, $tmpOut -ErrorAction SilentlyContinue
        if (-not $found) { $res.ok = $false; $res.lines += ('{0}: η απάντηση της βάσης δεν διαβάστηκε' -f $parts[0]) }
    }
    return $res
}
# (The loop variable is not $l: PowerShell names ignore case, and Say would then see it instead of the report list $L.)
function Say-GuideProducts($g) {
    foreach ($guideLine in $g.lines) { Say ('  ' + $guideLine) }
    if (-not $g.ok) { Say 'Προϊόντα των οδηγών δώρων: ΠΡΟΒΛΗΜΑ - δεν μπόρεσα να τα διαβάσω όλα από τις βάσεις (δίκτυο;).' $Bad }
    else {
        if ($g.notices -gt 0) { Say ('Προϊόντα των οδηγών δώρων: ΠΡΟΒΛΗΜΑ - {0} θα έδειχναν ειδοποίηση αντί για το προϊόν (δες NOTICE). Χρειάζεται νέο guides.json πριν το live.' -f $g.notices) $Bad }
        # L109: a guide price that is not the price of the site is a price we cannot back up (Google Ads).
        if ($g.prices -gt 0) { Say ('Τιμές των οδηγών δώρων: ΠΡΟΒΛΗΜΑ - {0} προϊόντα έχουν στον οδηγό άλλη τιμή από αυτή που δείχνει τώρα το site τους (δες PRICE). Χρειάζεται νέο guides.json πριν το live.' -f $g.prices) $Bad }
        if ($g.notices -eq 0 -and $g.old -gt 0) { Say ('Προϊόντα των οδηγών δώρων: ΠΡΟΣΟΧΗ - όλα φαίνονται, αλλά {0} έχουν τιμή ελεγμένη πριν από 14+ μέρες (δες OLD): η σελίδα τους λέει «Check price and stock at the retailer».' -f $g.old) $Warn }
        if ($g.notices -eq 0 -and $g.prices -eq 0 -and $g.old -eq 0) { Say 'Προϊόντα των οδηγών δώρων: όλα φαίνονται κανονικά, με την τιμή του site και τιμή ελεγμένη τις τελευταίες 14 μέρες: ΕΝΤΑΞΕΙ' $Ok }
    }
}

# Lessons L166: the Stores pages name codes and sales in their titles and counts. On the UK day after an offer ends
# they would still name it, so the live step refuses until stores.json and the pages are built again (Claude).
# Offline (node tools/gwh-stores.mjs validate): reads only the repo. Returns @{ ok; lines }.
function Test-Stores {
    $res = @{ ok = $true; lines = @() }
    $tool = Join-Path (Join-Path $repo 'tools') 'gwh-stores.mjs'
    if (-not (Test-Path -LiteralPath $tool)) { return $res }
    $out = @(& node $tool validate 2>&1 | ForEach-Object { [string]$_ })
    $res.lines = $out
    if ($LASTEXITCODE -ne 0) { $res.ok = $false }
    # L188: the Black Friday page too (tools/gwh-black-friday.mjs validate, exit 20 when a code or a retailer ended).
    $bfTool = Join-Path (Join-Path $repo 'tools') 'gwh-black-friday.mjs'
    if (Test-Path -LiteralPath $bfTool) {
        $bfOut = @(& node $bfTool validate 2>&1 | ForEach-Object { [string]$_ })
        if ($LASTEXITCODE -ne 0) { $res.ok = $false; $res.lines += @('Black Friday:') + $bfOut }
    }
    # L254: the Christmas delivery page too (tools/gwh-christmas.mjs validate, exit 20 when the data is not valid).
    $xdTool = Join-Path (Join-Path $repo 'tools') 'gwh-christmas.mjs'
    if (Test-Path -LiteralPath $xdTool) {
        $xdOut = @(& node $xdTool validate 2>&1 | ForEach-Object { [string]$_ })
        if ($LASTEXITCODE -ne 0) { $res.ok = $false; $res.lines += @('Christmas delivery:') + $xdOut }
    }
    return $res
}
function Say-Stores($r) {
    if ($r.ok) { Say 'Σελίδες Stores και Black Friday: κανένας κωδικός ή καμία έκπτωση δεν έληξε (σημερινή ημέρα UK): ΕΝΤΑΞΕΙ' $Ok; return }
    Say 'Σελίδες Stores: ΠΡΟΒΛΗΜΑ - κάποιος κωδικός ή κάποια έκπτωση έληξε και οι σελίδες θα την ανέφεραν ακόμα:' $Bad
    foreach ($line in $r.lines) { Say ('  ' + $line) }
}

function Get-Sha([byte[]]$bytes) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-', '').ToLowerInvariant() } finally { $sha.Dispose() }
}

function Local-Path([string]$root, [string]$rel) { return (Join-Path $root ($rel.Replace('/', $sep))) }

function Get-FileSha([string]$path) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return '' }
    return (Get-Sha ([System.IO.File]::ReadAllBytes($path)))
}

# Copy of this repo version, ready for wrangler (npm ci once per version, so the wrangler version is fixed).
function Prepare-Deploy {
    $ver = (Split-Path -Leaf $repo) -replace '[^A-Za-z0-9\-]', ''
    $dest = Join-Path (Join-Path $WorkDir 'deploy') $ver
    if (-not (Test-Path -LiteralPath (Join-Path $dest 'package.json'))) {
        New-Item -ItemType Directory -Path (Join-Path $dest 'sites') -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path (Join-Path $repo 'sites') 'gwh') -Destination (Join-Path $dest 'sites') -Recurse -Force
        foreach ($item in @('package.json', 'package-lock.json')) { Copy-Item -LiteralPath (Join-Path $repo $item) -Destination $dest -Force }
    }
    if (-not $SkipInstall -and -not (Test-Path -LiteralPath (Join-Path $dest 'node_modules'))) {
        Say 'Εγκαθιστώ τα εργαλεία (npm ci, μία φορά ανά έκδοση, 1-2 λεπτά)...'
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-hubv2-npm-ci.cmd'
        [System.IO.File]::WriteAllText($cmdFile, "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
        & $cmdFile
        $code = $LASTEXITCODE
        Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
    }
    return $dest
}

# Downloads a page or file like a browser: @{ status; bytes; headers }. status 0 = could not be read.
# L211: -country names the visitor's country for the Hub's own check (header X-GW-QA-Country, GearWorldQA-bot only).
# L293: -edition 'gr' asks the test address for the Greek page (header X-GW-Edition, ignored by the live Hub);
# -noRedirect reads a 301 itself (its Location in the headers) instead of following it.
# L385 (28 Dec 2026, laptop «angelo»): a connection that broke WHILE the answer was being read threw out of this function
# and ended the whole preview with exit code 1 and no report. Now a page that cannot be read in full is status 0 (never
# an error that stops the tool), reading has its own 30 s limit, and a status 0 is asked once more after 3 seconds.
function Get-WebOnce([string]$url, [string]$country, [string]$edition, [bool]$noRedirect) {
    $none = @{ status = 0; bytes = (New-Object byte[] 0); headers = $null }
    try {
        $req = [System.Net.HttpWebRequest]::Create($url)
        $req.UserAgent = 'GearWorldQA-bot/1.0 (+read-only check)'
        if ($country) { $req.Headers.Add('X-GW-QA-Country', $country) }
        if ($edition) { $req.Headers.Add('X-GW-Edition', $edition) }
        if ($noRedirect) { $req.AllowAutoRedirect = $false }
        $req.Accept = '*/*'
        $req.Timeout = 30000
        $req.ReadWriteTimeout = 30000
        $resp = $req.GetResponse()
    } catch [System.Net.WebException] {
        $resp = $_.Exception.Response
        if (-not $resp) { return $none }
    } catch {
        return $none
    }
    try {
        $ms = New-Object System.IO.MemoryStream
        $resp.GetResponseStream().CopyTo($ms)
        return @{ status = [int]$resp.StatusCode; bytes = $ms.ToArray(); headers = $resp.Headers }
    } catch {
        return $none
    } finally {
        try { $resp.Close() } catch { }
    }
}
function Get-Web([string]$url, [string]$country = '', [string]$edition = '', [bool]$noRedirect = $false) {
    $w = Get-WebOnce $url $country $edition $noRedirect
    if ($w.status -eq 0) {
        Start-Sleep -Seconds 3
        $w = Get-WebOnce $url $country $edition $noRedirect
    }
    return $w
}

# L360 (23 Dec 2026): right after a live deploy an edge can answer a few seconds longer from the old version, which does
# not have a new page (gearworld.gr/blog/ gave 404 once from London at 14:04, 200 a minute later). A new page that answers
# 404 on the live is asked again, up to 3 times, 10 seconds apart, before its check says ΠΡΟΒΛΗΜΑ.
function Get-WebNew([string]$url, [string]$country = '', [string]$edition = '', [bool]$isLive = $false) {
    $w = Get-Web $url $country $edition
    for ($i = 1; $isLive -and $w.status -eq 404 -and $i -le 3; $i++) {
        Start-Sleep -Seconds 10
        $w = Get-Web ($url + '-' + $i) $country $edition
    }
    return $w
}

# sha256 of a live file as the Worker sends it: 'missing' for 404, 'error' when it could not be read.
# Cloudflare Web Analytics adds its own beacon script to HTML for some visitors (lessons L71): it is taken out first.
# So is the bar the Worker adds for a visitor outside the UK (lessons L107), when this PC is not in the UK.
function Get-LiveSha([string]$url, [bool]$isHtml) {
    # L211: HTML as a UK visitor sees it (the Mega Stores bar and /black-friday/ follow the country), from any PC.
    $w = Get-Web $url $(if ($isHtml) { 'GB' } else { '' })
    if ($w.status -eq 404) { return 'missing' }
    if ($w.status -ne 200) { return 'error' }
    $bytes = $w.bytes
    if ($isHtml) {
        $enc = New-Object System.Text.UTF8Encoding($false)
        $text = $enc.GetString($bytes)
        $clean = [regex]::Replace($text, '<script[^>]*static\.cloudflareinsights\.com/beacon\.min\.js[^>]*></script>\r?\n?', '')
        $clean = [regex]::Replace($clean, '<div class="gwh2-country-bar" role="note"><p class="container" data-gwh2="countryBar">[^<]*</p></div>', '')
        # The Mitgo verification tag the Worker adds to the <head> of the home page (L119): its code is a Worker secret.
        $clean = [regex]::Replace($clean, '<meta name="mitgo-verification" content="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}">', '')
        $clean = [regex]::Replace($clean, "<meta name='impact-site-verification' value='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'>", '')
        # L213: the Convertiser tag too (the Worker secret CONVERTISER_VERIFICATION, 40 hex characters).
        $clean = [regex]::Replace($clean, '<meta name="convertiser-verification" content="[0-9a-f]{40}">', '')
        # L175: the language of the PC's country on <html> of the home page (a PC outside the UK).
        $clean = [regex]::Replace($clean, ' data-country-lang="[a-z]{2}-[A-Z]{2}"', '')
        # L286: the Christmas strip the Worker adds at the top of <body> for the visitor's country (9-24 Dec 2026).
        $clean = [regex]::Replace($clean, '<!--GWH-XMAS-->[\s\S]*?<!--/GWH-XMAS-->', '')
        # L361: the blog's menu link and home card, and the <div hidden> around the season card (worker.js GWH-BLOG-HOME).
        $clean = [regex]::Replace($clean, '<!--GWH-BLOG-->[\s\S]*?<!--/GWH-BLOG-->', '')
        if ($clean -ne $text) { $bytes = $enc.GetBytes($clean) }
    }
    return (Get-Sha $bytes)
}

function Get-UrlPath([string]$rel) {
    $p = $rel.Substring(7)
    if ($p -eq 'index.html') { return '/' }
    if ($p -match '/index\.html$') { return ('/' + $p.Substring(0, $p.Length - 10)) }
    return ('/' + $p)
}

# The commit of this version goes into the Hub Worker (--var GW_COMMIT) and comes back at https://gearworldhub.com/api/version
# and https://gearworld.gr/api/version, as on the 13 sites (L156; chat 1's checker, 14 Dec 2026). Only a folder named after
# its commit (gear-world-code-<40 hex>, as gw-run makes it) has one; otherwise nothing is added.
$GwCommitVar = ''
$gwCommitMatch = [regex]::Match((Split-Path -Leaf $repo), '([0-9a-f]{40})$')
if ($gwCommitMatch.Success) { $GwCommitVar = (' --var GW_COMMIT:{0}' -f $gwCommitMatch.Groups[1].Value) }

# Deploy; when Cloudflare answers "This Worker does not exist" (code 10007) right after an upload, wait and deploy
# once more: a deploy is safe to repeat (lessons L72). Any other error is not repeated.
function Invoke-Deploy([string]$folder, [string]$config) {
    $d = Invoke-Wrangler $folder ('deploy --config "{0}"{1}' -f $config, $GwCommitVar)
    if ($d.code -ne 0 -and $d.text -match 'code: 10007') {
        Say 'Το Cloudflare δεν απάντησε σωστά στο ανέβασμα. Ξαναδοκιμάζω σε 15 δευτερόλεπτα...' $Warn
        Start-Sleep -Seconds 15
        $d = Invoke-Wrangler $folder ('deploy --config "{0}"{1}' -f $config, $GwCommitVar)
    }
    return $d
}

# The version of a Worker that is live now (for going back). Read-only. wrangler lists the deployments oldest first:
# the last "Version(s):" block is the live one, and it must be ONE version with 100% of the visitors.
function Get-LiveVersion([string]$folder, [string]$name) {
    $r = Invoke-Wrangler $folder ('deployments list --name {0}' -f $name) -Retry
    if ($r.code -ne 0) { return '' }
    $at = $r.text.LastIndexOf('Version(s):')
    if ($at -lt 0) { return '' }
    $ms = [regex]::Matches($r.text.Substring($at), '\((\d+)%\)\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')
    if ($ms.Count -ne 1 -or $ms[0].Groups[1].Value -ne '100') { return '' }
    return $ms[0].Groups[2].Value
}

# The preview config from the template: its own Worker name, a workers.dev address, GWH_PREVIEW = "1", and WITHOUT
# the POSTERS line (the test address never counts poster scans). Never the live name.
function Write-PreviewConfig([string]$folder, [string]$dbId) {
    $text = [System.IO.File]::ReadAllText((Join-Path $folder 'wrangler.toml.example'))
    if ($text -notmatch '(?m)^name = "gear-world-hub"\r?$' -or $text.IndexOf('REPLACE_WITH_DATABASE_ID') -lt 0 -or $text -notmatch '(?m)^compatibility_date = ') {
        Say 'Το πρότυπο wrangler.toml.example δεν έχει τη μορφή που περίμενα: ΔΕΝ ανέβασα τίποτα.' $Bad; Finish 13
    }
    $text = $text.Replace('REPLACE_WITH_DATABASE_ID', $dbId)
    $text = [regex]::Replace($text, '(?m)^name = "gear-world-hub"(\r?)$', ('name = "{0}"$1' -f $PreviewName))
    # The template has "workers_dev = false" (live Hub, F04, lessons L106): the test Worker gets workers.dev instead (one key).
    $text = [regex]::Replace($text, '(?m)^(workers_dev|preview_urls) = (true|false)\r?\n', '')
    $text = [regex]::Replace($text, '(?m)^(compatibility_date = [^\r\n]+)', ('$1' + "`nworkers_dev = true"))
    $text = [regex]::Replace($text, '(?m)^\[\[services\]\]\r?\nbinding = "POSTERS"\r?\nservice = "[^"]+"\r?\n?', '')
    $text = $text.TrimEnd() + "`n`n[vars]`nGWH_PREVIEW = `"1`"`n"
    if ($text -match '(?m)^name = "gear-world-hub"\r?$' -or $text -notmatch ('(?m)^name = "{0}"' -f $PreviewName) -or $text -match 'binding = "POSTERS"') { Say 'Λάθος ρύθμιση για το preview: ΔΕΝ ανέβασα τίποτα.' $Bad; Finish 13 }
    $file = Join-Path $folder 'wrangler.preview.toml'
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($false)))
    return $file
}

# The secret for the anonymous visitor code of the photo search on the test Worker: random, never shown or kept.
function Set-PreviewSecret([string]$folder) {
    $rnd = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($rnd) } finally { $rng.Dispose() }
    $salt = [Convert]::ToBase64String($rnd).Replace('+', '-').Replace('/', '_').TrimEnd('=')
    $secretFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-hubv2-secret-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
    [System.IO.File]::WriteAllText($secretFile, ('{{"PHOTO_LIMIT_SALT":"{0}"}}' -f $salt), (New-Object System.Text.UTF8Encoding($false)))
    try {
        return (Invoke-Wrangler $folder ('secret bulk "{0}" --name {1}' -f $secretFile, $PreviewName))
    } finally {
        Remove-Item -LiteralPath $secretFile -Force -ErrorAction SilentlyContinue
    }
}

# L119: one Worker secret given in this run (the Mitgo code), through a temporary file that is deleted at once. The value
# is never shown, kept or written into a report (Hide-Ids masks codes of this form too).
function Set-WorkerSecret([string]$folder, [string]$worker, [string]$name, [string]$value) {
    $secretFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-hubv2-secret-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
    [System.IO.File]::WriteAllText($secretFile, ('{{"{0}":"{1}"}}' -f $name, $value), (New-Object System.Text.UTF8Encoding($false)))
    try {
        return (Invoke-Wrangler $folder ('secret bulk "{0}" --name {1}' -f $secretFile, $worker))
    } finally {
        Remove-Item -LiteralPath $secretFile -Force -ErrorAction SilentlyContinue
    }
}

# L119: preview, live and remove-preview in one paste. With -AfterPreview the live step goes on only when the newest
# preview report (GWH_HUB_V2_PREVIEW_*.txt) is of this code version, from the last 2 hours, ended ΕΤΟΙΜΟ and has no
# ΠΡΟΒΛΗΜΑ line: a preview that failed, was refused or found a problem stops the live step before any change.
function Test-PreviewReport {
    $last = @(Get-ChildItem -LiteralPath $OutDir -Filter 'GWH_HUB_V2_PREVIEW_*.txt' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
    if ($last.Count -eq 0) { Say 'Δεν βρήκα αναφορά του preview (-AfterPreview): ΔΕΝ ανεβάζω το Hub, δεν άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' $Bad; return $false }
    $r = $last[0]
    $text = [System.IO.File]::ReadAllText($r.FullName, [System.Text.Encoding]::UTF8)
    $why = @()
    if (((Get-Date) - $r.LastWriteTime).TotalMinutes -gt 120) { $why += 'είναι πιο παλιά από 2 ώρες' }
    if (-not $text.Contains('Code version: ' + (Split-Path -Leaf $repo))) { $why += 'είναι άλλης έκδοσης του κώδικα' }
    if (-not $text.Contains('ΕΤΟΙΜΟ: άνοιξε τη δοκιμαστική διεύθυνση')) { $why += 'δεν τελείωσε με ΕΤΟΙΜΟ' }
    if ($text.Contains('ΠΡΟΒΛΗΜΑ')) { $why += 'λέει ΠΡΟΒΛΗΜΑ' }
    if ($why.Count -gt 0) {
        Say ('Η αναφορά του preview {0} {1}: ΔΕΝ ανεβάζω το Hub, δεν άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' -f $r.Name, ($why -join ', ')) $Bad
        return $false
    }
    Say ('Preview αυτής της έκδοσης ({0}): ΕΤΟΙΜΟ, χωρίς ΠΡΟΒΛΗΜΑ: ΕΝΤΑΞΕΙ' -f $r.Name) $Ok
    return $true
}

# L293: gearworld.gr. Both addresses: the Hub home page names both (hreflang) and gearworldhub.com/gr/ sends to
# gearworld.gr. The test address: the Greek page itself (header X-GW-Edition: gr), its sitemap, and the page without
# the header stays the Hub's. On the live Hub the Greek page is checked by -Step gr-domain, once gearworld.gr exists.
# L373/L381 (26 Dec 2026): from 26 Dec, Athens time, the Worker leaves the Christmas line of gearworld.gr out
# (grXmasLineOver in worker.js, until the end of January). The check asks for the line only before that, and for its
# absence after it ('GTB Standard Time' is the Windows name of the time of Athens).
function Test-GrXmasOver {
    $now = [DateTime]::UtcNow
    try { $ath = [System.TimeZoneInfo]::ConvertTimeBySystemTimeZoneId($now, 'GTB Standard Time') } catch { $ath = $now.AddHours(2) }
    return (($ath.Month -eq 12 -and $ath.Day -ge 26) -or $ath.Month -eq 1)
}
function Test-GrHome([string]$grHtml) {
    $miss = @()
    if (-not $grHtml.Contains('data-gw-edition="gr"')) { $miss += 'data-gw-edition' }
    if (-not $grHtml.Contains('lang="el-GR"')) { $miss += 'lang el-GR' }
    if (-not $grHtml.Contains('<link rel="canonical" href="https://gearworld.gr/">')) { $miss += 'canonical' }
    if (-not $grHtml.Contains('<title>' + $GrTitle + '</title>')) { $miss += 'ελληνικός τίτλος' }
    if (-not $grHtml.Contains('<h1>Τι <span>ψάχνετε;</span></h1>')) { $miss += 'ελληνική επικεφαλίδα' }
    if ($grHtml.Contains('<small>Hub</small>') -or $grHtml.Contains('<strong>Gear World Hub</strong>')) { $miss += 'λέει ακόμα Hub' }
    if ($grHtml.Contains('id="gwhEmailForm"')) { $miss += 'κουτί email' }
    if (-not $grHtml.Contains('id="hubSearch"')) { $miss += 'αναζήτηση' }
    # L305: the other texts Greek from the server too, and the Greek link preview (og-gr.jpg).
    if (-not $grHtml.Contains('<meta property="og:image" content="https://gearworld.gr/og-gr.jpg">')) { $miss += 'προεπισκόπηση og-gr.jpg' }
    if ($grHtml.Contains('>Gift finder<') -or $grHtml.Contains('>Choose a world<') -or $grHtml.Contains('>Show me ideas<')) { $miss += 'αγγλικά κείμενα (L305)' }
    if (-not $grHtml.Contains('<option value="el-GR" selected>')) { $miss += 'μενού γλώσσας' }
    # L323: no link to the English gift guides or /christmas-delivery/, the Greek line in their place until 25 Dec
    # (Athens) and no line from 26 Dec (L373, L381).
    $xmasLine = $grHtml.Contains('<p class="gwh2-guides gwh2-gr-xmas">Παράδοση πριν από τα Χριστούγεννα:')
    $xmasOver = Test-GrXmasOver
    if ($grHtml.Contains('href="/guides/') -or $grHtml.Contains('href="/christmas-delivery') -or ($xmasOver -and $xmasLine) -or (-not $xmasOver -and -not $xmasLine)) { $miss += 'links οδηγών/παράδοσης (L323)' }
    return $miss
}
# L323: gearworld.gr/guides/... and /christmas-delivery/ send to the Greek home page #gifts (302); read without following.
function Test-GrNoGuides([string]$base, [bool]$isLive) {
    $bad = @()
    foreach ($p in @('/guides/christmas-gifts-for-him/', '/christmas-delivery/')) {
        if ($isLive) { $res = Get-Web ($GrUrl + $p + '?gwcheck=' + $stamp) 'GR' '' $true; $want = $GrUrl + '/#gifts' }
        else { $res = Get-Web ($base + $p + '?gwcheck=' + $stamp) 'GR' 'gr' $true; $want = $base + '/#gifts' }
        $loc = ''
        if ($res.headers) { $loc = [string]$res.headers['Location'] }
        if ($res.status -ne 302 -or $loc -ne $want) { $bad += ('{0} -> {1} {2}' -f $p, $res.status, $loc) }
    }
    if ($bad.Count -eq 0) { Say '  gearworld.gr: /guides/... και /christmas-delivery/ πάνε στην ελληνική αρχική #gifts (302, L323): ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  gearworld.gr οδηγοί/παράδοση (L323): ΠΡΟΒΛΗΜΑ - {0}' -f ($bad -join '; ')) $Bad }
}
function Test-GrEdition([string]$base, [bool]$isLive, [string]$hubHtml) {
    $enc = New-Object System.Text.UTF8Encoding($false)
    $langsOk = ($hubHtml.Contains('<link rel="alternate" hreflang="el-GR" href="https://gearworld.gr/">') -and $hubHtml.Contains('<link rel="alternate" hreflang="en-GB" href="https://gearworldhub.com/">') -and $hubHtml.Contains('<link rel="canonical" href="https://gearworldhub.com/">') -and -not $hubHtml.Contains('data-gw-edition'))
    if ($langsOk) { Say '  Αρχική του Hub: δική της canonical και hreflang προς gearworld.gr (L293): ΕΝΤΑΞΕΙ' $Ok }
    else { Say '  Αρχική του Hub: ΠΡΟΒΛΗΜΑ - λείπουν τα hreflang ή η canonical, ή έγινε ελληνική (L293).' $Bad }
    $mv = Get-Web ($base + '/gr/?gwcheck=' + $stamp) '' '' $true
    $loc = ''
    if ($mv.headers) { $loc = [string]$mv.headers['Location'] }
    if ($mv.status -eq 301 -and $loc.StartsWith($GrUrl + '/?')) { Say '  gearworldhub.com/gr/ στέλνει στο gearworld.gr (301): ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  /gr/: ΠΡΟΒΛΗΜΑ - απάντηση {0}, πάει στο «{1}» αντί για το gearworld.gr (L293).' -f $mv.status, $loc) $Bad }
    if ($isLive) {
        # L305: gearworld.gr itself, as Bing, Microsoft Ads and Viber see it (no scripts): Greek from the server.
        $grLive = Get-Web ($GrUrl + '/?gwcheck=' + $stamp) 'GB'
        $grLiveMiss = @(Test-GrHome $enc.GetString($grLive.bytes))
        if ($grLive.status -eq 200 -and $grLiveMiss.Count -eq 0) { Say '  https://gearworld.gr/: ελληνικά από τον server (κείμενα, μενού, προεπισκόπηση og-gr.jpg, L305), χωρίς links οδηγών (L323): ΕΝΤΑΞΕΙ' $Ok }
        else { Say ('  https://gearworld.gr/: ΠΡΟΒΛΗΜΑ - απάντηση {0}, λείπει/λάθος: {1}' -f $grLive.status, ($grLiveMiss -join ', ')) $Bad }
        Test-GrNoGuides $base $true
        return
    }
    $gr = Get-Web ($base + '/?gwcheck=' + $stamp) 'GB' 'gr'
    $grHtml = $enc.GetString($gr.bytes)
    $miss = @(Test-GrHome $grHtml)
    if ($gr.status -eq 200 -and $miss.Count -eq 0) { Say '  Ελληνική σελίδα gearworld.gr στη δοκιμαστική διεύθυνση: ελληνικά από τον server, canonical gearworld.gr, μόνο «Gear World», χωρίς links οδηγών (L293, L323): ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  Ελληνική σελίδα gearworld.gr: ΠΡΟΒΛΗΜΑ - απάντηση {0}, λείπει/λάθος: {1}' -f $gr.status, ($miss -join ', ')) $Bad }
    Test-GrNoGuides $base $false
    $sm = Get-Web ($base + '/sitemap.xml?gwcheck=' + $stamp) '' 'gr'
    $smText = $enc.GetString($sm.bytes)
    if ($sm.status -eq 200 -and $smText.Contains('<loc>https://gearworld.gr/</loc>') -and $smText.Contains('<loc>https://gearworld.gr/privacy/</loc>')) { Say '  sitemap.xml του gearworld.gr: ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  sitemap.xml του gearworld.gr: ΠΡΟΒΛΗΜΑ - απάντηση {0}' -f $sm.status) $Bad }
    $ab = Get-Web ($base + '/about/?gwcheck=' + $stamp) 'GB' 'gr'
    $abHtml = $enc.GetString($ab.bytes)
    if ($ab.status -eq 200 -and $abHtml.Contains('<link rel="canonical" href="https://gearworld.gr/about/">') -and $abHtml.Contains('lang="el-GR"')) { Say '  /about/ του gearworld.gr: ελληνικά, canonical gearworld.gr: ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  /about/ του gearworld.gr: ΠΡΟΒΛΗΜΑ - απάντηση {0}' -f $ab.status) $Bad }
}

# The new page and the new search, on the test address or on gearworldhub.com after the deploy.
function Test-Site([string]$base, [bool]$isLive) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    # L211: the UK page (the bar follows the country), from any PC.
    $page = Get-Web ($base + '/?gwcheck=' + $stamp) 'GB'
    $html = (New-Object System.Text.UTF8Encoding($false)).GetString($page.bytes)
    $robots = $(if ($page.headers) { [string]$page.headers['X-Robots-Tag'] } else { '' })
    $pageOk = ($page.status -eq 200 -and $html.Contains('/hub-v2.js?v=') -and $html.Contains('id="hubSearch"') -and $html.Contains('id="gwh2Campaigns"'))
    if ($pageOk) { Say '  Η νέα αρχική σελίδα ανοίγει: ΕΝΤΑΞΕΙ' $Ok } else { Say ('  Η νέα αρχική σελίδα: ΠΡΟΒΛΗΜΑ (απάντηση {0})' -f $page.status) $Bad }
    if ($isLive) {
        if ($robots -notmatch 'noindex') { Say '  Οι μηχανές αναζήτησης βλέπουν τη σελίδα (χωρίς noindex): ΕΝΤΑΞΕΙ' $Ok } else { Say '  ΠΡΟΣΟΧΗ: το live έχει noindex!' $Bad }
    } else {
        if ($robots -match 'noindex') { Say '  Δοκιμαστική διεύθυνση με noindex (δεν μπαίνει στο Google): ΕΝΤΑΞΕΙ' $Ok } else { Say '  ΠΡΟΣΟΧΗ: η δοκιμαστική διεύθυνση δεν λέει noindex.' $Warn }
    }
    $titleOk = $html.Contains('<title>' + $HomeTitle + '</title>')
    if ($titleOk) { Say '  Νέος τίτλος της αρχικής: ΕΝΤΑΞΕΙ' $Ok } else { Say '  Νέος τίτλος της αρχικής: ΠΡΟΣΟΧΗ - δεν τον βλέπω ακόμα (cache;)' $Warn }
    Test-GrEdition $base $isLive $html
    # L282: the new look. «Picked from 8 Gear Worlds» comes from /api/picks (the sites answer for the visitor's country; a
    # busy site is left out, so this is a warning, never a stop), the page /my-list/ (noindex) and no /out/ or /go/ link.
    $enc = New-Object System.Text.UTF8Encoding($false)
    $lookHome = ($html.Contains('/hub-look.js?v=') -and $html.Contains('id="gwh3Picks"') -and $html.Contains('/theme.js?v=') -and $html.Contains('href="/my-list/"'))
    $picksRes = Get-Web ($base + '/api/picks?gwcheck=' + $stamp) 'GB'
    $picksText = $enc.GetString($picksRes.bytes)
    $picksN = ([regex]::Matches($picksText, '"product_name"')).Count
    $picksOut = ($picksText -match '/(out|go)/')
    $listRes = Get-Web ($base + '/my-list/?gwcheck=' + $stamp) 'GB'
    $listHtml = $enc.GetString($listRes.bytes)
    $listOk = ($listRes.status -eq 200 -and $listHtml.Contains('<meta name="robots" content="noindex, follow">') -and $listHtml.Contains('/hub-look.js?v='))
    if ($lookHome -and $picksRes.status -eq 200 -and $picksN -ge 4 -and -not $picksOut -and $listOk) { Say ('  Νέο look (L282): ΕΝΤΑΞΕΙ - «Picked from 8 of our sites» με {0} προϊόντα, η σελίδα «My list», κανένα /out/' -f $picksN) $Ok }
    else { Say ('  Νέο look (L282): ΠΡΟΣΟΧΗ - αρχική: {0}, /api/picks: απάντηση {1} με {2} προϊόντα, /out/: {3}, /my-list/: {4}' -f $lookHome, $picksRes.status, $picksN, $picksOut, $listOk) $Warn }
    # L222 (after L121): Sovrn turned the Hub down, so the home page has no Sovrn link, no «Featured pick» card and no
    # Sovrn script. Counted on the page only, nothing is opened.
    $sovrn = [regex]::Matches($html, '(?i)<a [^>]*href="https?://[^"]*sovrn\.co[^"]*"[^>]*>')
    $sovrnScript = [regex]::IsMatch($html, '(?i)<script[^>]+(sovrn|viglink)')
    $sovrnCard = $html.Contains('id="featured"') -or $html.Contains('data-gwh2="featured')
    if ($sovrn.Count -eq 0 -and -not $sovrnScript -and -not $sovrnCard) { Say '  Sovrn στην αρχική: κανένα link, καμία κάρτα «Featured pick», κανένα script (L222): ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  Sovrn στην αρχική: ΠΡΟΒΛΗΜΑ - {0} links, κάρτα: {1}, script: {2} (L222).' -f $sovrn.Count, $sovrnCard, $sovrnScript) $Bad }
    # L166: the Stores card of the home page and the /stores/ pages (made by tools/gwh-stores.mjs).
    $rcard = $html.Contains('href="/stores/" data-world="STORES"')
    $rlist = Get-Web ($base + '/stores/?gwcheck=' + $stamp)
    $rlistHtml = (New-Object System.Text.UTF8Encoding($false)).GetString($rlist.bytes)
    $rslugs = @([regex]::Matches($rlistHtml, 'href="/stores/([a-z0-9-]+)/"') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
    $rbad = @()
    foreach ($rs in $rslugs) {
        $rp = Get-Web ($base + '/stores/' + $rs + '/?gwcheck=' + $stamp)
        # L293 (10/12/2026 16:40): on a test Worker made a minute before, 2 of the 8 pages did not answer 200 once
        # (the same files answered 200 on gearworldhub.com). A page that does not answer 200 is asked twice more, 5
        # seconds apart, before it counts as a problem; its answer is named in the report.
        for ($rt = 1; $rt -le 2 -and $rp.status -ne 200; $rt++) { Start-Sleep -Seconds 5; $rp = Get-Web ($base + '/stores/' + $rs + '/?gwcheck=' + $stamp + '-' + $rt) }
        $rpHtml = (New-Object System.Text.UTF8Encoding($false)).GetString($rp.bytes)
        if ($rp.status -ne 200) { $rbad += ('{0} (απάντηση {1})' -f $rs, $rp.status) }
        elseif (-not $rpHtml.Contains('<link rel="canonical" href="https://gearworldhub.com/stores/' + $rs + '/">')) { $rbad += ('{0} (canonical)' -f $rs) }
        elseif ($rpHtml -match '/(out|go)/') { $rbad += ('{0} (/out/ ή /go/)' -f $rs) }
    }
    if ($rcard -and $rlist.status -eq 200 -and $rslugs.Count -ge 1 -and $rbad.Count -eq 0) { Say ('  Κάρτα «Stores» στην αρχική και {0} σελίδες καταστημάτων στο /stores/ (L166): ΕΝΤΑΞΕΙ' -f $rslugs.Count) $Ok }
    else { Say ('  Σελίδες /stores/ (L166): ΠΡΟΒΛΗΜΑ - κάρτα: {0}, λίστα: απάντηση {1}, σελίδες: {2}, με πρόβλημα: {3}' -f $rcard, $rlist.status, $rslugs.Count, ($rbad -join ', ')) $Bad }
    # L192: the Mega Stores bar at the top (owner, 18/11/2026): ONE link to https://megastoresgearworld.com/ before the search,
    # the 8 store names (data-store), Amazon text only, and the Stores card still there. The bar's link is never opened.
    $megaAt = $html.IndexOf('<a class="gwh2-mega" href="https://megastoresgearworld.com/">')
    $searchAt = $html.IndexOf('id="hubSearch"')
    $megaStores = @('amazon', 'joybuy', 'tooled-up', 'my-tool-shed', 'pchub-uk', 'gs-workwear', 'back-to-the-office', 'dhgate')
    $megaNames = @('Amazon', 'Joybuy', 'Tooled Up', 'My Tool Shed', 'PCHUB.UK', 'GS Workwear', 'Back to the Office', 'DHgate')
    $megaMissing = @()
    foreach ($ms in $megaStores) { if (-not $html.Contains('data-store="' + $ms + '"')) { $megaMissing += $ms } }
    foreach ($mn in $megaNames) { if (-not $html.Contains($mn)) { $megaMissing += $mn } }
    $megaAmazon = $html.Contains('data-store="amazon" data-logo="text-only" translate="no">Amazon</span>')
    $megaOne = ([regex]::Matches($html, 'href="https://megastoresgearworld\.com/"')).Count -eq 1
    $megaCard = $html.Contains('href="/stores/" data-world="STORES"')
    if ($megaAt -ge 0 -and $searchAt -gt $megaAt -and $megaOne -and $megaMissing.Count -eq 0 -and $megaAmazon -and $megaCard) { Say '  Μπάρα Mega Stores στην κορυφή (L192): ΕΝΤΑΞΕΙ - link στο megastoresgearworld.com πριν την αναζήτηση, 8 καταστήματα, Amazon μόνο κείμενο, η κάρτα «Stores» στη θέση της' $Ok }
    else { Say ('  Μπάρα Mega Stores στην κορυφή (L192): ΠΡΟΒΛΗΜΑ - μπάρα πριν την αναζήτηση: {0}, ένα link: {1}, λείπουν: {2}, Amazon μόνο κείμενο: {3}, κάρτα «Stores»: {4}' -f ($megaAt -ge 0 -and $searchAt -gt $megaAt), $megaOne, ($megaMissing -join ', '), $megaAmazon, $megaCard) $Bad }
    # L188: the Black Friday 2026 page (tools/gwh-black-friday.mjs); Gear World links only. Since L254 (after Cyber Monday)
    # the home page links to /christmas-delivery/ in its place.
    $bf = Get-Web ($base + '/black-friday/?gwcheck=' + $stamp) 'GB'
    $bfHtml = (New-Object System.Text.UTF8Encoding($false)).GetString($bf.bytes)
    $bfOk = ($bf.status -eq 200 -and $bfHtml.Contains('<link rel="canonical" href="https://gearworldhub.com/black-friday/">') -and $bfHtml.Contains('<h1>Black Friday 2026 on Gear World</h1>') -and $bfHtml -notmatch '/(out|go)/' -and $bfHtml -notmatch '\d+\s?%')
    if ($bfOk) { Say '  Σελίδα /black-friday/ (L188): ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  Σελίδα /black-friday/ (L188): ΠΡΟΒΛΗΜΑ - απάντηση {0}, περιεχόμενο σωστό: {1}' -f $bf.status, $bfOk) $Bad }
    # L254: «Will it arrive before Christmas?» and its link on the home page; from Greece the page opens at Greece.
    $xdLink = $html.Contains('<a href="/christmas-delivery/" data-gwh2="xdLink">')
    $xd = Get-Web ($base + '/christmas-delivery/?gwcheck=' + $stamp) 'GB'
    $xdHtml = (New-Object System.Text.UTF8Encoding($false)).GetString($xd.bytes)
    $xdOk = ($xd.status -eq 200 -and $xdHtml.Contains('<link rel="canonical" href="https://gearworldhub.com/christmas-delivery/">') -and $xdHtml.Contains('<h1>Will it arrive before Christmas?</h1>') -and $xdHtml.Contains('<select id="xd-country" data-default="GB">') -and $xdHtml.Contains('Published by <span translate="no">Royal Mail</span>') -and $xdHtml -notmatch '/(out|go)/' -and $xdHtml -notmatch '\d+\s?%')
    $xdGr = Get-Web ($base + '/christmas-delivery/?gwcheck=' + $stamp) 'GR'
    $xdGrOk = ($xdGr.status -eq 200 -and (New-Object System.Text.UTF8Encoding($false)).GetString($xdGr.bytes).Contains('<option value="GR" selected>Greece</option>'))
    if ($xdLink -and $xdOk -and $xdGrOk) { Say '  Σελίδα /christmas-delivery/ και το link της στην αρχική (L254): ΕΝΤΑΞΕΙ - από Ελλάδα ανοίγει στην Ελλάδα' $Ok }
    else { Say ('  Σελίδα /christmas-delivery/ (L254): ΠΡΟΒΛΗΜΑ - link στην αρχική: {0}, σελίδα: απάντηση {1}, σωστή: {2}, από Ελλάδα: {3}' -f $xdLink, $xd.status, $xdOk, $xdGrOk) $Bad }
    # L211 (owner, 21/11/2026): the Mega Stores bar and /black-friday/ follow the visitor's country. The UK page above is the
    # file itself; from Greece the bar names the 7 Greek stores (no UK store), from the US there is no bar, and
    # /black-friday/ from Greece lists no UK retailer or code and says so. The bar's link is never opened.
    $enc8 = New-Object System.Text.UTF8Encoding($false)
    # L282: after the season the page may list nothing at all (every code ended): then there is nothing to hide from Greece.
    $bfItems = ([regex]::Matches($bfHtml, 'class="gd-item rt-item rt-offer"')).Count
    $ukDelivers = ($bfItems -eq 0 -or $bfHtml.Contains('data-delivers="GB"'))
    $grHome = Get-Web ($base + '/?gwcheck=' + $stamp) 'GR'
    $grHtml = $enc8.GetString($grHome.bytes)
    $grUk = @($megaStores | Where-Object { $grHtml.Contains('data-store="' + $_ + '"') })
    # L214: from Greece the bar and the Stores card open Mega Stores /gr/ (two links, none to its UK page), with the Greek
    # names on the card instead of the UK ones.
    $grOne = (([regex]::Matches($grHtml, 'href="https://megastoresgearworld\.com/gr/"')).Count -eq 2) -and (([regex]::Matches($grHtml, 'href="https://megastoresgearworld\.com/"')).Count -eq 0) -and -not $grHtml.Contains('Joybuy, Tooled Up, PCHUB.UK') -and $grHtml.Contains('<small class="gwh2-rc-desc" translate="no">Kouzinika GR, Katoikein GR, Minipini GR +4</small>')
    $grStores = @('kouzinika-gr', 'katoikein-gr', 'minipini-gr', 'xxxl-leo-gr', 'casualshoes-gr', 'parex-gr', 'tsakiris-mallas-gr')
    $grMissing = @($grStores | Where-Object { -not $grHtml.Contains('data-store="' + $_ + '"') })
    $grOk = ($grHome.status -eq 200 -and $grMissing.Count -eq 0 -and $grUk.Count -eq 0 -and $grOne -and $grHtml.Contains('id="hubSearch"'))
    if ($grOk) { Say '  Μπάρα Mega Stores και κάρτα «Stores» από Ελλάδα (L211, L214, L215): ΕΝΤΑΞΕΙ - τα 7 ελληνικά καταστήματα, κανένα του UK, και τα δύο ανοίγουν το megastoresgearworld.com/gr/' $Ok }
    else { Say ('  Μπάρα Mega Stores και κάρτα «Stores» από Ελλάδα (L211, L214, L215): ΠΡΟΒΛΗΜΑ - απάντηση {0}, λείπουν: {1}, καταστήματα του UK: {2}, links στο /gr/ και ελληνικά ονόματα στην κάρτα: {3}' -f $grHome.status, ($grMissing -join ', '), ($grUk -join ', '), $grOne) $Bad }
    # A country with no store listed (Japan; the US has its own Mega Stores since L232): no bar, the page as usual.
    $jpHome = Get-Web ($base + '/?gwcheck=' + $stamp) 'JP'
    $jpHtml = $enc8.GetString($jpHome.bytes)
    if ($jpHome.status -eq 200 -and -not $jpHtml.Contains('gwh2-mega-wrap') -and $jpHtml.Contains('id="hubSearch"')) { Say '  Μπάρα Mega Stores από Ιαπωνία (L211): ΕΝΤΑΞΕΙ - δεν φαίνεται (κανένα κατάστημα για την Ιαπωνία), η σελίδα κανονικά' $Ok }
    else { Say ('  Μπάρα Mega Stores από Ιαπωνία (L211): ΠΡΟΒΛΗΜΑ - απάντηση {0}, μπάρα: {1}' -f $jpHome.status, $jpHtml.Contains('gwh2-mega-wrap')) $Bad }
    # L232: from the US the bar names the US stores and the bar and the Stores card open Mega Stores /us/.
    # L258 (owner, 30/11/2026): Amazon is a store of Mega Stores /us/ too (its own card since L252), so from the US the bar
    # names "Amazon" first, a name only; every other UK store stays off the US bar.
    $usHome = Get-Web ($base + '/?gwcheck=' + $stamp) 'US'
    $usHtml = $enc8.GetString($usHome.bytes)
    $usUk = @($megaStores | Where-Object { $_ -ne 'amazon' -and $usHtml.Contains('data-store="' + $_ + '"') })
    $usOk = ($usHome.status -eq 200 -and $usHtml.Contains('gwh2-mega-wrap') -and $usHtml.Contains('data-store="tameson"') -and -not $usHtml.Contains('data-store="temu"') -and $usHtml.Contains('data-store="amazon"') -and $usUk.Count -eq 0 -and (([regex]::Matches($usHtml, 'href="https://megastoresgearworld\.com/us/"')).Count -eq 2) -and (([regex]::Matches($usHtml, 'href="https://megastoresgearworld\.com/"')).Count -eq 0) -and $usHtml.Contains('id="hubSearch"'))
    if ($usOk) { Say '  Μπάρα Mega Stores και κάρτα «Stores» από ΗΠΑ (L232): ΕΝΤΑΞΕΙ - τα καταστήματα των ΗΠΑ με το Amazon πρώτο (L258), χωρίς TEMU (L271), κανένα άλλο του UK, και τα δύο ανοίγουν το megastoresgearworld.com/us/' $Ok }
    else { Say ('  Μπάρα Mega Stores από ΗΠΑ (L232): ΠΡΟΒΛΗΜΑ - απάντηση {0}, μπάρα: {1}, καταστήματα του UK: {2}' -f $usHome.status, $usHtml.Contains('gwh2-mega-wrap'), ($usUk -join ', ')) $Bad }
    # L232: from Germany the same with the German stores and /de/ (the card names the first three).
    $deMega = Get-Web ($base + '/?gwcheck=' + $stamp) 'DE'
    $deMegaHtml = $enc8.GetString($deMega.bytes)
    $deUk = @($megaStores | Where-Object { $deMegaHtml.Contains('data-store="' + $_ + '"') })
    $deOk = ($deMega.status -eq 200 -and $deMegaHtml.Contains('data-store="westwing-de"') -and $deUk.Count -eq 0 -and (([regex]::Matches($deMegaHtml, 'href="https://megastoresgearworld\.com/de/"')).Count -eq 2) -and (([regex]::Matches($deMegaHtml, 'href="https://megastoresgearworld\.com/"')).Count -eq 0) -and $deMegaHtml.Contains('<small class="gwh2-rc-desc" translate="no">Westwing DE, La Redoute DE, Reidl +3</small>'))
    if ($deOk) { Say '  Μπάρα Mega Stores και κάρτα «Stores» από Γερμανία (L232): ΕΝΤΑΞΕΙ - τα γερμανικά καταστήματα, κανένα του UK, και τα δύο ανοίγουν το megastoresgearworld.com/de/' $Ok }
    else { Say ('  Μπάρα Mega Stores από Γερμανία (L232): ΠΡΟΒΛΗΜΑ - απάντηση {0}, καταστήματα του UK: {1}' -f $deMega.status, ($deUk -join ', ')) $Bad }
    $deBf = Get-Web ($base + '/black-friday/?gwcheck=' + $stamp) 'DE'
    $deBfHtml = $enc8.GetString($deBf.bytes)
    if ($deBf.status -eq 200 -and $deBfHtml.Contains('<a href="https://megastoresgearworld.com/de/" translate="no">Mega Stores</a>') -and -not $deBfHtml.Contains('data-delivers="GB"')) { Say '  /black-friday/ από Γερμανία (L232): ΕΝΤΑΞΕΙ - η γραμμή ανοίγει το megastoresgearworld.com/de/, τίποτα του UK' $Ok }
    else { Say ('  /black-friday/ από Γερμανία (L232): ΠΡΟΒΛΗΜΑ - απάντηση {0}' -f $deBf.status) $Bad }
    # L218: the row of the Gear World app stays for the UK, Greece and the US with the Google Play badge (it is in the file,
    # hidden until hub-v2.js shows it). L357 (23 Dec 2026): Germany now has the row too, with the App Store badge only (the
    # app is on the German App Store, not on Google Play there). Its links are never opened.
    $deHome = Get-Web ($base + '/?gwcheck=' + $stamp) 'DE'
    $deHtml = $enc8.GetString($deHome.bytes)
    $appUk = $html.Contains('id="gwh2App"')
    $appGr = $grHtml.Contains('id="gwh2App"')
    $appUs = $usHtml.Contains('id="gwh2App"')
    $appDe = $deHtml.Contains('id="gwh2App"')
    $playUs = $usHtml.Contains('https://play.google.com/store/apps/details?id=com.gearworldhub.app')
    $playDe = $deHtml.Contains('play.google.com')
    if ($appUk -and $appGr -and $appUs -and $playUs -and $deHome.status -eq 200 -and $appDe -and -not $playDe) { Say '  Γραμμή «Gear World app» (L218, L357): ΕΝΤΑΞΕΙ - UK, Ελλάδα, ΗΠΑ με Google Play· Γερμανία μόνο με App Store' $Ok }
    else { Say ('  Γραμμή «Gear World app» (L218, L357): ΠΡΟΒΛΗΜΑ - UK: {0}, Ελλάδα: {1}, ΗΠΑ: {2} (Google Play: {3}), Γερμανία: {4} (Google Play: {5}, απάντηση {6})' -f $appUk, $appGr, $appUs, $playUs, $appDe, $playDe, $deHome.status) $Bad }
    # L332, L357: the App Store badge in the row, each country with its own App Store in the link: the UK, Greece, the US
    # and Germany (L357, 23 Dec 2026: the app is on the App Store in GB, GR, CY, PL, US and DE). Its link is never opened.
    $storeUk = $html.Contains('https://apps.apple.com/gb/app/gear-world/id6826229215')
    $storeGr = $grHtml.Contains('https://apps.apple.com/gr/app/gear-world/id6826229215')
    $storeUs = $usHtml.Contains('https://apps.apple.com/us/app/gear-world/id6826229215')
    $storeDe = $deHtml.Contains('https://apps.apple.com/de/app/gear-world/id6826229215')
    if ($storeUk -and $storeGr -and $storeUs -and $storeDe) { Say '  Κουμπί App Store (L332, L357): ΕΝΤΑΞΕΙ - UK, Ελλάδα, ΗΠΑ και Γερμανία, η καθεμία με το δικό της App Store' $Ok }
    else { Say ('  Κουμπί App Store (L332, L357): ΠΡΟΒΛΗΜΑ - UK: {0}, Ελλάδα: {1}, ΗΠΑ: {2}, Γερμανία: {3}' -f $storeUk, $storeGr, $storeUs, $storeDe) $Bad }
    # L359: the blog of the Hub (English) and of gearworld.gr (Greek), from the D1 table blog_articles: both answer 200 in
    # their own language and link to no /out/ or /go/. The live Greek one is gearworld.gr itself. Its links are never opened.
    # L360: on the live a 404 right after the deploy is asked again (Get-WebNew), the old version has no blog.
    $blogHub = Get-WebNew ($base + '/blog/?gwcheck=' + $stamp) 'GB' '' $isLive
    $blogHubHtml = $enc8.GetString($blogHub.bytes)
    if ($isLive) { $blogGr = Get-WebNew ($GrUrl + '/blog/?gwcheck=' + $stamp) 'GR' '' $isLive }
    else { $blogGr = Get-Web ($base + '/blog/?gwcheck=' + $stamp) 'GR' 'gr' }
    $blogGrHtml = $enc8.GetString($blogGr.bytes)
    $blogOut = [regex]::IsMatch($blogHubHtml + $blogGrHtml, 'href="[^"]*/(?:out|go)/')
    $blogNHub = ([regex]::Matches($blogHubHtml, 'class="gwb-item"')).Count
    $blogNGr = ([regex]::Matches($blogGrHtml, 'class="gwb-item"')).Count
    if ($blogHub.status -eq 200 -and $blogHubHtml.Contains('data-gw-blog="en"') -and $blogGr.status -eq 200 -and $blogGrHtml.Contains('data-gw-blog="el"') -and -not $blogOut) { Say ('  Blog (L359): ΕΝΤΑΞΕΙ - /blog/ στα αγγλικά ({0} άρθρα) και gearworld.gr/blog/ στα ελληνικά ({1} άρθρα), κανένα /out/ ή /go/' -f $blogNHub, $blogNGr) $Ok }
    else { Say ('  Blog (L359): ΠΡΟΒΛΗΜΑ - αγγλικό: απάντηση {0}, ελληνικό: απάντηση {1}, link σε /out/ ή /go/: {2}' -f $blogHub.status, $blogGr.status, $blogOut) $Bad }
    # L363: the translations: gearworldhub.com/blog/de/ answers in German (also with no article yet), gearworld.gr/blog/de/
    # is a 404 (gearworld.gr stays Greek only). Right after the deploy a 404 of the Hub is asked again (the old version).
    $trDe = Get-WebNew ($base + '/blog/de/?gwcheck=' + $stamp) 'GB' '' $isLive
    $trDeHtml = $enc8.GetString($trDe.bytes)
    if ($isLive) { $trGr = Get-Web ($GrUrl + '/blog/de/?gwcheck=' + $stamp) 'GR' } else { $trGr = Get-Web ($base + '/blog/de/?gwcheck=' + $stamp) 'GR' 'gr' }
    $trN = ([regex]::Matches($trDeHtml, 'class="gwb-item"')).Count
    $trOut = [regex]::IsMatch($trDeHtml, 'href="[^"]*/(?:out|go)/')
    if ($trDe.status -eq 200 -and $trDeHtml.Contains('data-gw-blog="de"') -and $trGr.status -eq 404 -and -not $trOut) { Say ('  Μεταφράσεις blog (L363): ΕΝΤΑΞΕΙ - gearworldhub.com/blog/de/ στα γερμανικά ({0} άρθρα), gearworld.gr/blog/de/ 404 (μόνο ελληνικά)' -f $trN) $Ok }
    else { Say ('  Μεταφράσεις blog (L363): ΠΡΟΒΛΗΜΑ - /blog/de/: απάντηση {0}, gearworld.gr/blog/de/: απάντηση {1}, link σε /out/ ή /go/: {2}' -f $trDe.status, $trGr.status, $trOut) $Bad }
    # L378: the sitemap of the Hub's blog, gearworldhub.com/blog/sitemap.xml (the gwh-sitemap Worker does not change): the
    # English articles and the translations, never /out/ or /go/. gearworld.gr has its own sitemap.xml: 404 there.
    $bsm = Get-WebNew ($base + '/blog/sitemap.xml?gwcheck=' + $stamp) 'GB' '' $isLive
    $bsmText = $enc8.GetString($bsm.bytes)
    $bsmN = ([regex]::Matches($bsmText, '<loc>https://gearworldhub\.com/blog/')).Count
    $bsmAll = ([regex]::Matches($bsmText, '<loc>')).Count
    if ($bsm.status -eq 200 -and $bsmText.Contains('<urlset') -and $bsmN -gt 0 -and $bsmN -eq $bsmAll -and -not [regex]::IsMatch($bsmText, '/(?:out|go)/')) { Say ('  Κατάλογος του blog για το Google, /blog/sitemap.xml (L378): ΕΝΤΑΞΕΙ - {0} σελίδες' -f $bsmN) $Ok }
    else { Say ('  Κατάλογος του blog για το Google, /blog/sitemap.xml (L378): ΠΡΟΣΟΧΗ - απάντηση {0}, {1} σελίδες' -f $bsm.status, $bsmN) $Warn }
    # L361: the home pages: the season card always inside <div hidden>; with articles the menu link and the card of the
    # newest ones, without articles neither (both counted from /blog/ above). The live Greek one is gearworld.gr itself.
    # On the live right after the deploy an edge may still answer from the old version (L360): asked again up to 3 times.
    $bhSeason = '<div hidden><!--/GWH-BLOG--><div class="gwh2-strip-box" id="gwh2Campaigns"'
    $bhEnHtml = $html
    for ($bt = 0; $bt -le 3; $bt++) {
        if ($bt -gt 0) { Start-Sleep -Seconds 10; $bhEnHtml = $enc8.GetString((Get-Web ($base + '/?gwcheck=' + $stamp + '-bhe' + $bt) 'GB').bytes) }
        if ($isLive) { $bhGr = Get-Web ($GrUrl + '/?gwcheck=' + $stamp + '-bh' + $bt) 'GR' }
        else { $bhGr = Get-Web ($base + '/?gwcheck=' + $stamp + '-bh' + $bt) 'GR' 'gr' }
        $bhGrHtml = $enc8.GetString($bhGr.bytes)
        $bhEnOk = ($bhEnHtml.Contains($bhSeason) -and ($bhEnHtml.Contains('data-gw-blog-home="en"') -eq ($blogNHub -gt 0)) -and ($bhEnHtml.Contains('<a href="/blog/" data-gw-blog-nav>Blog</a>') -eq ($blogNHub -gt 0)))
        $bhGrOk = ($bhGr.status -eq 200 -and $bhGrHtml.Contains($bhSeason) -and ($bhGrHtml.Contains('data-gw-blog-home="el"') -eq ($blogNGr -gt 0)) -and ($bhGrHtml.Contains('<a href="/blog/" data-gw-blog-nav>Άρθρα</a>') -eq ($blogNGr -gt 0)))
        # L362: on gearworld.gr the articles stand before «Ποιος γιορτάζει».
        $bhArt = $bhGrHtml.IndexOf('data-gw-blog-home="el"', [System.StringComparison]::Ordinal)
        $bhNd = $bhGrHtml.IndexOf('<!-- GWH-GR-NAMEDAY (L350) -->', [System.StringComparison]::Ordinal)
        if ($bhArt -ge 0 -and $bhNd -ge 0 -and $bhArt -gt $bhNd) { $bhGrOk = $false }
        if (($bhEnOk -and $bhGrOk) -or -not $isLive) { break }
    }
    if ($bhEnOk -and $bhGrOk) { Say ('  Blog στην αρχική (L361): ΕΝΤΑΞΕΙ - χωρίς την κάρτα «What are you looking for?»· link και κάρτα άρθρων: gearworldhub.com {0}, gearworld.gr {1}' -f $(if ($blogNHub -gt 0) { 'ναι' } else { 'όχι ακόμα (0 άρθρα)' }), $(if ($blogNGr -gt 0) { 'ναι' } else { 'όχι ακόμα (0 άρθρα)' })) $Ok }
    else { Say ('  Blog στην αρχική (L361): ΠΡΟΒΛΗΜΑ - gearworldhub.com σωστό: {0}, gearworld.gr σωστό: {1} (απάντηση {2}), άρθρα {3}/{4}' -f $bhEnOk, $bhGrOk, $bhGr.status, $blogNHub, $blogNGr) $Bad }
    # L386 (28 Dec 2026): the notifications card (L373, L384) on both home pages, with its script, and the «Stop
    # notifications» part of Settings. On 28/12 the live home page had the Settings part but no card and no script.
    # On the live right after the deploy an edge may still answer from the version before (L360; on 28/12 the one without
    # the card): the home pages are asked again, up to 6 times 10 seconds apart, before it is a problem.
    $pcCard = '<section class="gwp-card" data-gw-push hidden'
    $pcEnHtml = $bhEnHtml
    $pcGrHtml = $bhGrHtml
    for ($pt = 0; $pt -le 6; $pt++) {
        if ($pt -gt 0) {
            Start-Sleep -Seconds 10
            $pcEnHtml = $enc8.GetString((Get-Web ($base + '/?gwcheck=' + $stamp + '-pce' + $pt) 'GB').bytes)
            if ($isLive) { $pcGrHtml = $enc8.GetString((Get-Web ($GrUrl + '/?gwcheck=' + $stamp + '-pcg' + $pt) 'GR').bytes) }
            else { $pcGrHtml = $enc8.GetString((Get-Web ($base + '/?gwcheck=' + $stamp + '-pcg' + $pt) 'GR' 'gr').bytes) }
        }
        $pcEn = ($pcEnHtml.Contains($pcCard) -and $pcEnHtml.Contains('/gw-push.js?v=') -and $pcEnHtml.Contains('data-gw-push-settings hidden'))
        $pcGr = ($pcGrHtml.Contains($pcCard) -and $pcGrHtml.Contains('/gw-push.js?v=') -and $pcGrHtml.Contains('data-gw-push-settings hidden'))
        if ($pcEn -and $pcGr) { break }
    }
    if ($pcEn -and $pcGr) { Say '  Κουτί ειδοποιήσεων (L373, L384, L386): ΕΝΤΑΞΕΙ - η κάρτα και το gw-push.js στην αρχική του gearworldhub.com και του gearworld.gr, το «Stop notifications» στις Ρυθμίσεις' $Ok }
    else { Say ('  Κουτί ειδοποιήσεων (L373, L384, L386): ΠΡΟΒΛΗΜΑ - gearworldhub.com: {0}, gearworld.gr: {1}' -f $pcEn, $pcGr) $Bad }
    # L361 (Blog · Άρθρα, 23/12): the pictures of the articles (public/blog-*.jpg) open as jpg on both addresses.
    $bImgs = @($newFiles | Where-Object { $_ -like 'public/blog-*.jpg' } | ForEach-Object { $_.Substring(6) })
    $bImgBad = @()
    foreach ($bi in $bImgs) {
        $w1 = Get-WebNew ($base + $bi + '?gwcheck=' + $stamp) '' '' $isLive
        if ($isLive) { $w2 = Get-WebNew ($GrUrl + $bi + '?gwcheck=' + $stamp) '' '' $isLive } else { $w2 = Get-Web ($base + $bi + '?gwcheck=' + $stamp) '' 'gr' }
        $ok1 = ($w1.status -eq 200 -and $w1.bytes.Length -gt 2 -and $w1.bytes[0] -eq 0xFF -and $w1.bytes[1] -eq 0xD8)
        $ok2 = ($w2.status -eq 200 -and $w2.bytes.Length -gt 2 -and $w2.bytes[0] -eq 0xFF -and $w2.bytes[1] -eq 0xD8)
        if (-not ($ok1 -and $ok2)) { $bImgBad += ('{0} ({1}/{2})' -f $bi, $w1.status, $w2.status) }
    }
    if ($bImgBad.Count -eq 0) { Say ('  Εικόνες των άρθρων (L361): ΕΝΤΑΞΕΙ - {0} εικόνες blog-*.jpg ανοίγουν και στο gearworldhub.com και στο gearworld.gr' -f $bImgs.Count) $Ok }
    else { Say ('  Εικόνες των άρθρων (L361): ΠΡΟΒΛΗΜΑ - δεν ανοίγουν: {0}' -f ($bImgBad -join ', ')) $Bad }
    $grBf = Get-Web ($base + '/black-friday/?gwcheck=' + $stamp) 'GR'
    $grBfHtml = $enc8.GetString($grBf.bytes)
    $grBfOk = ($grBf.status -eq 200 -and $grBfHtml.Contains('class="gd-note rt-country"') -and $grBfHtml.Contains('<a href="https://megastoresgearworld.com/gr/" translate="no">Mega Stores</a>') -and -not $grBfHtml.Contains('data-delivers="GB"') -and $grBfHtml.Contains('<h1>Black Friday 2026 on Gear World</h1>'))
    if ($ukDelivers -and $grBfOk) { Say '  /black-friday/ από Ελλάδα (L211): ΕΝΤΑΞΕΙ - κανένα κατάστημα ή κωδικός του UK, με τη γραμμή «Only the retailers we list for your country»' $Ok }
    else { Say ('  /black-friday/ ανά χώρα (L211): ΠΡΟΒΛΗΜΑ - σελίδα UK με data-delivers: {0}, από Ελλάδα: απάντηση {1}, σωστή: {2}' -f $ukDelivers, $grBf.status, $grBfOk) $Bad }
    # L216: the gift guides answer the questions people ask (Quick answers) and say the same in their structured data.
    $qa = Get-Web ($base + '/guides/christmas-gifts-for-him/?gwcheck=' + $stamp) 'GB'
    $qaHtml = $enc8.GetString($qa.bytes)
    if ($qa.status -eq 200 -and $qaHtml.Contains('<h2 id="gd-faq-h">Quick answers</h2>') -and $qaHtml.Contains('"@type":"FAQPage"') -and $qaHtml.Contains('What are some Christmas gifts for him under £25?')) { Say '  Οδηγοί δώρων με «Quick answers» και FAQPage (L216): ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  Οδηγοί δώρων με «Quick answers» (L216): ΠΡΟΒΛΗΜΑ - απάντηση {0}, «Quick answers»: {1}, FAQPage: {2}, ερώτηση «under £25»: {3}' -f $qa.status, $qaHtml.Contains('<h2 id="gd-faq-h">Quick answers</h2>'), $qaHtml.Contains('"@type":"FAQPage"'), $qaHtml.Contains('What are some Christmas gifts for him under £25?')) $Bad }
    # L119: the Mitgo tag right before </head> of the home page (a new secret takes a few seconds to reach every answer).
    # (L150: the Impact tag, when there is one, comes after it and right before </head>.)
    $mitgoRx = '<meta name="mitgo-verification" content="([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})">(?:<meta name=''impact-site-verification'' value=''[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}''>)?</head>'
    $mt = [regex]::Match($html, $mitgoRx)
    if ($MitgoCode) {
        for ($i = 1; $i -le 3 -and -not ($mt.Success -and $mt.Groups[1].Value -eq $MitgoCode); $i++) {
            Start-Sleep -Seconds 10
            $again = Get-Web ($base + '/?gwcheck=' + $stamp + '-m' + $i)
            $mt = [regex]::Match((New-Object System.Text.UTF8Encoding($false)).GetString($again.bytes), $mitgoRx)
        }
        if ($mt.Success -and $mt.Groups[1].Value -eq $MitgoCode) { Say '  Ετικέτα επαλήθευσης Mitgo στο <head> της αρχικής, με τον κωδικό σου: ΕΝΤΑΞΕΙ' $Ok }
        else { Say '  Ετικέτα επαλήθευσης Mitgo: ΠΡΟΒΛΗΜΑ - δεν τη βλέπω με τον κωδικό σου στο <head> της αρχικής.' $Bad }
    } elseif ($mt.Success) { Say '  Ετικέτα επαλήθευσης Mitgo στο <head> της αρχικής: υπάρχει (μυστικό MITGO_VERIFICATION του Worker): ΕΝΤΑΞΕΙ' $Ok }
    # L150: the Impact tag, exactly as Impact gives it, right before </head>.
    $impactRx = '<meta name=''impact-site-verification'' value=''([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})''></head>'
    $it = [regex]::Match($html, $impactRx)
    if ($ImpactCode) {
        for ($i = 1; $i -le 3 -and -not ($it.Success -and $it.Groups[1].Value -eq $ImpactCode); $i++) {
            Start-Sleep -Seconds 10
            $again = Get-Web ($base + '/?gwcheck=' + $stamp + '-i' + $i)
            $it = [regex]::Match((New-Object System.Text.UTF8Encoding($false)).GetString($again.bytes), $impactRx)
        }
        if ($it.Success -and $it.Groups[1].Value -eq $ImpactCode) { Say '  Ετικέτα επαλήθευσης Impact στο <head> της αρχικής, με τον κωδικό σου: ΕΝΤΑΞΕΙ' $Ok }
        else { Say '  Ετικέτα επαλήθευσης Impact: ΠΡΟΒΛΗΜΑ - δεν τη βλέπω με τον κωδικό σου στο <head> της αρχικής.' $Bad }
    } elseif ($it.Success) { Say '  Ετικέτα επαλήθευσης Impact στο <head> της αρχικής: υπάρχει (μυστικό IMPACT_VERIFICATION του Worker): ΕΝΤΑΞΕΙ' $Ok }
    # L213: the Convertiser tag in the <head> of the home page, right before the Mitgo tag.
    $convRx = '<meta name="convertiser-verification" content="([0-9a-f]{40})">'
    $cvHtml = $html
    $cv = [regex]::Match($cvHtml, $convRx)
    if ($ConvertiserCode) {
        for ($i = 1; $i -le 3 -and -not ($cv.Success -and $cv.Groups[1].Value -eq $ConvertiserCode -and $cv.Index -lt $cvHtml.IndexOf('</head>')); $i++) {
            Start-Sleep -Seconds 10
            $again = Get-Web ($base + '/?gwcheck=' + $stamp + '-c' + $i)
            $cvHtml = (New-Object System.Text.UTF8Encoding($false)).GetString($again.bytes)
            $cv = [regex]::Match($cvHtml, $convRx)
        }
        if ($cv.Success -and $cv.Groups[1].Value -eq $ConvertiserCode -and $cv.Index -lt $cvHtml.IndexOf('</head>')) { Say '  Ετικέτα επαλήθευσης Convertiser στο <head> της αρχικής, με τον κωδικό σου: ΕΝΤΑΞΕΙ' $Ok }
        else { Say '  Ετικέτα επαλήθευσης Convertiser: ΠΡΟΒΛΗΜΑ - δεν τη βλέπω με τον κωδικό σου στο <head> της αρχικής.' $Bad }
    } elseif ($cv.Success) { Say '  Ετικέτα επαλήθευσης Convertiser στο <head> της αρχικής: υπάρχει (μυστικό CONVERTISER_VERIFICATION του Worker): ΕΝΤΑΞΕΙ' $Ok }
    $rb = Get-Web ($base + '/robots.txt?gwcheck=' + $stamp)
    $rbText = (New-Object System.Text.UTF8Encoding($false)).GetString($rb.bytes)
    if (-not $isLive) {
        # The test address answers robots.txt itself with "Disallow: /" (photo-search.js previewResponse): the Hub's own
        # robots.txt with the Sitemap line is seen on gearworldhub.com only.
        if ($rb.status -eq 200 -and $rbText -match '(?m)^Disallow: /\s*$') { Say '  robots.txt της δοκιμαστικής: κλειστή για τις μηχανές αναζήτησης: ΕΝΤΑΞΕΙ' $Ok }
        else { Say ('  robots.txt της δοκιμαστικής: ΠΡΟΣΟΧΗ - δεν λέει Disallow: / (απάντηση {0})' -f $rb.status) $Warn }
    } else {
        $rbSitemap = ($rb.status -eq 200 -and $rbText.Contains('Sitemap: https://gearworldhub.com/sitemap.xml'))
        # L105: SERankingBacklinksBot may read nothing (its two lines, one after the other).
        $rbBot = ($rb.status -eq 200 -and $rbText -match '(?m)^User-agent: SERankingBacklinksBot[ \t]*\r?\nDisallow: /[ \t]*\r?$')
        if ($rbSitemap) { Say '  robots.txt με τη γραμμή Sitemap: ΕΝΤΑΞΕΙ' $Ok }
        else { Say ('  robots.txt: ΠΡΟΣΟΧΗ - δεν βλέπω τη γραμμή Sitemap (απάντηση {0})' -f $rb.status) $Warn }
        if ($rbBot) { Say '  robots.txt: «User-agent: SERankingBacklinksBot» με «Disallow: /» (L105): ΕΝΤΑΞΕΙ' $Ok }
        else { Say ('  robots.txt: ΠΡΟΣΟΧΗ - δεν βλέπω το «User-agent: SERankingBacklinksBot» με «Disallow: /» (L105, απάντηση {0}). Η cache κρατάει έως λίγα λεπτά: στείλε στο Claude αυτή την αναφορά.' -f $rb.status) $Warn }
    }
    $kf = Get-Web ($base + '/' + $IndexNowKey + '.txt?gwcheck=' + $stamp)
    $kfText = (New-Object System.Text.UTF8Encoding($false)).GetString($kf.bytes).Trim()
    if ($kf.status -eq 200 -and $kfText -eq $IndexNowKey) { Say '  Κλειδί IndexNow: ΕΝΤΑΞΕΙ' $Ok } else { Say ('  Κλειδί IndexNow: ΠΡΟΣΟΧΗ (απάντηση {0})' -f $kf.status) $Warn }
    # Security fixes (L106): the public Turnstile sitekey of the sign-up form, charset=utf-8 and the Report-Only policy.
    $ts = Get-Web ($base + '/api/turnstile?gwcheck=' + $stamp)
    $tsText = (New-Object System.Text.UTF8Encoding($false)).GetString($ts.bytes)
    if ($ts.status -eq 200 -and $tsText -match '"sitekey"') { Say '  Turnstile της φόρμας εγγραφής (/api/turnstile): ΕΝΤΑΞΕΙ' $Ok } else { Say ('  Turnstile της φόρμας εγγραφής: ΠΡΟΒΛΗΜΑ (απάντηση {0})' -f $ts.status) $Bad }
    $ct = $(if ($page.headers) { [string]$page.headers['Content-Type'] } else { '' })
    $ro = $(if ($page.headers) { [string]$page.headers['Content-Security-Policy-Report-Only'] } else { '' })
    if ($ct -match 'charset=utf-8' -and $ro -match 'challenges\.cloudflare\.com') { Say '  charset=utf-8 και CSP (Report-Only) της αρχικής: ΕΝΤΑΞΕΙ' $Ok } else { Say '  charset=utf-8 / CSP Report-Only της αρχικής: ΠΡΟΣΟΧΗ - δεν τα βλέπω ακόμα (cache;)' $Warn }
    $deals = Get-Web ($base + '/hub-deals.json?gwcheck=' + $stamp)
    if ($deals.status -eq 200) { Say '  Οι προσφορές (hub-deals.json) διαβάζονται: ΕΝΤΑΞΕΙ' $Ok } else { Say ('  Οι προσφορές (hub-deals.json): ΠΡΟΒΛΗΜΑ (απάντηση {0})' -f $deals.status) $Bad }
    # Google Ads compliance (L107): no Halloween code in the deals, Black Friday switched off in the script, the email box
    # without "prices we've checked".
    $dealsText = (New-Object System.Text.UTF8Encoding($false)).GetString($deals.bytes)
    $v2 = Get-Web ($base + '/hub-v2.js?gwcheck=' + $stamp)
    $v2Text = (New-Object System.Text.UTF8Encoding($false)).GetString($v2.bytes)
    $l107 = ($deals.status -eq 200 -and $dealsText -notmatch '(?i)halloween') -and ($v2.status -eq 200 -and $v2Text.Contains('"black-friday":false')) -and -not $html.Contains('prices we' + [char]0x27 + 've checked')
    if ($l107) { Say '  L107: καμία προσφορά Halloween, Black Friday κλειστή, το κουτί email χωρίς «prices we''ve checked»: ΕΝΤΑΞΕΙ' $Ok }
    else { Say '  L107: ΠΡΟΣΟΧΗ - δεν βλέπω ακόμα όλες τις αλλαγές (προσφορές χωρίς Halloween, Black Friday κλειστή, κουτί email). Η cache κρατάει λίγα λεπτά: στείλε στο Claude αυτή την αναφορά.' $Warn }
    # L177 (17/11/2026): the search finds what it names, for a UK visitor (?country=GB). One search per Gear World: one of
    # the first 3 results comes from a Gear World that sells it, every result delivers to the UK. A search that two Gear
    # Worlds really sell names both ('pgw,tgw': gaming chairs are in Technology's Gaming category too, L189, 18/11/2026). A search whose Gear
    # World did not answer is asked once more; still no answer = not checked (a warning about the site, L74), never a wrong
    # order. The Hub's own search failing twice, 2 or more wrong orders, or a product that does not deliver to the UK, are a
    # problem (no live).
    $searchSet = @(
        @('safety boots', 'cgw'), @('tablet', 'tgw'), @('dog bed', 'zgw'), @('gaming chair', 'pgw,tgw'), @('motorcycle helmet', 'bgw'),
        @('tyre inflator', 'agw,cgw'), @('suitcase', 'vgw'), @('yoga mat', 'sgw'), @('dress', 'wgw'), @('mens watch', 'mgw'),
        @('pram', 'kgw'), @('kettle', 'hgw'), @('bbq', 'ggw'))
    $wrongOrder = @(); $notChecked = @(); $hubErrors = @(); $notUk = 0; $missing = @(); $asked = 0
    foreach ($pair in $searchSet) {
        $sj = $null; $failedHere = @(); $want = @(([string]$pair[1]) -split ',')
        for ($try = 1; $try -le 2; $try++) {
            $sq = Get-Web ($base + '/api/search?q=' + [uri]::EscapeDataString($pair[0]) + '&country=GB&gwcheck=' + $stamp + '-' + $try)
            $sj = $null; $failedHere = @()
            try { $sj = (New-Object System.Text.UTF8Encoding($false)).GetString($sq.bytes) | ConvertFrom-Json } catch { $sj = $null }
            if ($sj -and $sj.PSObject.Properties['failed_sites'] -and $sj.failed_sites) { $failedHere = @($sj.failed_sites | ForEach-Object { [string]$_ }) }
            if ($sj -and $sj.ok -and @($want | Where-Object { $failedHere -notcontains $_ }).Count -gt 0) { break }
            Start-Sleep -Seconds 2
        }
        if (-not ($sj -and $sj.ok)) { $hubErrors += $pair[0]; continue }
        if (@($want | Where-Object { $failedHere -notcontains $_ }).Count -eq 0) { $notChecked += $pair[0]; continue }
        $asked++
        $missing += $failedHere
        $res = @($sj.results)
        $first3 = @($res | Select-Object -First 3 | ForEach-Object { [string]$_.site })
        if (@($first3 | Where-Object { $want -contains $_ }).Count -eq 0) {
            $one = $res | Select-Object -First 1
            $shown = ''
            if ($one) { $nm = [string]$one.product_name; $shown = '{0} {1}' -f $one.site, $nm.Substring(0, [Math]::Min(40, $nm.Length)) }
            $wrongOrder += ('{0} (1o: {1})' -f $pair[0], $shown)
        }
        $notUk += @($res | Where-Object { $d = @($_.delivers_to | Where-Object { $_ }); $d.Count -gt 0 -and -not ($d -contains 'GB' -or $d -contains 'WORLD') }).Count
        Start-Sleep -Milliseconds 300
    }
    $missing = @($missing | Sort-Object -Unique)
    # A search that could not be checked is a warning only while it is one or two: with 3 or more (or fewer than 10
    # searches checked) the search itself may be broken, so it is a problem (the check of 7406b610).
    if ($notChecked.Count -ge 3 -or $asked -lt 10) { $hubErrors += ('{0} αναζητήσεις χωρίς έλεγχο' -f ($notChecked.Count + $hubErrors.Count)) }
    if ($wrongOrder.Count -eq 0 -and $notUk -eq 0 -and $hubErrors.Count -eq 0) { Say ('  Αναζήτηση (L177): {0} αναζητήσεις, η καθεμία βγάζει στα 3 πρώτα το site που το πουλά, όλα στέλνουν UK: ΕΝΤΑΞΕΙ' -f $asked) $Ok }
    elseif ($wrongOrder.Count -le 1 -and $notUk -eq 0 -and $hubErrors.Count -eq 0) { Say ('  Αναζήτηση (L177): ΠΡΟΣΟΧΗ - 1 από {0} με άλλη σειρά: {1}' -f $asked, ($wrongOrder -join '; ')) $Warn }
    else {
        $why = @()
        if ($wrongOrder.Count -gt 0) { $why += ('με λάθος σειρά: {0}' -f ($wrongOrder -join '; ')) }
        if ($notUk -gt 0) { $why += ('{0} προϊόντα που δεν στέλνουν UK' -f $notUk) }
        if ($hubErrors.Count -gt 0) { $why += ('η αναζήτηση του Hub δεν απάντησε δύο φορές: {0}' -f ($hubErrors -join ', ')) }
        Say ('  Αναζήτηση (L177): ΠΡΟΒΛΗΜΑ - {0}' -f ($why -join '; ')) $Bad
    }
    if ($notChecked.Count -gt 0) { Say ('  Αναζήτηση (L177): ΠΡΟΣΟΧΗ - δεν ελέγχθηκαν (το site τους δεν απάντησε δύο φορές, L74): {0}' -f ($notChecked -join ', ')) $Warn }
    if ($missing.Count -gt 0) { Say ('  Αναζήτηση (L177): ΠΡΟΣΟΧΗ - δεν απάντησαν κάποια φορά: {0} (το site, όχι το Hub)' -f ($missing -join ', ')) $Warn }
    # L180 (Idea 9): a search typed as a sentence, for a UK visitor. This tool is a bot for the Hub, so only the rules read
    # it (never the model, L106): the product and the price limit in pounds, the Gear World that was named comes first,
    # and a plain search stays as typed (no "understood"). Any of the three wrong is a problem (no live).
    $sentenceBad = @()
    $askSentence = {
        param([string]$q)
        $r = Get-Web ($base + '/api/search?q=' + [uri]::EscapeDataString($q) + '&country=GB&gwcheck=' + $stamp + '-s')
        try { return ((New-Object System.Text.UTF8Encoding($false)).GetString($r.bytes) | ConvertFrom-Json) } catch { return $null }
    }
    $pound = [string][char]0x00A3
    $sj1 = & $askSentence ('i want to buy a tablet under ' + $pound + '200')
    if (-not ($sj1 -and $sj1.ok -and $sj1.PSObject.Properties['understood'] -and [string]$sj1.understood.item -eq 'tablet' -and [double]$sj1.understood.max_price -eq 200)) { $sentenceBad += 'tablet under 200' }
    elseif (@($sj1.results | Where-Object { ([string]$_.currency -eq '' -or [string]$_.currency -eq 'GBP') -and [double]$_.price -gt 200 }).Count -gt 0) { $sentenceBad += 'tablet: price over 200' }
    $sj2 = & $askSentence 'perfume for her'
    $firstSite = ''
    if ($sj2 -and @($sj2.results).Count -gt 0) { $firstSite = [string](@($sj2.results)[0].site) }
    if (-not ($sj2 -and $sj2.ok -and $sj2.PSObject.Properties['understood'] -and [string]$sj2.understood.site -eq 'wgw' -and ($firstSite -eq '' -or $firstSite -eq 'wgw'))) { $sentenceBad += ('perfume for her (1' + [char]0x03BF + ': {0})' -f $firstSite) }
    $sj3 = & $askSentence 'kettle'
    if (-not ($sj3 -and $sj3.ok -and -not $sj3.PSObject.Properties['understood'])) { $sentenceBad += 'kettle' }
    if ($sentenceBad.Count -eq 0) { Say '  Αναζήτηση με πρόταση (L180): «i want to buy a tablet under £200» = tablet έως £200, «perfume for her» = πρώτα Women''s Gear World, το «kettle» μένει όπως γράφτηκε: ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('  Αναζήτηση με πρόταση (L180): ΠΡΟΒΛΗΜΑ - {0}' -f ($sentenceBad -join '; ')) $Bad }
    $s = Get-Web ($base + '/api/search?q=suitcase&worlds=vgw&max_price=100')
    try {
        $j = (New-Object System.Text.UTF8Encoding($false)).GetString($s.bytes) | ConvertFrom-Json
        $items = @($j.results)
        $sitesSeen = @($items | ForEach-Object { [string]$_.site } | Sort-Object -Unique)
        $tooDear = @($items | Where-Object { [double]$_.price -gt 100 })
        $filtersOk = ($j.ok -and $j.filters -and (@($j.filters.worlds) -join ',') -eq 'vgw' -and [double]$j.filters.max_price -eq 100)
        if ($filtersOk -and ($sitesSeen.Count -eq 0 -or ($sitesSeen -join ',') -eq 'vgw') -and $tooDear.Count -eq 0) {
            Say ('  «Βρες δώρο» (Travel, έως £100, "suitcase"): {0} προϊόντα, μόνο από VGW και μέχρι £100: ΕΝΤΑΞΕΙ' -f $items.Count) $Ok
            # L153: how many of them say where their retailer delivers (delivers_to from the site, since its update of L151).
            $withShip = @($items | Where-Object { @($_.delivers_to | Where-Object { $_ }).Count -gt 0 })
            if ($items.Count -gt 0 -and $withShip.Count -eq $items.Count) { Say ('  Γραμμή «<κατάστημα> delivers to» (L153): και τα {0} προϊόντα έχουν χώρες παράδοσης: ΕΝΤΑΞΕΙ' -f $items.Count) $Ok }
            elseif ($items.Count -gt 0) { Say ('  Γραμμή «<κατάστημα> delivers to» (L153): {0} από {1} προϊόντα έχουν χώρες παράδοσης (το VGW δεν έχει ακόμα την έκδοση L151;)' -f $withShip.Count, $items.Count) $Warn }
        } else {
            Say ('  «Βρες δώρο»: ΠΡΟΒΛΗΜΑ - φίλτρα {0}, sites {1}, ακριβότερα από £100: {2}' -f $filtersOk, ($sitesSeen -join ','), $tooDear.Count) $Bad
        }
    } catch {
        Say ('  «Βρες δώρο»: ο έλεγχος δεν ολοκληρώθηκε ({0})' -f $_.Exception.Message) $Warn
    }
}

# IndexNow: the pages of the live sitemap (the gwh-sitemap Worker, read only), else the 6 pages it listed on 31/10/2026.
function Send-IndexNow {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $urls = @()
    $sm = Get-Web ($LiveUrl + '/sitemap.xml')
    if ($sm.status -eq 200) {
        $xml = (New-Object System.Text.UTF8Encoding($false)).GetString($sm.bytes)
        foreach ($m in [regex]::Matches($xml, '<loc>\s*(https://gearworldhub\.com/[^<\s]*)\s*</loc>')) { $urls += $m.Groups[1].Value }
    }
    if ($urls.Count -eq 0) { $urls = @('/', '/privacy/', '/terms/', '/cookies/', '/contact/', '/affiliate-disclosure/') | ForEach-Object { $LiveUrl + $_ } }
    $body = @{ host = 'gearworldhub.com'; key = $IndexNowKey; keyLocation = ($LiveUrl + '/' + $IndexNowKey + '.txt'); urlList = @($urls) } | ConvertTo-Json -Depth 3
    try {
        $r = Invoke-WebRequest -UseBasicParsing -Method Post -Uri 'https://api.indexnow.org/indexnow' -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 30
        $code = [int]$r.StatusCode
    } catch {
        $code = 0
        if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    }
    if ($code -eq 200 -or $code -eq 202) { Say ('IndexNow: {0} σελίδες στάλθηκαν (απάντηση {1}): ΕΝΤΑΞΕΙ' -f $urls.Count, $code) $Ok; return $true }
    Say ('IndexNow: ΠΡΟΣΟΧΗ - απάντηση {0}. Το Hub είναι εντάξει· ξανατρέξε με -Step indexnow -Apply σε λίγα λεπτά.' -f $code) $Warn
    return $false
}

# No public test address for the live Hub (security fixes F04, lessons L106): its wrangler.toml has no routes (the domain is
# set in Cloudflare), so without these two lines every deploy switched gear-world-hub.<account>.workers.dev on again. The
# lines go right after the name line (top level, before the first [table]; at the very top when that line has another
# form). Returns the text unchanged when both are already false. Test-HubNoTestAddress says whether the top level
# really has both: the live step checks it after the change and stops before any deploy when it does not.
function Get-TomlTopLevel([string]$text) {
    $m = [regex]::Match($text, '(?m)^[ \t]*\[')
    if ($m.Success) { return $text.Substring(0, $m.Index) }
    return $text
}
function Test-HubNoTestAddress([string]$text) {
    $top = Get-TomlTopLevel $text
    $wd = @([regex]::Matches($top, '(?m)^workers_dev[ \t]*=.*$'))
    $pu = @([regex]::Matches($top, '(?m)^preview_urls[ \t]*=.*$'))
    if ($wd.Count -ne 1 -or $pu.Count -ne 1) { return $false }
    return (($wd[0].Value -match '^workers_dev[ \t]*=[ \t]*false[ \t]*(#.*)?\r?$') -and ($pu[0].Value -match '^preview_urls[ \t]*=[ \t]*false[ \t]*(#.*)?\r?$'))
}
function Set-HubNoTestAddress([string]$text) {
    $nl = $(if ($text.Contains("`r`n")) { "`r`n" } else { "`n" })
    $top = Get-TomlTopLevel $text
    $rest = $text.Substring($top.Length)
    $top = [regex]::Replace($top, '(?m)^workers_dev[ \t]*=[ \t]*true[ \t]*(?=\r?$)', 'workers_dev = false')
    $top = [regex]::Replace($top, '(?m)^preview_urls[ \t]*=[ \t]*true[ \t]*(?=\r?$)', 'preview_urls = false')
    $anchor = '(?m)^(name[ \t]*=[ \t]*"gear-world-hub"[ \t]*)(?=\r?$)'
    foreach ($key in @('preview_urls', 'workers_dev')) {
        if ($top -match ('(?m)^' + $key + '[ \t]*=')) { continue }
        if ($top -match $anchor) { $top = [regex]::Replace($top, $anchor, ('$1' + $nl + $key + ' = false')) }
        else { $top = $key + ' = false' + $nl + $top }
    }
    return $top + $rest
}

# Is everything ready for the security release (L106)? The Hub's Turnstile keys (names only) and, unless -NoHttpCheck,
# the 13 sites already sending the Turnstile token of their box (read-only GET of each home page).
function Get-SecurityReadiness([string]$folder) {
    $state = @{ secretsOk = $false; missing = @(); sitesChecked = $false; notReady = @() }
    $hs = Invoke-Wrangler $folder ('secret list --name {0}' -f $HubWorker) -Retry
    $list = Get-JsonArray $hs.text
    $names = @()
    if ($list) { $names = @($list | ForEach-Object { [string]$_.name }) }
    $state.missing = @($HubTurnstileSecrets | Where-Object { $names -notcontains $_ })
    $state.secretsOk = ($hs.code -eq 0 -and $null -ne $list -and $state.missing.Count -eq 0)
    if (-not $NoHttpCheck) {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $state.sitesChecked = $true
        foreach ($sd in $SiteDomains) {
            $w = Get-Web ('https://' + $sd + '/?gwcheck=' + $stamp)
            $h = (New-Object System.Text.UTF8Encoding($false)).GetString($w.bytes)
            if ($w.status -ne 200 -or $h -notmatch 'data-du-turnstile') { $state.notReady += $sd }
        }
    }
    return $state
}

# ---------------- start ----------------
Say ('GWH HUB V2 («Συνδυασμός») - step: {0} - {1} - {2}' -f $Step, $(if ($Apply) { 'APPLY (με έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) $Ok
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
# L119: the Mitgo code as Mitgo gives it (a paste may add spaces or capitals); nothing of another form becomes a secret.
$MitgoCode = ([string]$MitgoCode).Trim().ToLowerInvariant()
$ImpactCode = ([string]$ImpactCode).Trim().ToLowerInvariant()
$ConvertiserCode = ([string]$ConvertiserCode).Trim().ToLowerInvariant()
if ($ConvertiserCode -and $ConvertiserCode -notmatch '^[0-9a-f]{40}$') {
    Say 'Ο κωδικός του Convertiser (-ConvertiserCode) δεν έχει τη μορφή που δίνει το Convertiser (40 ψηφία και γράμματα a-f): ΔΕΝ άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' $Bad
    Finish 21
}
if ($ImpactCode -and $ImpactCode -notmatch '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') {
    Say 'Ο κωδικός του Impact (-ImpactCode) δεν έχει τη μορφή που δίνει το Impact (8-4-4-4-12 ψηφία και γράμματα a-f): ΔΕΝ άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' $Bad
    Finish 21
}
if ($MitgoCode -and $MitgoCode -notmatch '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') {
    Say 'Ο κωδικός του Mitgo (-MitgoCode) δεν έχει τη μορφή που δίνει το Mitgo (8-4-4-4-12 ψηφία και γράμματα a-f): ΔΕΝ άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' $Bad
    Finish 21
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }

if ($Step -eq 'indexnow') {
    Say 'Τι θα γίνει: ενημερώνω το IndexNow (Bing, Yandex κ.ά.) ότι οι σελίδες του sitemap του Hub άλλαξαν. Το Hub, η D1 και τα sites ΔΕΝ αλλάζουν.'
    if (-not $Apply) { Say 'Δοκιμή μόνο (χωρίς -Apply): δεν στάλθηκε τίποτα.' $Ok; Finish 0 }
    if ($NoHttpCheck) { Say 'Χωρίς δίκτυο (-NoHttpCheck): δεν στάλθηκε τίποτα.' $Warn; Finish 0 }
    if (Send-IndexNow) { Finish 0 } else { Finish 14 }
}

# 1. The version that runs live (live-baseline.txt) and the files of this version (the repo)
$baseline = @()
$liveLabel = 'live-baseline.txt'
if (-not $BaselineFile) { $BaselineFile = Join-Path (Join-Path (Join-Path $repo 'sites') 'gwh') 'live-baseline.txt' }
foreach ($line in [System.IO.File]::ReadAllLines($BaselineFile)) {
    if ($line -match '^\s*#\s*version:\s*(.+)$') { $liveLabel = $Matches[1].Trim(); continue }
    if ($line -match '^\s*#' -or -not $line.Trim()) { continue }
    $p = $line -split ' \| '
    if ($p.Count -ge 4) { $baseline += @{ path = $p[0]; bytes = [long]$p[1]; sha = $p[2].ToLowerInvariant(); kind = $p[3] } }
}
if ($baseline.Count -eq 0) { Say 'Το live-baseline.txt είναι άδειο: ΔΕΝ αλλάζω τίποτα. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 13 }
$baseSha = @{}
foreach ($b in $baseline) { $baseSha[$b.path] = $b.sha }

$gwhRepo = Join-Path (Join-Path $repo 'sites') 'gwh'
$newFiles = @('worker.js', 'photo-search.js', 'poster-scan.js', 'mailerlite.js', 'members.js', 'security.js', 'remind.js', 'gr-pages.js', 'gr-texts.js', 'photos-blocked.js', 'gr-texts.js', 'gr-lists.js', 'blog.js', 'day-pick.js', 'push.js')
$pubRepo = Join-Path $gwhRepo 'public'
foreach ($f in @(Get-ChildItem -LiteralPath $pubRepo -Recurse -File | Sort-Object FullName)) {
    $newFiles += ('public/' + $f.FullName.Substring($pubRepo.Length).TrimStart('\', '/').Replace('\', '/'))
}
$newSha = @{}
foreach ($rel in $newFiles) { $newSha[$rel] = Get-FileSha (Local-Path $gwhRepo $rel) }
# The files this version changes or adds, compared with the version that runs live.
$plan = @($newFiles | Where-Object { -not $baseSha.ContainsKey($_) -or $baseSha[$_] -ne $newSha[$_] })

# 2. The hub folder on this PC: still the version that runs live, or already this version?
$cfgPc = Join-Path $HubDir 'wrangler.toml'
if (-not (Test-Path -LiteralPath $cfgPc)) { Say ('Δεν βρήκα το Hub στον υπολογιστή ({0}). Στείλε στο Claude αυτό το μήνυμα.' -f $HubDir) $Bad; Finish 2 }
$cfgText = [System.IO.File]::ReadAllText($cfgPc)
if ($cfgText -notmatch ('(?m)^\s*name\s*=\s*"{0}"' -f $HubWorker)) { Say 'Το wrangler.toml του Hub δεν είναι αυτό που περίμενα: σταμάτησα.' $Bad; Finish 2 }
$postersOn = ($cfgText -match '(?m)^\s*binding\s*=\s*"POSTERS"')
$pub = Join-Path $HubDir 'public'
$pcFiles = @()
if (Test-Path -LiteralPath $pub) {
    foreach ($f in @(Get-ChildItem -LiteralPath $pub -Recurse -File)) {
        $pcFiles += ('public/' + $f.FullName.Substring($pub.Length).TrimStart('\', '/').Replace('\', '/'))
    }
}
$changed = @()
foreach ($b in $baseline) {
    $sha = Get-FileSha (Local-Path $HubDir $b.path)
    if (-not $sha) { $changed += ($b.path + ' (λείπει)') } elseif ($sha -ne $b.sha) { $changed += $b.path }
}
$notNew = @()
foreach ($rel in $newFiles) { if ((Get-FileSha (Local-Path $HubDir $rel)) -ne $newSha[$rel]) { $notNew += $rel } }
$extraBase = @($pcFiles | Where-Object { -not $baseSha.ContainsKey($_) })
$extraAll = @($pcFiles | Where-Object { -not $baseSha.ContainsKey($_) -and -not $newSha.ContainsKey($_) })
$pcIsBaseline = ($changed.Count -eq 0 -and $extraBase.Count -eq 0)
$pcIsNew = ($notNew.Count -eq 0 -and $extraAll.Count -eq 0)
if ($pcIsBaseline -and $plan.Count -gt 0) {
    Say ('Φάκελος του Hub στον υπολογιστή: ίδιος με την έκδοση που τρέχει live ({0}, {1} αρχεία): ΕΝΤΑΞΕΙ' -f $liveLabel, $baseline.Count) $Ok
} elseif ($pcIsNew) {
    Say ('Φάκελος του Hub στον υπολογιστή: έχει ήδη αυτή την έκδοση ({0} αρχεία): ΕΝΤΑΞΕΙ' -f $newFiles.Count) $Ok
} else {
    Say ('Φάκελος του Hub στον υπολογιστή: ΠΡΟΒΛΗΜΑ - άλλαξε μετά την έκδοση {0}, και δεν είναι ούτε αυτή η έκδοση:' -f $liveLabel) $Bad
    foreach ($c in $changed) { Say ('  - άλλαξε: ' + $c) }
    foreach ($x in $extraBase) { Say ('  - νέο αρχείο: ' + $x) }
}
if ($postersOn) { Say 'Μέτρηση αφισών (POSTERS) στη ρύθμιση του Hub: υπάρχει: ΕΝΤΑΞΕΙ' $Ok }
else { Say 'Μέτρηση αφισών (POSTERS) στη ρύθμιση του Hub: ΔΕΝ υπάρχει ακόμα. Πρώτα το «ΕΓΚΡΙΝΩ POSTER STATS» (το preview μπορεί να γίνει από τώρα).' $Warn }

# 3. The live gearworldhub.com, read like a browser: still the version of the baseline, or already this version?
$liveState = 'unknown'
$unread = @()
if (-not $NoHttpCheck) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    # robots.txt is not compared: Cloudflare puts its managed Content Signals above the Hub's own lines (Test-Site reads it).
    $paths = @(@($baseline | Where-Object { $_.path -like 'public/*' } | ForEach-Object { $_.path }) + @($newFiles | Where-Object { $_ -like 'public/*' }) | Where-Object { $_ -ne 'public/robots.txt' } | Sort-Object -Unique)
    $isBase = $true
    $isNew = $true
    $diff = @()
    foreach ($rel in $paths) {
        $sha = Get-LiveSha ($LiveUrl + (Get-UrlPath $rel) + '?gwcheck=' + $stamp) ($rel -match '\.html$')
        if ($sha -eq 'error') { $unread += $rel; continue }
        $okBase = ($baseSha.ContainsKey($rel) -and $sha -eq $baseSha[$rel]) -or (-not $baseSha.ContainsKey($rel) -and $sha -eq 'missing')
        $okNew = ($newSha.ContainsKey($rel) -and $sha -eq $newSha[$rel])
        if (-not $okBase) { $isBase = $false }
        if ($newSha.ContainsKey($rel) -and -not $okNew) { $isNew = $false }
        if (-not $okBase -and -not $okNew) { $diff += $rel }
    }
    if ($unread.Count -gt 0) {
        Say 'Live gearworldhub.com: ΠΡΟΣΟΧΗ - δεν μπόρεσα να διαβάσω κάποια αρχεία (δίκτυο;). Ξανατρέξε την εντολή σε λίγο:' $Warn
        foreach ($x in $unread) { Say ('  - ' + $x) }
    } else {
        if ($isBase) { $liveState = 'baseline' } elseif ($isNew) { $liveState = 'new' } else { $liveState = 'mixed' }
        if ($liveState -eq 'baseline') { Say ('Live gearworldhub.com: ίδιο με την έκδοση {0} ({1} αρχεία της σελίδας): ΕΝΤΑΞΕΙ' -f $liveLabel, $paths.Count) $Ok }
        elseif ($liveState -eq 'new') { Say ('Live gearworldhub.com: έχει ήδη αυτή την έκδοση ({0} αρχεία της σελίδας): ΕΝΤΑΞΕΙ' -f $paths.Count) $Ok }
        else {
            Say ('Live gearworldhub.com: ΠΡΟΒΛΗΜΑ - δεν είναι ούτε η έκδοση {0} ούτε αυτή η έκδοση. Αρχεία:' -f $liveLabel) $Bad
            foreach ($x in $diff) { Say ('  - ' + $x) }
        }
    }
}

# 4. Cloudflare login and the live version of the Worker (read-only)
if (-not (Test-Path -LiteralPath $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }
$deploy = Prepare-Deploy
$gwh = Join-Path (Join-Path $deploy 'sites') 'gwh'
$who = Invoke-Wrangler $gwh 'whoami' -Retry
if ($who.text -notmatch '(?i)associated with the email|you are logged in') {
    if ($who.text -match '(?i)not authenticated|wrangler login') { Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare. Στείλε στο Claude αυτό το μήνυμα.' $Bad }
    else { Say 'Δεν μπόρεσα να ελέγξω τη σύνδεση με το Cloudflare. Στείλε στο Claude αυτό το μήνυμα.' $Bad }
    foreach ($line in @($who.text -split "`n" | Select-Object -Last 15)) { Say ('  ' + $line) }
    Finish 4
}
Say 'Cloudflare login: ΕΝΤΑΞΕΙ' $Ok
$liveVersion = Get-LiveVersion $gwh $HubWorker
if ($liveVersion) { Say ('Ζωντανή έκδοση του Worker "{0}": βρέθηκε (για επαναφορά): ΕΝΤΑΞΕΙ' -f $HubWorker) $Ok }
else { Say ('Ζωντανή έκδοση του Worker "{0}": ΠΡΟΒΛΗΜΑ - δεν τη βρήκα (χρειάζεται για επαναφορά)' -f $HubWorker) $Bad }

# ---------------- gr-domain: gearworld.gr on the Hub Worker (lessons L293) ----------------
# Custom Domains through wrangler (triggers deploy, as the sites get theirs from their routes): the 4 addresses together,
# because wrangler keeps only the domains it is given. The code is not uploaded again.
function Get-GrDomainsConfig([string]$tomlText) {
    $nameLine = [regex]::Match($tomlText, ('(?m)^\s*name\s*=\s*"{0}"[^\r\n]*' -f $HubWorker))
    if (-not $nameLine.Success) { return '' }
    $routes = 'routes = [ ' + ((@($HubDomains | ForEach-Object { '{{ pattern = "{0}", custom_domain = true }}' -f $_ })) -join ', ') + ' ]'
    $at = $nameLine.Index + $nameLine.Length
    return ($tomlText.Substring(0, $at) + "`r`n" + $routes + $tomlText.Substring($at))
}
if ($Step -eq 'gr-domain') {
    Say ''
    Say 'Τι θα γίνει:'
    Say ('  - Οι διευθύνσεις gearworld.gr και www.gearworld.gr συνδέονται με τον Worker του Hub "{0}". Το Cloudflare φτιάχνει μόνο του τις εγγραφές DNS και το πιστοποιητικό https.' -f $HubWorker)
    Say '  - Το gearworldhub.com και το www.gearworldhub.com μένουν όπως είναι (γράφονται κι αυτά στη λίστα: το wrangler κρατά μόνο όσες διευθύνσεις του δίνουμε).'
    Say '  - Ο κώδικας του Hub ΔΕΝ ξανανεβαίνει. Η D1, τα sites και ο gwh-sitemap ΔΕΝ αλλάζουν.'
    if ($cfgText -match '(?m)^\s*routes\s*=') { Say 'Το wrangler.toml του Hub έχει ήδη routes: δεν το περίμενα. ΔΕΝ άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' $Bad; Finish 2 }
    $grCfgText = Get-GrDomainsConfig $cfgText
    if (-not $grCfgText) { Say 'Το wrangler.toml του Hub δεν έχει τη μορφή που περίμενα. ΔΕΝ άλλαξε τίποτα.' $Bad; Finish 2 }
    # The code with gearworld.gr must already be live: only then gearworldhub.com/gr/ sends to gearworld.gr. Otherwise
    # gearworld.gr would show the English Hub.
    if (-not $NoHttpCheck) {
        $mv = Get-Web ($LiveUrl + '/gr/?gwcheck=' + $stamp) '' '' $true
        $loc = ''
        if ($mv.headers) { $loc = [string]$mv.headers['Location'] }
        if (-not ($mv.status -eq 301 -and $loc.StartsWith($GrUrl + '/?'))) {
            Say ('Το live Hub δεν έχει ακόμα τον κώδικα του gearworld.gr (το gearworldhub.com/gr/ απαντά {0}). Πρώτα το live (ΕΓΚΡΙΝΩ HUB GR LIVE). ΔΕΝ άλλαξε τίποτα.' -f $mv.status) $Bad
            Finish 15
        }
        Say 'Το live Hub έχει τον κώδικα του gearworld.gr (το gearworldhub.com/gr/ στέλνει εκεί): ΕΝΤΑΞΕΙ' $Ok
    }
    if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' $Ok; Finish 0 }
    if (-not (Confirm-Approval $PhraseDomain)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' $Warn; Finish 1 }
    $grCfg = Join-Path $HubDir 'wrangler.gr-domains.toml'
    try {
        [System.IO.File]::WriteAllText($grCfg, $grCfgText, (New-Object System.Text.UTF8Encoding($false)))
        $t = Invoke-Wrangler $gwh ('triggers deploy --config "{0}"' -f $grCfg) -Retry
    } finally {
        Remove-Item -LiteralPath $grCfg -Force -ErrorAction SilentlyContinue
    }
    Say 'Επαναφορά (μόνο με έγκριση): Cloudflare > Workers & Pages > gear-world-hub > Settings > Domains & Routes > gearworld.gr και www.gearworld.gr > Remove: https://dash.cloudflare.com/?to=/:account/workers/services/view/gear-world-hub/production/settings'
    if ($t.code -ne 0) {
        Say 'Η σύνδεση του gearworld.gr απέτυχε. Έξοδος του wrangler:' $Bad
        foreach ($line in @($t.text -split "`n" | Select-Object -Last 20)) { Say ('  ' + $line) }
        if (-not $NoHttpCheck) {
            $hubNow = Get-Web ($LiveUrl + '/?gwcheck=' + $stamp + '-d') 'GB'
            if ($hubNow.status -eq 200) { Say 'Το gearworldhub.com απαντά κανονικά: ΕΝΤΑΞΕΙ' $Ok } else { Say ('ΠΡΟΒΛΗΜΑ: το gearworldhub.com απαντά {0}. Στείλε ΑΜΕΣΑ στο Claude αυτή την αναφορά.' -f $hubNow.status) $Bad }
        }
        Finish 16
    }
    Say ('Οι 4 διευθύνσεις του Worker "{0}": {1}' -f $HubWorker, ($HubDomains -join ', ')) $Ok
    if ($NoHttpCheck) { Say 'Χωρίς έλεγχο δικτύου (-NoHttpCheck).'; Finish 0 }
    $enc = New-Object System.Text.UTF8Encoding($false)
    $hubNow = Get-Web ($LiveUrl + '/?gwcheck=' + $stamp + '-h') 'GB'
    if ($hubNow.status -eq 200 -and $enc.GetString($hubNow.bytes).Contains('id="hubSearch"')) { Say 'Το gearworldhub.com απαντά κανονικά: ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('ΠΡΟΒΛΗΜΑ: το gearworldhub.com απαντά {0}. Στείλε ΑΜΕΣΑ στο Claude αυτή την αναφορά.' -f $hubNow.status) $Bad }
    # The DNS records and the https certificate of a new Custom Domain take from seconds to a few minutes.
    $grLive = $false
    $miss = @()
    $last = 0
    for ($try = 1; $try -le 24; $try++) {
        Start-Sleep -Seconds 20
        $g = Get-Web ($GrUrl + '/?gwcheck=' + $stamp + '-' + $try) 'GB'
        $last = $g.status
        if ($g.status -eq 200) {
            $miss = @(Test-GrHome ($enc.GetString($g.bytes)))
            if ($miss.Count -eq 0) { $grLive = $true; break }
        }
    }
    if (-not $grLive) {
        if ($last -eq 200) { Say ('gearworld.gr: ΠΡΟΒΛΗΜΑ - ανοίγει, αλλά λείπει/λάθος: {0}. Στείλε στο Claude αυτή την αναφορά.' -f ($miss -join ', ')) $Bad; Finish 17 }
        Say ('gearworld.gr: ΠΡΟΣΟΧΗ - δεν άνοιξε ακόμα από αυτόν τον υπολογιστή μετά από 24 δοκιμές (απάντηση {0}): το Cloudflare ετοιμάζει ακόμα το DNS ή το https, ή ο υπολογιστής κρατά την παλιά απάντηση του DNS. Δεν χρειάζεται να κάνεις κάτι: το Claude το ελέγχει από έξω.' -f $last) $Warn
        Finish 0
    }
    Say 'gearworld.gr: ανοίγει στα ελληνικά, canonical gearworld.gr, μόνο «Gear World»: ΕΝΤΑΞΕΙ' $Ok
    $w = Get-Web ('https://www.gearworld.gr/?gwcheck=' + $stamp) '' '' $true
    $wl = ''
    if ($w.headers) { $wl = [string]$w.headers['Location'] }
    if ($w.status -eq 301 -and $wl.StartsWith($GrUrl + '/')) { Say 'www.gearworld.gr στέλνει στο gearworld.gr (301): ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('www.gearworld.gr: ΠΡΟΣΟΧΗ - απάντηση {0} (ίσως ετοιμάζεται ακόμα το https). Το Claude το ελέγχει από έξω.' -f $w.status) $Warn }
    $rb = Get-Web ($GrUrl + '/robots.txt?gwcheck=' + $stamp)
    if ($rb.status -eq 200 -and $enc.GetString($rb.bytes).Contains('Sitemap: https://gearworld.gr/sitemap.xml')) { Say 'robots.txt του gearworld.gr με το δικό του sitemap: ΕΝΤΑΞΕΙ' $Ok }
    else { Say ('robots.txt του gearworld.gr: ΠΡΟΣΟΧΗ - απάντηση {0}' -f $rb.status) $Warn }
    Say ''
    Say 'ΕΤΟΙΜΟ: το https://gearworld.gr λειτουργεί.' $Ok
    Finish 0
}

# ---------------- register: Pets Gear World in the Hub's list of sites (D1 gear-world-registry) ----------------
if ($Step -eq 'register') {
    Say ''
    Say 'Τι θα γίνει:'
    Say '  - Μία νέα γραμμή στη D1 του Hub (πίνακας sites): ZGW, Pets Gear World, petsgearworld.com.'
    Say '  - Έτσι η αναζήτηση του Hub (και με φωτογραφία) ψάχνει και στο Pets. Οι άλλες γραμμές ΔΕΝ αλλάζουν.'
    Say '  - Πρώτα σημείο επαναφοράς (Cloudflare Time Travel) της D1 του Hub.'
    $dl = Invoke-Wrangler $gwh 'd1 list --json' -Retry
    $list = Get-JsonArray $dl.text
    $dbId = ''
    if ($list) { foreach ($d in $list) { if ($d.name -eq $DbName) { $dbId = [string]$d.uuid } } }
    if (-not $dbId) { Say ('Δεν βρήκα τη D1 "{0}". Δεν αλλάζω τίποτα.' -f $DbName) $Bad; Finish 5 }
    $q = Invoke-Wrangler $gwh ('d1 execute {0} --remote --json --command "SELECT site_key FROM sites WHERE site_key = ''ZGW'' OR domain = ''petsgearworld.com''"' -f $DbName) -Retry
    if ($q.code -ne 0) { Say 'Δεν μπόρεσα να διαβάσω τη λίστα sites του Hub. Δεν αλλάζω τίποτα. Έξοδος:' $Bad; Say $q.text; Finish 5 }
    if ($q.text -match '"site_key"\s*:\s*"ZGW"') { Say 'Το Pets (ZGW) είναι ήδη στη λίστα sites του Hub: τίποτα να αλλάξω.' $Ok; Finish 0 }
    if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' $Ok; Finish 0 }
    if (-not (Confirm-Approval $PhraseRegister)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' $Warn; Finish 1 }
    $bdir = Join-Path $WorkDir 'backups'
    if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
    $tt = Invoke-Wrangler $gwh ('d1 time-travel info {0}' -f $DbName) -Retry
    $bm = [regex]::Match($tt.text, '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}')
    if (-not $bm.Success) { Say 'Δεν βρήκα σημείο επαναφοράς της D1 του Hub: για ασφάλεια ΔΕΝ αλλάζω τίποτα.' $Bad; Finish 11 }
    $note = @(
        ('Hub D1 restore point before adding Pets Gear World (ZGW), {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm')),
        'To go back (only with approval), in PowerShell:',
        ('  npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $DbName, $bm.Value),
        "Or remove only the new row: npx wrangler d1 execute $DbName --remote --command `"DELETE FROM sites WHERE site_key = 'ZGW'`""
    ) -join "`r`n"
    $noteFile = Join-Path $bdir ('gwh-registry-before-zgw-' + $stamp + '.txt')
    [System.IO.File]::WriteAllText($noteFile, $note, (New-Object System.Text.UTF8Encoding($false)))
    Say ('Σημείο επαναφοράς: {0}' -f $noteFile) $Ok
    $sql = Join-Path $bdir ('add-zgw-site-' + $stamp + '.sql')
    # OR IGNORE: site_key and domain are UNIQUE, so running it twice never adds a second row.
    $sqlText = @(
        "INSERT OR IGNORE INTO sites (site_key, site_name, domain, audience, destination_db, destination_worker, priority, is_active)",
        "VALUES ('ZGW', 'Pets Gear World', 'petsgearworld.com', 'pets', 'pets-gear-world', 'pets-gear-world', (SELECT COALESCE(MAX(priority), 0) + 10 FROM sites), 1);"
    ) -join "`n"
    [System.IO.File]::WriteAllText($sql, $sqlText + "`n", (New-Object System.Text.UTF8Encoding($false)))
    $x = Invoke-Wrangler $gwh ('d1 execute {0} --remote --file "{1}"' -f $DbName, $sql) -Retry
    if ($x.code -ne 0) { Say 'Η γραμμή του Pets στη D1 του Hub δεν μπήκε. Τίποτα άλλο δεν άλλαξε. Έξοδος:' $Bad; Say $x.text; Finish 12 }
    $v = Invoke-Wrangler $gwh ('d1 execute {0} --remote --json --command "SELECT site_key FROM sites WHERE site_key = ''ZGW''"' -f $DbName) -Retry
    if ($v.text -notmatch '"site_key"\s*:\s*"ZGW"') { Say 'Η γραμμή γράφτηκε αλλά δεν τη βρίσκω: στείλε αυτή την αναφορά στο Claude.' $Warn; Finish 12 }
    Say 'Το Pets (ZGW) μπήκε στη λίστα sites του Hub: η αναζήτηση του gearworldhub.com ψάχνει τώρα και εκεί.' $Ok
    if (-not $NoHttpCheck) {
        Start-Sleep -Seconds 5
        $s = Get-Web ($LiveUrl + '/api/search?q=dog&worlds=zgw')
        try {
            $j = (New-Object System.Text.UTF8Encoding($false)).GetString($s.bytes) | ConvertFrom-Json
            $n = @($j.results).Count
            if ($j.ok -and $n -gt 0) { Say ('  Αναζήτηση Hub στο Pets ("dog"): {0} προϊόντα: ΕΝΤΑΞΕΙ' -f $n) $Ok }
            else { Say '  Αναζήτηση Hub στο Pets: 0 προϊόντα ακόμα (ξαναδές σε 1 λεπτό).' $Warn }
        } catch { Say ('  Αναζήτηση Hub στο Pets: ο έλεγχος δεν ολοκληρώθηκε ({0})' -f $_.Exception.Message) $Warn }
    }
    Finish 0
}

# ---------------- remove-preview: the test Worker goes (owner, 29/10/2026) ----------------
if ($Step -eq 'remove-preview') {
    Say ''
    Say 'Τι θα γίνει:'
    Say ('  - Σβήνεται ΜΟΝΟ ο δοκιμαστικός Worker "{0}" (η διεύθυνση *.workers.dev παύει να ανοίγει).' -f $PreviewName)
    Say ('  - Το gearworldhub.com, ο Worker "{0}", η D1 και τα sites ΔΕΝ αλλάζουν.' -f $HubWorker)
    Say '  - Αν τον ξαναχρειαστούμε: το βήμα preview τον φτιάχνει ξανά σε 1 λεπτό.'
    if ($PreviewName -eq $HubWorker -or $PreviewName -notmatch '-preview$') { Say 'Λάθος όνομα δοκιμαστικού Worker: δεν σβήνω τίποτα.' $Bad; Finish 12 }
    if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' $Ok; Finish 0 }
    if (-not (Confirm-Approval $PhraseRemovePreview)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' $Warn; Finish 1 }
    # A new empty folder for every run, so no wrangler config can be there and only the Worker named here is meant (L83).
    $empty = Join-Path $WorkDir ('empty-for-delete-' + $stamp)
    if (Test-Path -LiteralPath $empty) { Say ('Ο φάκελος {0} υπάρχει ήδη: δεν σβήνω τίποτα.' -f $empty) $Bad; Finish 12 }
    New-Item -ItemType Directory -Path $empty -Force | Out-Null
    $d = Invoke-Wrangler $empty ('delete {0}' -f $PreviewName)
    Remove-Item -LiteralPath $empty -Recurse -Force -ErrorAction SilentlyContinue
    if ($d.code -ne 0) {
        if ($d.text -match '(?i)not found|does not exist|10007') { Say ('Ο δοκιμαστικός Worker "{0}" δεν υπάρχει ήδη: τίποτα να σβήσω.' -f $PreviewName) $Ok; Finish 0 }
        Say 'Το σβήσιμο απέτυχε. Τίποτα άλλο δεν άλλαξε. Έξοδος:' $Bad; Say $d.text; Finish 9
    }
    Say ('Σβήστηκε ο δοκιμαστικός Worker "{0}". Το gearworldhub.com δεν άλλαξε.' -f $PreviewName) $Ok
    Finish 0
}

# 5. The plan
Say ''
Say ('Preview (φράση {0}): ο δοκιμαστικός Worker "{1}" σε διεύθυνση *.workers.dev παίρνει αυτή την έκδοση.' -f $PhrasePreview, $PreviewName)
Say '  noindex, χωρίς Google Analytics, η εγγραφή email κλειστή, χωρίς μέτρηση αφισών. Το live gearworldhub.com ΔΕΝ αλλάζει.'
if ($MitgoCode) { Say '  Ο κωδικός του Mitgo μπαίνει και στον δοκιμαστικό Worker, για να φανεί εκεί πρώτα η ετικέτα.' }
if ($ImpactCode) { Say '  Ο κωδικός του Impact μπαίνει και στον δοκιμαστικό Worker, για να φανεί εκεί πρώτα η ετικέτα.' }
if ($ConvertiserCode) { Say '  Ο κωδικός του Convertiser μπαίνει και στον δοκιμαστικό Worker, για να φανεί εκεί πρώτα η ετικέτα.' }
Say ('  Επαναφορά (μόνο με έγκριση): npx wrangler delete --name {0}' -f $PreviewName)
if ($plan.Count -eq 0) {
    Say 'Αυτή η έκδοση του κώδικα είναι ήδη η live έκδοση (live-baseline.txt): για το live δεν έχει τίποτα να αλλάξει.' $Ok
} else {
    Say ('Live (φράση {0}):' -f $PhraseLive)
    Say '  1. Αντίγραφο ασφαλείας: zip του φακέλου του Hub (κώδικας, wrangler.toml, public) και ο αριθμός της ζωντανής έκδοσης.'
    Say ('  2. Στον φάκελο του Hub μπαίνουν {0} αρχεία αυτής της έκδοσης:' -f $plan.Count)
    foreach ($rel in $plan) {
        $what = $(if ($About.ContainsKey($rel)) { $About[$rel] } else { 'νέα έκδοση του αρχείου' })
        Say ('     - {0}: {1}' -f $rel, $what)
    }
    Say '  3. Στο wrangler.toml του Hub: workers_dev = false και preview_urls = false (κλείνει η δοκιμαστική διεύθυνση gear-world-hub.<λογαριασμός>.workers.dev του live Hub, F04). Το παλιό wrangler.toml μένει στο zip και στα αρχεία επαναφοράς.'
    if ($MitgoCode) { Say ('  4. Ο κωδικός επαλήθευσης του Mitgo γίνεται το μυστικό MITGO_VERIFICATION του Worker "{0}" (ποτέ στο GitHub ή σε αναφορά)· ο νέος κώδικας βάζει την ετικέτα <meta name="mitgo-verification"> στο <head> της αρχικής.' -f $HubWorker) }
    if ($ImpactCode) { Say ('  4. Ο κωδικός επαλήθευσης του Impact γίνεται το μυστικό IMPACT_VERIFICATION του Worker "{0}" (ποτέ στο GitHub ή σε αναφορά)· ο νέος κώδικας βάζει την ετικέτα <meta name=''impact-site-verification''> στο <head> της αρχικής, μετά του Mitgo.' -f $HubWorker) }
    if ($ConvertiserCode) { Say ('  4. Ο κωδικός επαλήθευσης του Convertiser γίνεται το μυστικό CONVERTISER_VERIFICATION του Worker "{0}"· ο νέος κώδικας βάζει την ετικέτα <meta name="convertiser-verification"> στο <head> της αρχικής, δίπλα στο Mitgo (L213).' -f $HubWorker) }
    Say ('  {0}. Deploy του gearworldhub.com από τον φάκελο του Hub (με το δικό του wrangler.toml), και έλεγχος της σελίδας και του «Βρες δώρο».' -f $(if ($MitgoCode -or $ImpactCode -or $ConvertiserCode) { 5 } else { 4 }))
    if ($AfterPreview) { Say '  Με -AfterPreview: το live γίνεται μόνο αν το preview αυτής της έκδοσης, τις τελευταίες 2 ώρες, τελείωσε ΕΤΟΙΜΟ χωρίς ΠΡΟΒΛΗΜΑ.' }
    Say '  Η D1, τα 11 sites και οι άλλοι Workers (και ο gwh-sitemap) ΔΕΝ αλλάζουν.'
    Say ('  Επαναφορά (μόνο με έγκριση): npx wrangler rollback <ζωντανή έκδοση> --name {0}, και τα αρχεία του zip πίσω στον φάκελο του Hub.' -f $HubWorker)
    if ($MitgoCode) { Say ('  Αφαίρεση της ετικέτας Mitgo (μόνο με έγκριση): npx wrangler secret delete MITGO_VERIFICATION --name {0}' -f $HubWorker) }
    if ($ImpactCode) { Say ('  Αφαίρεση της ετικέτας Impact (μόνο με έγκριση): npx wrangler secret delete IMPACT_VERIFICATION --name {0}' -f $HubWorker) }
    if ($ConvertiserCode) { Say ('  Αφαίρεση της ετικέτας Convertiser (μόνο με έγκριση): npx wrangler secret delete CONVERTISER_VERIFICATION --name {0}' -f $HubWorker) }
    Say '  Επαναφορά όλης της έκδοσης L106: ΠΡΩΤΑ το Hub (αυτό), ΜΕΤΑ τα 13 sites: το νέο Hub δεν δέχεται εγγραφή χωρίς Turnstile, και ο παλιός κώδικας των sites δεν στέλνει.'
}
$readyLive = (($pcIsBaseline -or $pcIsNew) -and ($liveState -eq 'baseline' -or $liveState -eq 'new' -or ($NoHttpCheck -and $liveState -eq 'unknown')) -and $liveVersion -and $postersOn)
# Security fixes (L106): the Hub checks Turnstile tokens from now on, so its keys must be there and the 13 sites must
# already send the token of their box. Asked in check and live only (never changes anything).
$security = $null
if (($Step -eq 'check' -or $Step -eq 'live') -and $plan -contains 'security.js') {
    $security = Get-SecurityReadiness $gwh
    if ($security.secretsOk) { Say ('Κλειδιά Turnstile του Hub ({0}): υπάρχουν: ΕΝΤΑΞΕΙ' -f ($HubTurnstileSecrets -join ', ')) $Ok }
    else { Say ('Κλειδιά Turnstile του Hub: ΠΡΟΒΛΗΜΑ - λείπουν: {0}. Πρώτα το tools/gw-security-fixes.ps1 -Step turnstile («ΕΓΚΡΙΝΩ TURNSTILE»).' -f $(if ($security.missing.Count) { $security.missing -join ', ' } else { '(δεν διαβάστηκαν)' })) $Bad }
    if ($security.sitesChecked) {
        if ($security.notReady.Count -eq 0) { Say ('Τα {0} sites στέλνουν το token του Turnstile από τη φόρμα «Get deal updates»: ΕΝΤΑΞΕΙ' -f $SiteDomains.Count) $Ok }
        else { Say ('Τα sites που ΔΕΝ στέλνουν ακόμα το token του Turnstile: {0}. ΠΡΟΒΛΗΜΑ - πρώτα το tools/ads-fixes-sites.ps1 -Step apply («ΕΓΚΡΙΝΩ ADS FIXES»).' -f ($security.notReady -join ', ')) $Bad }
    }
    $readyLive = ($readyLive -and $security.secretsOk -and $security.notReady.Count -eq 0)
}

if ($Step -eq 'check') {
    Say ''
    if ($readyLive) { Say 'Αποτέλεσμα: ΕΝΤΑΞΕΙ - έτοιμο για το preview και για το live. Μόνο έλεγχος: δεν άλλαξε τίποτα.' $Ok }
    else { Say 'Αποτέλεσμα: το preview μπορεί να γίνει. Για το live κάτι από τα παραπάνω δεν είναι έτοιμο (δες ΠΡΟΒΛΗΜΑ/ΠΡΟΣΟΧΗ). Μόνο έλεγχος: δεν άλλαξε τίποτα.' $Warn }
    Finish 0
}

# L214: the new worker.js sends a visitor from Greece to Mega Stores /gr/; L232: and from Germany, Austria, the
# Netherlands, Belgium, the US and Poland to their own edition. The preview and the live step go on only when every
# edition the worker.js links to is live (its language, its own canonical): the Mega Stores release goes first. Without
# network (-NoHttpCheck, the tests) or with a worker.js that does not link there, nothing is asked.
function Assert-MegaStoresGr {
    $workerText = [System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path $repo 'sites') 'gwh') 'worker.js'))
    if ($NoHttpCheck) { return }
    $eds = @(@('gr', 'el-GR', 'την Ελλάδα'), @('de', 'de-DE', 'τη Γερμανία'), @('at', 'de-AT', 'την Αυστρία'), @('nl', 'nl-NL', 'την Ολλανδία'), @('be', 'nl-BE', 'το Βέλγιο'), @('us', 'en-US', 'τις ΗΠΑ'), @('pl', 'pl-PL', 'την Πολωνία'), @('ie', 'en-IE', 'την Ιρλανδία'))
    foreach ($ed in $eds) {
        $edUrl = 'https://megastoresgearworld.com/' + $ed[0] + '/'
        if (-not $workerText.Contains($edUrl)) { continue }
        $ogwEd = Get-Web ($edUrl + '?gwcheck=' + $stamp)
        $ogwEdHtml = (New-Object System.Text.UTF8Encoding($false)).GetString($ogwEd.bytes)
        if ($ogwEd.status -eq 200 -and $ogwEdHtml.Contains('<html lang="' + $ed[1] + '">') -and $ogwEdHtml.Contains('<link rel="canonical" href="' + $edUrl + '">')) {
            Say ('Το Mega Stores για {0} ({1}) είναι live, άρα τα links του Hub ανοίγουν (L214, L232): ΕΝΤΑΞΕΙ' -f $ed[2], $edUrl) $Ok
            continue
        }
        # A closed edition (fewer than 3 stores, L232) answers with the home page; the Hub then opens the home page too.
        if ($ed[0] -ne 'gr' -and $ogwEd.status -eq 200 -and $ogwEdHtml.Contains('<link rel="canonical" href="https://megastoresgearworld.com/">')) {
            Say ('Το Mega Stores για {0} είναι κλειστό (λιγότερα από 3 καταστήματα, L232): το Hub ανοίγει την αρχική του για αυτή τη χώρα: ΠΡΟΣΟΧΗ' -f $ed[2]) $Warn
            continue
        }
        Say ('Το {0} δεν είναι ακόμα live (απάντηση {1}): ΔΕΝ ανεβάζω το Hub, γιατί από {2} θα άνοιγε σελίδα που δεν υπάρχει. Πρώτα το Mega Stores (tools/ogw-site.ps1). ΔΕΝ άλλαξε τίποτα. Στείλε αυτή την αναφορά στο Claude.' -f $edUrl, $ogwEd.status, $ed[2]) $Bad
        Finish 25
    }
}

# ---------------- preview ----------------
if ($Step -eq 'preview') {
    $dl = Invoke-Wrangler $gwh 'd1 list --json' -Retry
    $list = Get-JsonArray $dl.text
    $dbId = ''
    if ($list) { foreach ($d in $list) { if ($d.name -eq $DbName) { $dbId = [string]$d.uuid } } }
    if (-not $dbId) { Say ('Δεν βρήκα τη D1 "{0}". Δεν αλλάζω τίποτα.' -f $DbName) $Bad; Finish 5 }
    # L107: the products the gift guides link to, from the live D1 of their sites (SELECT only); the preview only reports.
    Say-GuideProducts (Test-GuideProducts $deploy)
    Say-Stores (Test-Stores)
    Assert-MegaStoresGr
    if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' $Ok; Finish 0 }
    if (-not (Confirm-Approval $PhrasePreview)) { Say 'Δεν δόθηκε η έγκριση για το preview: σταμάτησα (δεν ανέβηκε τίποτα).' $Warn; Finish 1 }
    $cfg = Write-PreviewConfig $gwh $dbId
    $d = Invoke-Deploy $gwh $cfg
    # L293 (10/12/2026, 14:39): Cloudflare answered the first upload of the NEW test Worker with 10007 and left it half made
    # (a service without a script), so the second upload stopped in wrangler with "Cannot read properties of null (reading
    # 'tag')". Only for the test Worker: delete it (from a new empty folder, as remove-preview) and upload once more.
    if ($d.code -ne 0 -and $d.text -match "reading 'tag'" -and $PreviewName -ne $HubWorker -and $PreviewName -match '-preview$') {
        Say 'Το Cloudflare άφησε τον δοκιμαστικό Worker μισοφτιαγμένο. Τον σβήνω και ξαναδοκιμάζω σε 20 δευτερόλεπτα (το live Hub δεν αγγίζεται)...' $Warn
        $emptyHalf = Join-Path $WorkDir ('empty-for-delete-' + $stamp + '-half')
        New-Item -ItemType Directory -Path $emptyHalf -Force | Out-Null
        $dh = Invoke-Wrangler $emptyHalf ('delete {0}' -f $PreviewName)
        Remove-Item -LiteralPath $emptyHalf -Recurse -Force -ErrorAction SilentlyContinue
        if ($dh.code -ne 0 -and $dh.text -notmatch '(?i)not found|does not exist|10007') { Say 'Ο μισός δοκιμαστικός Worker δεν σβήστηκε. Το live Hub δεν άλλαξε. Έξοδος:' $Bad; Say $dh.text; Finish 9 }
        Start-Sleep -Seconds 20
        $d = Invoke-Deploy $gwh $cfg
    }
    if ($d.code -ne 0) { Say 'Το ανέβασμα απέτυχε. Το live Hub δεν άλλαξε. Έξοδος:' $Bad; Say $d.text; Finish 9 }
    $um = [regex]::Match($d.text, 'https://[A-Za-z0-9\.\-]+\.workers\.dev')
    $url = $(if ($um.Success) { $um.Value } else { '' })
    $sl = Invoke-Wrangler $gwh ('secret list --name {0} --format pretty' -f $PreviewName) -Retry
    if ($sl.code -eq 0 -and $sl.text -match 'Secret Name:\s*PHOTO_LIMIT_SALT') {
        Say 'Το μυστικό της αναζήτησης με φωτογραφία στο preview υπάρχει ήδη, έμεινε ίδιο.'
    } else {
        $s = Set-PreviewSecret $gwh
        if ($s.code -ne 0) { Say 'Το μυστικό του preview δεν μπήκε: η αναζήτηση με φωτογραφία εκεί θα απαντά "not ready". Τα υπόλοιπα δουλεύουν.' $Warn }
        else { Say 'Μυστικό για την αναζήτηση με φωτογραφία στο preview: μπήκε (τυχαίο, δεν φαίνεται πουθενά).' $Ok }
    }
    # L119: the Mitgo code on the test Worker too, so the tag is seen there first.
    if ($MitgoCode) {
        $ms = Set-WorkerSecret $gwh $PreviewName 'MITGO_VERIFICATION' $MitgoCode
        if ($ms.code -ne 0) { Say 'Ο κωδικός του Mitgo στο preview: ΠΡΟΒΛΗΜΑ - δεν μπήκε, άρα το live με -AfterPreview δεν θα γίνει. Στείλε στο Claude αυτή την αναφορά.' $Bad }
        else { Say 'Ο κωδικός επαλήθευσης του Mitgo μπήκε στο preview (μυστικό MITGO_VERIFICATION του δοκιμαστικού Worker, δεν φαίνεται πουθενά).' $Ok }
    }
    # L150: the Impact code on the test Worker too.
    if ($ImpactCode) {
        $is = Set-WorkerSecret $gwh $PreviewName 'IMPACT_VERIFICATION' $ImpactCode
        if ($is.code -ne 0) { Say 'Ο κωδικός του Impact στο preview: ΠΡΟΒΛΗΜΑ - δεν μπήκε, άρα το live με -AfterPreview δεν θα γίνει. Στείλε στο Claude αυτή την αναφορά.' $Bad }
        else { Say 'Ο κωδικός επαλήθευσης του Impact μπήκε στο preview (μυστικό IMPACT_VERIFICATION του δοκιμαστικού Worker, δεν φαίνεται πουθενά).' $Ok }
    }
    # L213: the Convertiser code on the test Worker too.
    if ($ConvertiserCode) {
        $cs = Set-WorkerSecret $gwh $PreviewName 'CONVERTISER_VERIFICATION' $ConvertiserCode
        if ($cs.code -ne 0) { Say 'Ο κωδικός του Convertiser στο preview: ΠΡΟΒΛΗΜΑ - δεν μπήκε, άρα το live με -AfterPreview δεν θα γίνει. Στείλε στο Claude αυτή την αναφορά.' $Bad }
        else { Say 'Ο κωδικός επαλήθευσης του Convertiser μπήκε στο preview (μυστικό CONVERTISER_VERIFICATION του δοκιμαστικού Worker).' $Ok }
    }
    Say ('Ανέβηκε. Δοκιμαστική διεύθυνση: {0}' -f $(if ($url) { $url } else { '(δεν τη βρήκα στην έξοδο)' })) $Ok
    # The Black Friday link only while Black Friday is switched on in hub-v2.js (promos.js SEASONS_ON, lessons L107).
    $bfOn = ([System.IO.File]::ReadAllText((Join-Path (Join-Path $gwh 'public') 'hub-v2.js')) -match '"black-friday":\s*true')
    if ($url -and $bfOn) { Say ('Για να δεις το μπάνερ της Black Friday πριν τις 27/11: {0}/?gwh-date=2026-11-28' -f $url) }
    elseif ($url) { Say 'Η Black Friday είναι ΚΛΕΙΣΤΗ (promos.js): η δοκιμαστική διεύθυνση δείχνει τη σελίδα όπως θα βγει live, χωρίς μπάνερ Black Friday.' }
    # L293 (10/12/2026, 3 runs): a test Worker made a moment before answered some requests with Cloudflare's own 404
    # (/api/turnstile, /my-list/, two /stores/ pages) while it was not yet everywhere. The checks start only after the
    # test address answered 6 times in a row (its own /api/turnstile and the home page), every 3 seconds, at most 3 minutes.
    if ($url -and -not $NoHttpCheck) {
        $warmRow = 0
        for ($w = 1; $w -le 60 -and $warmRow -lt 6; $w++) {
            Start-Sleep -Seconds 3
            $wa = Get-Web ($url + '/api/turnstile?gwwarm=' + $stamp + '-' + $w)
            $wb = Get-Web ($url + '/?gwwarm=' + $stamp + '-' + $w) 'GB'
            if ($wa.status -eq 200 -and $wb.status -eq 200) { $warmRow++ } else { $warmRow = 0 }
        }
        if ($warmRow -ge 6) { Say ('Η δοκιμαστική διεύθυνση απαντά σταθερά (6 φορές στη σειρά, μετά από {0} δοκιμές): ΕΝΤΑΞΕΙ' -f ($w - 1)) $Ok }
        else { Say 'Η δοκιμαστική διεύθυνση δεν απάντησε σταθερά σε 3 λεπτά: οι έλεγχοι γίνονται ούτως ή άλλως.' $Warn }
        Test-Site $url $false
    }
    Say ''
    Say 'ΕΤΟΙΜΟ: άνοιξε τη δοκιμαστική διεύθυνση στο κινητό σου. Το live gearworldhub.com δεν άλλαξε.' $Ok
    Finish 0
}

# ---------------- live ----------------
if ($plan.Count -eq 0) { Say 'Τίποτα να αλλάξει στο live.' $Ok; Finish 0 }
if (-not $pcIsBaseline -and -not $pcIsNew) {
    Say ('Ο φάκελος του Hub στον υπολογιστή δεν είναι ούτε η έκδοση {0} ούτε αυτή η έκδοση: κάποιος τον άλλαξε. ΔΕΝ αλλάζω τίποτα. Στείλε αυτή την αναφορά στο Claude.' -f $liveLabel) $Bad
    Finish 7
}
if (-not $postersOn) { Say 'Πρώτα η μέτρηση των αφισών (ΕΓΚΡΙΝΩ POSTER STATS), μετά το νέο Hub: ΔΕΝ αλλάζω τίποτα.' $Bad; Finish 8 }
# The member list (lessons L92): the new code writes new columns of hub_subscribers, so they must be there first.
if ($plan -contains 'members.js') {
    $mq = Invoke-Wrangler $gwh ('d1 execute {0} --remote --json --command "PRAGMA table_info(hub_subscribers)"' -f $DbName) -Retry
    if ($mq.code -ne 0 -or $mq.text -notmatch '"member_source"' -or $mq.text -notmatch '"ml_status"') { Say 'Πρώτα η λίστα μελών στη βάση του Hub (ΕΓΚΡΙΝΩ HUB MEMBERS, tools/hub-members.ps1), μετά το νέο Hub: ΔΕΝ αλλάζω τίποτα.' $Bad; Finish 15 }
    Say 'Λίστα μελών στη βάση του Hub (νέα πεδία): υπάρχει: ΕΝΤΑΞΕΙ' $Ok
}
if ($unread.Count -gt 0) { Say 'Δεν μπόρεσα να διαβάσω όλο το live gearworldhub.com: ΔΕΝ αλλάζω τίποτα. Ξανατρέξε την εντολή σε λίγο.' $Bad; Finish 6 }
if ($liveState -eq 'mixed') { Say 'Το live gearworldhub.com άλλαξε από αλλού: ΔΕΝ αλλάζω τίποτα. Στείλε αυτή την αναφορά στο Claude.' $Bad; Finish 7 }
if ($pcIsNew -and $liveState -eq 'new') {
    Say ''
    Say 'Το νέο Hub είναι ήδη live και ο φάκελος του υπολογιστή είναι ίδιος. Τίποτα να κάνω.' $Ok
    Finish 0
}
if (-not $liveVersion) {
    Say ('Δεν βρήκα τη ζωντανή έκδοση του Worker "{0}" (χρειάζεται για επαναφορά): για ασφάλεια ΔΕΝ αλλάζω τίποτα. Στείλε αυτή την αναφορά στο Claude.' -f $HubWorker) $Bad
    Finish 11
}
# L107: no gift guide may link to a product whose page would show a notice (live D1 of each site, SELECT only).
$guideCheck = Test-GuideProducts $deploy
Say-GuideProducts $guideCheck
if (-not $guideCheck.ok -or $guideCheck.notices -gt 0) { Say 'ΔΕΝ ανεβάζω το Hub: πρώτα νέα προϊόντα στο sites/gwh/guides/guides.json (Claude), μετά ξανά αυτό το βήμα. ΔΕΝ άλλαξε τίποτα.' $Bad; Finish 20 }
# L109: a gift guide price that is not the price its site shows stops the live step too (OLD stays a warning).
if ($guideCheck.prices -gt 0) { Say 'ΔΕΝ ανεβάζω το Hub: οι τιμές κάποιων οδηγών δώρων δεν είναι ίδιες με τις τιμές των sites (δες PRICE). Τίποτα δεν ανέβηκε live και τίποτα δεν άλλαξε. Στείλε αυτή την αναφορά στο Claude: θα ενημερώσει τις τιμές των οδηγών και θα σου δώσει νέα εντολή.' $Bad; Finish 20 }
# L166: no Stores page may name a code or sale that has ended (UK day).
$storesCheck = Test-Stores
Say-Stores $storesCheck
if (-not $storesCheck.ok) { Say 'ΔΕΝ ανεβάζω το Hub: πρώτα νέες σελίδες Stores χωρίς όσα έληξαν (Claude: stores.json και node tools/gwh-stores.mjs build). Τίποτα δεν ανέβηκε live και τίποτα δεν άλλαξε.' $Bad; Finish 24 }
# L214: this worker.js sends Greece to Mega Stores /gr/: the Hub goes live only when that page is live (Mega Stores first).
if ($Step -eq 'live') { Assert-MegaStoresGr }
# L119: preview, live and remove-preview in one paste: the live step goes on only after a clean preview of this version.
if ($AfterPreview -and -not (Test-PreviewReport)) { Finish 23 }
if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' $Ok; Finish 0 }
if (-not (Confirm-Approval $PhraseLive)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' $Warn; Finish 1 }
if ($null -ne $security) {
    if (-not $security.secretsOk) { Say 'Το Hub δεν έχει ακόμα τα κλειδιά Turnstile: πρώτα το tools/gw-security-fixes.ps1 -Step turnstile («ΕΓΚΡΙΝΩ TURNSTILE»). ΔΕΝ άλλαξε τίποτα.' $Bad; Finish 16 }
    if ($security.notReady.Count -gt 0) { Say ('Τα sites {0} δεν στέλνουν ακόμα το token του Turnstile: πρώτα το tools/ads-fixes-sites.ps1 -Step apply («ΕΓΚΡΙΝΩ ADS FIXES»), αλλιώς οι εγγραφές τους θα απορρίπτονταν. ΔΕΝ άλλαξε τίποτα.' -f ($security.notReady -join ', ')) $Bad; Finish 17 }
}

# 1. Backup first: the whole hub folder that goes live (zip), and the files that change as plain copies
$bdir = Join-Path $WorkDir 'backups'
if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
$tmpCopy = Join-Path ([System.IO.Path]::GetTempPath()) ('gwh-before-v2-' + $stamp)
New-Item -ItemType Directory -Path $tmpCopy -Force | Out-Null
foreach ($n in @('worker.js', 'wrangler.toml', 'photo-search.js', 'poster-scan.js', 'mailerlite.js', 'members.js', 'security.js', 'remind.js', 'gr-pages.js', 'gr-texts.js', 'photos-blocked.js', 'gr-texts.js', 'gr-lists.js', 'blog.js', 'day-pick.js', 'push.js')) {
    $src = Join-Path $HubDir $n
    if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination $tmpCopy -Force }
}
Copy-Item -LiteralPath $pub -Destination $tmpCopy -Recurse -Force
$zip = Join-Path $bdir ('gwh-before-v2-live-' + $stamp + '.zip')
Compress-Archive -Path (Join-Path $tmpCopy '*') -DestinationPath $zip -Force
Remove-Item -LiteralPath $tmpCopy -Recurse -Force
if (-not (Test-Path -LiteralPath $zip)) { Say 'Το αντίγραφο ασφαλείας δεν γράφτηκε: ΔΕΝ άλλαξα τίποτα.' $Bad; Finish 11 }
$keep = Join-Path $bdir ('gwh-before-v2-files-' + $stamp)
$hadBefore = @{}
foreach ($rel in $plan) {
    $src = Local-Path $HubDir $rel
    $hadBefore[$rel] = (Test-Path -LiteralPath $src -PathType Leaf)
    if ($hadBefore[$rel]) {
        $dst = Local-Path $keep $rel
        New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
        Copy-Item -LiteralPath $src -Destination $dst -Force
    }
}
$note = @(
    ('Gear World Hub before the Hub V2 went live ({0}), {1}' -f (Split-Path -Leaf $repo), (Get-Date -Format 'yyyy-MM-dd HH:mm')),
    ('Live version before: {0}' -f $liveVersion),
    ('Hub folder before (code, wrangler.toml, public): {0}' -f $zip),
    ('The {0} files that changed, as they were: {1}' -f $plan.Count, $keep),
    'Files that are new in this version (delete them when going back): ',
    ('  ' + ((@($plan | Where-Object { -not $hadBefore[$_] })) -join ', ')),
    'To go back (only with approval), in PowerShell:',
    ('  npx wrangler rollback {0} --name {1}' -f $liveVersion, $HubWorker),
    ('  then put the files of {0} back into {1}' -f $keep, $HubDir),
    'Or in the Cloudflare dashboard: Workers > gear-world-hub > Deployments > the version above > Rollback.',
    'Going back from the whole L106 release: the Hub FIRST (this), THEN the 13 sites (the new Hub refuses sign-ups without Turnstile, the older site code sends none).'
) -join "`r`n"
if ($ConvertiserCode) { $note += "`r`n" + ('The Convertiser tag (L213) is the Worker secret CONVERTISER_VERIFICATION. To take it away (only with approval): npx wrangler secret delete CONVERTISER_VERIFICATION --name {0}' -f $HubWorker) }
if ($ImpactCode) { $note += "`r`n" + ('The Impact tag (L150) is the Worker secret IMPACT_VERIFICATION. To take it away (only with approval): npx wrangler secret delete IMPACT_VERIFICATION --name {0}' -f $HubWorker) }
if ($MitgoCode) { $note += "`r`n" + ('The Mitgo tag (L119) is the Worker secret MITGO_VERIFICATION. To take it away (only with approval): npx wrangler secret delete MITGO_VERIFICATION --name {0}' -f $HubWorker) }
$noteFile = Join-Path $bdir ('gwh-before-v2-live-' + $stamp + '.txt')
[System.IO.File]::WriteAllText($noteFile, $note, (New-Object System.Text.UTF8Encoding($false)))
Say ('Αντίγραφο ασφαλείας και οδηγίες επαναφοράς: {0}' -f $noteFile) $Ok

# F04 (lessons L106): workers.dev and the preview URLs off in the Hub's wrangler.toml on this PC (the zip above has the old one).
[byte[]]$tomlBytes = [System.IO.File]::ReadAllBytes($cfgPc)
$tomlBefore = [System.IO.File]::ReadAllText($cfgPc)
$tomlSafe = Set-HubNoTestAddress $tomlBefore
$tomlChanged = ($tomlSafe -ne $tomlBefore)
if (-not (Test-HubNoTestAddress $tomlSafe)) {
    Say ('ΠΡΟΒΛΗΜΑ: δεν μπόρεσα να γράψω workers_dev = false και preview_urls = false στην αρχή του wrangler.toml του Hub ({0}): μια από αυτές τις γραμμές έχει άλλη μορφή. Χωρίς αυτές το live Hub θα άνοιγε ξανά στο *.workers.dev. ΔΕΝ άλλαξε τίποτα και δεν ανέβηκε τίποτα: στείλε στο Claude αυτή την αναφορά.' -f $cfgPc) $Bad
    Finish 18
}

# Puts the hub folder back as it was (used only when the deploy fails).
function Restore-Before {
    foreach ($rel in $plan) {
        $dst = Local-Path $HubDir $rel
        if ($hadBefore[$rel]) { Copy-Item -LiteralPath (Local-Path $keep $rel) -Destination $dst -Force }
        elseif (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Force }
    }
    if ($tomlChanged) { [System.IO.File]::WriteAllBytes($cfgPc, $tomlBytes) }
}

if ($tomlChanged) {
    New-Item -ItemType Directory -Path $keep -Force | Out-Null
    [System.IO.File]::WriteAllBytes((Join-Path $keep 'wrangler.toml'), $tomlBytes)
    [System.IO.File]::WriteAllText($cfgPc, $tomlSafe, (New-Object System.Text.UTF8Encoding($false)))
    Say ('wrangler.toml του Hub: workers_dev = false και preview_urls = false (κλείνει η δοκιμαστική διεύθυνση *.workers.dev του live Hub, F04). Το παλιό: {0}' -f (Join-Path $keep 'wrangler.toml')) $Ok
    Say ('  Επαναφορά (μόνο με έγκριση): αυτό το αρχείο πίσω στο {0} και νέο deploy, ή Workers & Pages > {1} > Settings > Domains & Routes > workers.dev: https://dash.cloudflare.com/?to=/:account/workers-and-pages' -f $cfgPc, $HubWorker)
} else {
    Say 'wrangler.toml του Hub: workers_dev = false και preview_urls = false υπάρχουν ήδη: ΕΝΤΑΞΕΙ' $Ok
}

# 2. The new files into the hub folder
foreach ($rel in $plan) {
    $dst = Local-Path $HubDir $rel
    New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
    Copy-Item -LiteralPath (Local-Path $gwhRepo $rel) -Destination $dst -Force
}
$bad = @($plan | Where-Object { (Get-FileSha (Local-Path $HubDir $_)) -ne $newSha[$_] })
if ($bad.Count -gt 0) {
    Restore-Before
    Say ('Τα νέα αρχεία δεν γράφτηκαν σωστά στον φάκελο του Hub ({0}): τα παλιά γύρισαν πίσω, ΔΕΝ ανέβηκε τίποτα.' -f ($bad -join ', ')) $Bad
    Finish 10
}
Say ('Νέα αρχεία στον φάκελο του Hub: {0}' -f ($plan -join ', ')) $Ok

# L119: the Mitgo code becomes the Worker secret MITGO_VERIFICATION right before the deploy (a new version of the code that
# runs now, which does not read it), so the new code shows the tag from its first answer; later deploys keep it.
if ($MitgoCode) {
    $ms = Set-WorkerSecret $gwh $HubWorker 'MITGO_VERIFICATION' $MitgoCode
    if ($ms.code -ne 0) {
        Restore-Before
        Say 'Ο κωδικός του Mitgo δεν μπήκε στον Worker του Hub: τα παλιά αρχεία γύρισαν στον φάκελο του Hub, ΔΕΝ ανέβηκε τίποτα. Έξοδος:' $Bad
        Say $ms.text
        Finish 22
    }
    Say ('Ο κωδικός επαλήθευσης του Mitgo μπήκε στον Worker "{0}" (μυστικό MITGO_VERIFICATION, δεν φαίνεται πουθενά).' -f $HubWorker) $Ok
}
# L150: the Impact code becomes the Worker secret IMPACT_VERIFICATION the same way, right before the deploy.
if ($ImpactCode) {
    $is = Set-WorkerSecret $gwh $HubWorker 'IMPACT_VERIFICATION' $ImpactCode
    if ($is.code -ne 0) {
        Restore-Before
        Say 'Ο κωδικός του Impact δεν μπήκε στον Worker του Hub: τα παλιά αρχεία γύρισαν στον φάκελο του Hub, ΔΕΝ ανέβηκε τίποτα. Έξοδος:' $Bad
        Say $is.text
        Finish 22
    }
    Say ('Ο κωδικός επαλήθευσης του Impact μπήκε στον Worker "{0}" (μυστικό IMPACT_VERIFICATION, δεν φαίνεται πουθενά).' -f $HubWorker) $Ok
}
# L213: the Convertiser code becomes the Worker secret CONVERTISER_VERIFICATION the same way, right before the deploy.
if ($ConvertiserCode) {
    $cs = Set-WorkerSecret $gwh $HubWorker 'CONVERTISER_VERIFICATION' $ConvertiserCode
    if ($cs.code -ne 0) {
        Restore-Before
        Say 'Ο κωδικός του Convertiser δεν μπήκε στον Worker του Hub: τα παλιά αρχεία γύρισαν στον φάκελο του Hub, ΔΕΝ ανέβηκε τίποτα. Έξοδος:' $Bad
        Say $cs.text
        Finish 22
    }
    Say ('Ο κωδικός επαλήθευσης του Convertiser μπήκε στον Worker "{0}" (μυστικό CONVERTISER_VERIFICATION).' -f $HubWorker) $Ok
}

# 3. Deploy the live Hub from its folder, with the wrangler version of this repo version
$d = Invoke-Deploy $gwh $cfgPc
if ($d.code -ne 0) {
    Restore-Before
    Say 'Το ανέβασμα απέτυχε: το live Hub έμεινε όπως ήταν, και τα παλιά αρχεία γύρισαν στον φάκελο του Hub. Έξοδος:' $Bad
    Say $d.text
    Finish 9
}
Say 'Το gearworldhub.com ανέβηκε με το νέο Hub.' $Ok
# F04 (lessons L106): the live Hub answers only on gearworldhub.com. wrangler lists every address it published to.
$liveWorkersDev = ($d.text -match '(?i)https://[a-z0-9-]*gear-world-hub\.[a-z0-9-]+\.workers\.dev')
if ($liveWorkersDev) { Say 'ΠΡΟΒΛΗΜΑ: το ανέβασμα λέει ότι το live Hub απαντά ακόμα και σε διεύθυνση *.workers.dev (F04). Δες στο τέλος τι να κάνεις.' $Bad }

# 4. Live checks (the edge may keep the old files for a few seconds)
$liveProblems = 0
if (-not $NoHttpCheck) {
    $pubPlan = @($plan | Where-Object { $_ -like 'public/*' -and $_ -ne 'public/robots.txt' })
    $state = @{}
    for ($try = 1; $try -le 4; $try++) {
        Start-Sleep -Seconds $(if ($try -eq 1) { 8 } else { 10 })
        $allNew = $true
        foreach ($rel in $pubPlan) {
            $state[$rel] = Get-LiveSha ($LiveUrl + (Get-UrlPath $rel) + '?gwcheck=' + $stamp + '-' + $try) ($rel -match '\.html$')
            if ($state[$rel] -ne $newSha[$rel]) { $allNew = $false }
        }
        if ($allNew) { break }
    }
    foreach ($rel in $pubPlan) {
        if ($state[$rel] -eq $newSha[$rel]) { Say ('  {0}: live = νέα έκδοση: ΕΝΤΑΞΕΙ' -f $rel) $Ok }
        else { Say ('  {0}: ΠΡΟΣΟΧΗ - το live δείχνει ακόμα άλλη έκδοση (cache;). Ξαναδές σε 1-2 λεπτά.' -f $rel) $Warn }
    }
    # L360: every ΠΡΟΒΛΗΜΑ line of the live checks is counted, so the end of the report never says a plain ΕΤΟΙΜΟ over it.
    $liveFrom = $L.Count
    Test-Site $LiveUrl $true
    $liveProblems = @($L | Select-Object -Skip $liveFrom | Where-Object { $_.Contains('ΠΡΟΒΛΗΜΑ') }).Count
    [void](Send-IndexNow)
} else { Say 'IndexNow: δεν στάλθηκε (χωρίς έλεγχο δικτύου).' }
Say ''
Say 'Για το live-baseline.txt (το ενημερώνει το Claude):'
foreach ($rel in $plan) { Say ('  {0} | {1} | {2} | file' -f $rel, (Get-Item -LiteralPath (Local-Path $HubDir $rel)).Length, $newSha[$rel]) }
Say ''
if ($liveWorkersDev) {
    Say 'ΠΡΟΣΟΧΗ: το νέο Hub είναι live στο https://gearworldhub.com, αλλά απαντά ακόμα και σε *.workers.dev, έξω από τους κανόνες ασφαλείας του domain.' $Bad
    Say '  Κλείσ'' το: Workers & Pages > gear-world-hub > Settings > Domains & Routes > workers.dev > Disable: https://dash.cloudflare.com/?to=/:account/workers-and-pages'
    Say '  Μετά στείλε στο Claude αυτή την αναφορά.'
    Finish 19
}
# L360: the new Hub is live (no rollback), but a check above said ΠΡΟΒΛΗΜΑ: exit 26, so gwh-hub-all.ps1 and the
# notification say so too.
if ($liveProblems -gt 0) {
    Say ('ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ: το νέο Hub είναι live στο https://gearworldhub.com, αλλά {0} έλεγχοι του live πιο πάνω λένε ΠΡΟΒΛΗΜΑ (L360). Δεν έγινε επαναφορά. Στείλε αυτή την αναφορά στο Claude.' -f $liveProblems) $Bad
    Finish 26
}
Say 'ΕΤΟΙΜΟ: το νέο Hub είναι live στο https://gearworldhub.com. Αν κάτι δεν σου αρέσει: οδηγίες επαναφοράς πιο πάνω.' $Ok
Finish 0
