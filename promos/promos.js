// Discount codes and campaigns that retailers give to affiliates (lessons L32).
// Rules: only codes the retailer or Awin sent to us (never codes found elsewhere), always with an end date,
// and every button goes through /go/<id> so the visit is an Awin click with our clickref (a Linkwise programme: a
// Linkwise click with our subid1, lessons L290).
// Expired entries disappear from the sites by themselves; delete them here from time to time.
//
// Fields:
//   id        unique, lower case, used in /go/<id>
//   retailer  shown name; slug: address of the retailer page (/discount-codes/<slug>/)
//   awinMid   Awin advertiser id; url: landing page given by the retailer (becomes an Awin deep link)
//   network   'linkwise' for a Linkwise programme (lessons L290): no awinMid; linkwiseProgramme is its Linkwise id, and /go/
//             takes the tracking link of the retailer's own products in the site's database with url as the landing page
//             (our Linkwise code lives only in those links, never here, lessons L226)
//             'adtraction' for an Adtraction programme (lessons L335): no awinMid; adtractionHost is the retailer's own
//             tracking host (e.g. ion.bensonsforbeds.co.uk), and /go/ takes the tracking link of the retailer's own products
//             on that host with url as the landing page (our Adtraction channel lives only in those links, never here)
//             'rakuten' for a Rakuten Advertising programme (lessons L383): no awinMid; rakutenMid is the retailer's Rakuten
//             id (MID), and /go/ makes Rakuten's deep link with our id from the retailer's own products' links (never here)
//   sites     site codes that show it (only sites where the retailer fits)
//   kind      'code' (code, off or pct, minSpend: money off, or pct = the retailer's own percentage, e.g. 10 for 10%,
//             lessons L186; minSpend 0 = no minimum; on: the one product line a code is for, e.g. 'iK1S', lessons L196), 'coupon' (off, minSpend: money off with no code to type, the retailer's
//             own coupon on its page) or 'sale' (a retailer's sale: only "Joybuy sale" and the campaign name, never a
//             percentage or a saving we cannot check, Google Ads compliance, lessons L107)
//   campaign  campaign name as the retailer wrote it
//   start/end first and last day (YYYY-MM-DD, UK time); bar: emoji shown in the top bar (one per site)
//   until     optional end moment on the last day (ISO time in UTC), when the retailer's code ends before midnight UK time
//             (lessons L290: iQueens GR ends 16 Dec 2026 22:00 Greek time = 20:00 UK)
//   from      optional start moment on the first day (ISO time in UTC), when the retailer's code starts after midnight UK time
//             (lessons L335: Bensons for Beds MATTS10 from Sunday 20 Dec 2026 17:00 UK)
//   noEnd     true when the retailer says the code has no end ("Ongoing", offers #218): the pages then show no end date, and `end` is
//             only the day by which we check it again
//   source    where it came from, for checking later
//   freeDelivery optional (a code only): the retailer's delivery charge waived from minSpend, no amount (lessons L330)
//   countries optional: the visitor countries (2-letter codes) whose view shows the code, when its retailer delivers to
//             more countries than the code is for (lessons L324: NORMA24 DE's codes are for Germany, the shop also
//             delivers to Austria)

export const AWIN_PUBLISHER_ID = 3057233;

// Seasons that may show at all (Google Ads compliance, 9 Nov 2026, lessons L107): nothing seasonal switches on by its
// dates alone. A season shows only while it is true here AND today is within its days (src/lib/seasons.js on the 13
// sites; the Hub's slides and video banner through tools/gwh-deals.mjs, which copies this list into
// sites/gwh/public/hub-v2.js). Black Friday (its countdown and the "Black Friday is coming" slide) stays false until the
// owner says so after Google answers the appeal: one line here, `node tools/gwh-deals.mjs`, then the sites and the Hub
// go out with their approval phrases. Christmas was already on (the "Gifts for everyone" banner, gift guides).
export const SEASONS_ON = {
  halloween: false,
  'black-friday': false,
  christmas: true,
  'winter-sales': false,
  'new-year-fitness': false,
  'valentines-day': false,
  // Owner, 6 Dec 2026: from 25/12 00:00 (UK) the Hub's season line counts down to New Year, to midnight of 1 January in
  // the visitor's own time. Only the Hub has this season; the sites have no New Year banner.
  'new-year': true
};

const JOYBUY = { retailer: 'Joybuy', slug: 'joybuy', awinMid: 123932, currency: 'GBP' };
const JOYBUY_EMAIL = 'Awin email "Joybuy UK" to UK partners, received 20 Oct 2026';
const JOYDAY_EMAIL = 'Awin email "Joybuy UK - Joyday campaign - Oct" to UK partners, received 26 Oct 2026 (approved by the owner 28 Oct 2026)';

// Tooled Up and My Tool Shed: their own Black Friday voucher codes (owner's decision «Γ1», 10 Nov 2026, lessons L114).
// Only the retailers' codes show, as the retailer's campaign in the small print of the code card: no Gear World
// "Black Friday" banner, countdown or slide (SEASONS_ON['black-friday'] above stays false) and no top bar.
// Both emails say the same: the campaign runs from 9:30am Monday 9 November 2026 until midnight Sunday 6 December 2026
// (UK time), while stocks last; CLAIMFIFTY £50 off orders of £500 or more and CLAIMSEVFY £75 off orders of £750 or more,
// valid 9 Nov - 6 Dec; one voucher code per order, entered at checkout; prices and availability may change. "Coming
// soon: 15% off selected Einhell tools" is not live yet, so it is not here.
// Sites: only where the retailer has products in the UK view (live /api/stats retailer_names, 10 Nov 2026: Tooled Up on
// CGW, GGW, AGW, BGW; My Tool Shed on CGW and GGW). Both are UK retailers (deliversTo default GB on those sites).
const TOOLED_UP = { retailer: 'Tooled Up', slug: 'tooled-up', awinMid: 496, currency: 'GBP', sites: ['CGW', 'GGW', 'AGW', 'BGW'],
  url: 'https://www.tooled-up.com/black-friday-offers-while-stocks-last/landing/336/',
  source: 'Awin email "Tooled Up (496): Black Friday 2026 Is Live: Four Weekly Drops", received 9 Nov 2026 (owner\'s decision «Γ1», 10 Nov 2026)' };
const MY_TOOL_SHED = { retailer: 'My Tool Shed', slug: 'my-tool-shed', awinMid: 49385, currency: 'GBP', sites: ['CGW', 'GGW'],
  url: 'https://www.mytoolshed.co.uk/black-friday-offers-while-stocks-last/landing/336/',
  source: 'Awin email "My Tool Shed (49385): Black Friday 2026 Is Live: Four Weekly Drops", received 9 Nov 2026 (owner\'s decision «Γ1», 10 Nov 2026)' };
const BLACK_FRIDAY_2026 = { kind: 'code', campaign: 'Black Friday', start: '2026-11-09', end: '2026-12-06' };

// Angel Barocco (Women's Gear World): its own early Black Friday code, approved by the owner from the offers tracker
// («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 18/11: 3», 18 Nov 2026, lessons L186). The email: "EARLYBF10: 10% off your purchase · Early Access
// Black Friday · Live now until 21 November 2026". Its BFCM20 (20% off 2 or more items, 22 Nov - 6 Dec) must not be
// published before 22 November, so it is not here. WGW only: Angel Barocco is there in the UK view (418 products, GBP).
const ANGEL_BAROCCO = { retailer: 'Angel Barocco', slug: 'angel-barocco', awinMid: 70252, currency: 'GBP', sites: ['WGW'],
  url: 'https://www.angelbarocco.com/',
  source: 'Awin email "Angel Barocco (70252): Early Access Black Friday is live: EARLYBF10", received 11 Nov 2026 (owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 18/11: 3», 18 Nov 2026)' };

// Tooled Up and My Tool Shed: their Einhell voucher code (owner's approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 18/11: 11,12,13», offers
// tracker #11 and #12, lessons L187). Both emails of 16 Nov 2026: "15% off Einhell products when you spend £50 or more on
// Einhell products in one transaction. Voucher code EIN15PCDD must be entered at checkout. Valid from 9:30am 16.11.2026
// until 30.12.2026. One voucher code per order." Only where the retailer has Einhell products in the UK view (18 Nov 2026):
// Tooled Up on CGW and AGW (none on BGW), My Tool Shed on CGW and GGW. The campaign line says "Einhell": the 15% is on
// Einhell only.
// Ended early (Awin emails of Tooled Up and My Tool Shed, 23 Dec 2026 13:35 UTC: "ended early, at 12pm today… Please remove
// the code… as soon as possible"; Ελεγκτής block 23/12 18:32 UTC): the last day shown is 22 Dec 2026, so the release of
// 23 Dec takes it off every page at once.
const EINHELL_2026 = { kind: 'code', campaign: 'Einhell', code: 'EIN15PCDD', pct: 15, minSpend: 50, start: '2026-11-16', end: '2026-12-22' };
const EINHELL_APPROVAL = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 18/11: 11,12,13», 18 Nov 2026';

// Joybuy's Black Friday vouchers (offers tracker #13, lessons L187): money off with no code to type, on selected products,
// 16-30 Nov 2026, UK. Like Joy Day: a coupon card with Joybuy in the small print, no bar. The sites of the email's
// categories: Home & Living (HGW), Toys (KGW), Gaming (PGW), electronics (TGW), Beauty (WGW).
const JOYBUY_BF = { ...JOYBUY, kind: 'coupon', campaign: 'Black Friday', sites: ['HGW', 'KGW', 'PGW', 'TGW', 'WGW'],
  url: 'https://www.joybuy.co.uk/campaign/active/2NtPpZpkV1c8jJk4UL6tXcxWfsvM', start: '2026-11-16', end: '2026-11-30',
  source: `Awin email "Joybuy UK (123932): Joybuy - Black Friday BIG DEALS live now", received 17 Nov 2026 (${EINHELL_APPROVAL})` };

// iHoverboard (Biker Gear World): its own codes, approved by the owner from the offers tracker #14-#17
// («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 19/11: 14,15,16,17,19», 19 Nov 2026, lessons L196). The Awin email of 18 Nov 2026 (ihoverboard.co.uk
// links, Europe/London dates): "BF8%: 8% off everything, Black Friday, 18-30 Nov 2026"; "12%H1Q4: extra 12% off H1 and H2
// hoverboards, 17 Oct 2024 - 31 Dec 2029"; "15%iK1S: 15% off the iK1S kids electric scooter, 17 Nov 2026 - 31 Jan 2027";
// "F7Ultra100: 15% off the F7Ultra electric scooter, 16 Oct 2026 - 31 Mar 2027". Its 10%iK3Pro (#18) links to the German
// shop, so it is not here. BGW only: iHoverboard is there in the UK view (13 products, 19 Nov 2026). A code for one product
// line says so: the campaign line names the line and the offer line "15% off iK1S" (`on`, lessons L196), never "your order".
const IHOVERBOARD = { retailer: 'iHoverboard', slug: 'ihoverboard', awinMid: 35810, currency: 'GBP', sites: ['BGW'],
  source: 'Awin email "iHoverboard (35810): Extra 15% OFF + 6% CPA on Selected Products!", received 18 Nov 2026 (owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 19/11: 14,15,16,17,19», 19 Nov 2026)' };

// The offers the owner approved on 8 Dec 2026 from the offers tracker (#38, #40, #41, #45, #48, #58; chat 4 read the Awin
// emails, Gmail read-only). Each retailer has products on its site in the UK view (live /api/stats, 8 Dec 2026), each
// code has the retailer's own end date, and a code for some products only says which (`on`, lessons L196). No bar.
const OFFERS_0812 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 8/12: 38,40,41,45,48,58», 8 Dec 2026';
// Ecovacs UK (Home Gear World), Awin email of 7 Dec 2026: "Exclusive Codes for Affiliate Partners · Extra 5% OFF with code
// "ROBOT5" Ends: 2026.12.31" (the same code as the Black Friday email of 30 Nov 2026), on top of its Christmas prices.
const ECOVACS = { retailer: 'Ecovacs UK', slug: 'ecovacs', awinMid: 30761, currency: 'GBP', sites: ['HGW'],
  url: 'https://www.ecovacs.com/uk/shop/promotion',
  source: `Awin email "Ecovacs UK (30761): Ecovacs UK Christmas Sale: up to £700 OFF", received 7 Dec 2026 (offers tracker #41; ${OFFERS_0812})` };
// Olight UK (Sporty Gear World), Awin email of 27 Nov 2026: "Code: 10TORCH — 10% off non-discounted products, valid until
// December 20". The email was the retailer's Black Friday one, so the card names no campaign: "Black Friday" in December
// would look like a stale offer (lessons L107); the card says "10% off full-price items".
const OLIGHT = { retailer: 'Olight UK', slug: 'olight', awinMid: 19285, currency: 'GBP', sites: ['SGW'],
  url: 'https://uk.olight.com/',
  source: `Awin email "OLIGHT UK (19285): Olight Black Friday Promotion – Please Support", received 27 Nov 2026 (offers tracker #38; ${OFFERS_0812})` };
// Jowissa UK (Men's Gear World, the same Awin programme 59933), Awin email of 3 Dec 2026: "12% off eligible products with
// code 1212 · Valid 9–21 December 2026 · The new discount is not active before then". It starts by itself on 9 Dec.
const JOWISSA = { retailer: 'Jowissa UK', slug: 'jowissa', awinMid: 59933, currency: 'GBP', sites: ['MGW'],
  url: 'https://www.jowissa.com/',
  source: `Awin email "Jowissa (59933): Early Access: Jowissa Upcoming Christmas Offer", received 3 Dec 2026 (offers tracker #48; ${OFFERS_0812})` };
// Omlet (Pets Gear World), Awin email of 7 Dec 2026: "enjoy 10% off with the exclusive affiliate code JOLLY10 until 17th
// December. Please note that chicken feeders and drinkers are excluded from this offer." The card says so; its Christmas
// delivery date is the retailer's and is never shown as ours (lessons L107, L284).
const OFFERS_1112 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 11/12: 63,64», 11 Dec 2026';
// Petlibro UK (Pets Gear World), Awin email of 11 Dec 2026: "PETLIBRO Christmas Sale runs from 4–25 December ... Exclusive
// Affiliate Codes: PLAFF18 — 18% OFF eligible products, excluding accessories and the Granary Series; PLAFF20 — 20% OFF
// all bundles". The email gives the codes no other end date, so they end with the Christmas Sale on 25 Dec (Manager).
const PETLIBRO = { retailer: 'Petlibro UK', slug: 'petlibro', awinMid: 77952, currency: 'GBP', sites: ['ZGW'],
  url: 'https://uk.petlibro.com/pages/gift',
  source: `Awin email "Petlibro UK Affiliate Program (77952): Better Savings with Petlibro Affiliate Codes", received 11 Dec 2026 (offers tracker #63, #64; ${OFFERS_1112})` };
const OMLET = { retailer: 'Omlet', slug: 'omlet', awinMid: 76702, currency: 'GBP', sites: ['ZGW'],
  url: 'https://www.omlet.co.uk/',
  source: `Awin email "Omlet UK (76702): Final Christmas shipping dates and 10% off", received 7 Dec 2026 (offers tracker #58; ${OFFERS_0812})` };

// PlayPress Toys UK (Kids' Gear World) and Weird Fish UK (Men's Gear World): their Christmas codes from the offers tracker
// «Προσφορές 1-12» (chat 7, rows 1 and 2) that chat 1 passed on 1 Dec 2026 (plan, block 1/12 ~14:20); they go live only
// with the owner's approval (it came on 8 Dec 2026, OFFERS_0812 above) and «ΕΓΚΡΙΝΩ ALL UPDATES». PlayPress, Awin email of 30 Nov 2026: "Code:
// PLAY10 · 10% Off Orders Over £30 · Valid Until: 31st December 2026 · Affiliate Exclusive · Cannot be combined with any
// other discount code", link https://www.playpresstoys.com/ (KGW: 41 products of PlayPress Toys UK, 1 Dec 2026). Weird
// Fish, Awin email of 1 Dec 2026: "Offer: 20% off sale · Code: XMAS20 · URL: https://www.weirdfish.co.uk/ · Validity: Now -
// 25th December" (MGW: 273 products of Weird Fish UK; none on WGW). The code is for the retailer's reduced lines, so its
// card says "20% off reduced items" (`on`), never "your order", and never the word "sale" (lessons L107). No bar.
const PLAYPRESS = { retailer: 'PlayPress Toys UK', slug: 'playpress-toys', awinMid: 101445, currency: 'GBP', sites: ['KGW'],
  url: 'https://www.playpresstoys.com/',
  source: `Awin email "PlayPress Toys UK (101445): 10% off Sustainable, Educational toys", received 30 Nov 2026 (offers tracker #40; ${OFFERS_0812})` };
const WEIRD_FISH = { retailer: 'Weird Fish UK', slug: 'weird-fish', awinMid: 6069, currency: 'GBP', sites: ['MGW'],
  url: 'https://www.weirdfish.co.uk/',
  source: `Awin email "Weird Fish (6069): Sale: 20% Off - Merry Fishmas", received 1 Dec 2026 (offers tracker #45; ${OFFERS_0812})` };

// iQueens GR (Women's Gear World, Greek view only): its Linkwise coupon, approved by the owner from the offers tracker #62
// («ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 9/12: 62», 9 Dec 2026, lessons L290). The Linkwise email of 9 Dec 2026 "New coupon & New banners
// (iQueens, The Brands Store)": "Extra έκπτωση -10% σε επιλεγμένα προϊόντα! · QNSFLASH10 · 16/12/2026 22:00" (Greek time,
// 20:00 UK: `until`). iQueens is Linkwise programme 14111 (tools/import-rules/lib/linkwise-programmes.mjs), not Awin, and
// delivers to Greece only (sites/wgw/linkwise-gr.js): like its products, the code shows only in the Greek view of WGW,
// never in the UK one. The card says "10% off selected products" in the visitor's language, never "your order". No bar.
const IQUEENS_GR = { retailer: 'iQueens GR', slug: 'iqueens', network: 'linkwise', linkwiseProgramme: 14111, currency: 'EUR', sites: ['WGW'],
  url: 'https://www.iqueens.gr/',
  source: 'Linkwise email "New coupon & New banners (iQueens, The Brands Store)", received 9 Dec 2026 (offers tracker #62; owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 9/12: 62», 9 Dec 2026)' };

// The offers the owner approved on 15 and 16 Dec 2026 (lessons L324; plan, chat 1 blocks «ΠΡΟΣΦΟΡΕΣ 15/12» and
// «ΠΡΟΣΦΟΡΕΣ 16/12»; chat 4 read the emails, Gmail read-only, 16 Dec 2026). Each shows only where its retailer is in the
// visitor's view, as its products do: AutoPartsToys US the US view of AGW, VO and MojoFun the UK view, Notino, iQueens
// and TOBROS the Greek view, NORMA24 DE the German view. Not here: #22 TENWAYS (an EU code, while SGW has only the UK
// shop's products, delivering to the UK) and #79 NORMA24 AFM_VSK_Dez26 (a code for delivery from €75: the code cards
// have no wording for it yet in the sites' 12 languages; next update). No bar.
const OFFERS_1512 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 15/12: 54,66,72,76,77,78,79», 15 Dec 2026';
const OFFERS_1612 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 16/12: 22,88,89», 16 Dec 2026';
// AutoPartsToys (Car Gear World, the US shop: 15,000 products, USD), Awin email of 7 Dec 2026: "Coupon Code: CHRISTMAS5 ·
// Starts: 12/6/26 11:14 PM. Ends: 12/27/26 11:12 PM (Eastern Time Zone)" = 28 Dec 2026 04:12 UTC (`until`).
const AUTOPARTSTOYS = { retailer: 'AutoPartsToys US', slug: 'autopartstoys', awinMid: 90763, currency: 'USD', sites: ['AGW'],
  url: 'https://www.autopartstoys.com/',
  source: `Awin email "AutoPartsToys (90763): Christmas Special Affiliate Offer - 5% discount", received 7 Dec 2026 (offers #54; ${OFFERS_1512})` };
// VO (Women's Gear World: 318 products, UK; none on KGW), Awin email of 10 Dec 2026: "15% off storewide · Discount code:
// SALE15 · Starts: 26th December 2026, 00:00 GMT · Ends: 3rd January 2027, 23:59 GMT". It starts by itself on 26 Dec.
const VO = { retailer: 'VO', slug: 'vo', awinMid: 20371, currency: 'GBP', sites: ['WGW'],
  url: 'https://vo.clothing/',
  source: `Awin email "VO (20371): Coming Soon: Boxing Day Sale - 15% Off", received 10 Dec 2026 (offers #66; ${OFFERS_1512})` };
// Notino GR (Linkwise 14094; WGW and MGW, Greek view only), Linkwise email of 14 Dec 2026: "CHRISTMAS · -15% on orders
// over €10 · until 20/12/2026 22:00" (in Greek in the email) (Greek time, 20:00 UTC). Its terms keep Hermès, Dior and Guerlain out of affiliate
// promotion: the code cards name no brand and sit on the codes pages, never beside a product.
const NOTINO_GR = { retailer: 'Notino GR', slug: 'notino', network: 'linkwise', linkwiseProgramme: 14094, currency: 'EUR', sites: ['WGW', 'MGW'],
  url: 'https://www.notino.gr/',
  source: `Linkwise email "New offers, New coupons etc (attica The Department Store, Celestino, ΑΒ Βασιλόπουλος, Notino, iQueens, Zoniou)", received 14 Dec 2026 (offers #72; ${OFFERS_1512})` };
// NORMA24 DE (Home Gear World: 3,694 products, EUR; delivers to Germany and Austria), Awin email of 14 Dec 2026:
// "10 € ab 150 € MBW auf das gesamte Sortiment · Gutscheincode: AFM_10_Dez26" and "25 € ab 320 € MBW · AFM_25_Dez26",
// both "Endet: 31.12.26 23:59 (Europa/Paris)" = 22:59 UTC. For Germany (the plan): `countries`.
const NORMA24 = { retailer: 'NORMA24 DE', slug: 'norma24', awinMid: 30917, currency: 'EUR', sites: ['HGW'], countries: ['DE'],
  url: 'https://www.norma24.de/',
  source: `Awin email "Norma24 DE (30917): NORMA24 Top-Angebote der Woche!", received 14 Dec 2026 (offers #77, #78; ${OFFERS_1512})` };
// MojoFun (Kids' Gear World: 364 products, UK), Awin email of 15 Dec 2026: "MOJO15 - 15% off your first order · Valid to
// 31/3/2027 · Can not be used in conjunction with any other offer".
const MOJOFUN = { retailer: 'MojoFun', slug: 'mojofun', awinMid: 58751, currency: 'GBP', sites: ['KGW'],
  url: 'https://mojofun.co.uk/',
  source: `Awin email "MojoFun (58751): Mojo Fun; Perfect Stocking Fillers for Kids" (an emoji left out), received 15 Dec 2026 (offers #88; ${OFFERS_1612})` };
// TOBROS GR (Linkwise 13700; MGW, Greek view only), Linkwise email of 15 Dec 2026: "XMAS20 · -20% on selected products ·
// until 22/12/2026 22:00" (Greek time, 20:00 UTC). Weird Fish UK has a code with the same letters: the ids differ.
const TOBROS_GR = { retailer: 'TOBROS GR', slug: 'tobros', network: 'linkwise', linkwiseProgramme: 13700, currency: 'EUR', sites: ['MGW'],
  url: 'https://tobros.gr/',
  source: `Linkwise email "New offer, New coupons etc (Celestino, Modivo, TOBROS)", received 15 Dec 2026 (offers #89; ${OFFERS_1612})` };

// The offers the owner approved on 17 Dec 2026 (lessons L330; plan, chat 3 block «Πέμ 17/12 ~16:20 (3) · ΓΙΑ ΤΗ 4:
// ΠΡΟΣΦΟΡΕΣ 17/12»; chat 4 read the emails, Gmail read-only), and #79 of 15 Dec (NORMA24's waived delivery charge, waiting for its
// wording until now). Each shows only where its retailer is in the visitor's view: ESR DE in the views of Germany,
// Austria, Belgium, Spain and the Netherlands (where it delivers), Bonne et Filou and Dream Pairs the US view. No bar.
// Not here: #108 Dream Pairs BLC177 (not approved: its boots are not on KGW).
const OFFERS_1712 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 17/12: 105,106,107», 17 Dec 2026';
// ESR DE (Technology Gear World: 3,109 products, EUR), Awin email of 16 Dec 2026: "ESR Christmas Sale | December 16 - 28 ·
// 20% OFF Sitewide with code MRCH20".
const ESR_DE = { retailer: 'ESR DE', slug: 'esr', awinMid: 128639, currency: 'EUR', sites: ['TGW'],
  url: 'https://eu.esrtech.com/',
  source: `Awin email "ESR (EU) (128639): Boost Your Christmas Sales with ESR!", received 16 Dec 2026 (offers #105; ${OFFERS_1712})` };
// Bonne et Filou (Pets Gear World: 17 products, USD, the US), Awin email of 16 Dec 2026: "Code XMAS26: 20% off orders of
// $60+ through December 27".
const BONNE_ET_FILOU = { retailer: 'Bonne et Filou', slug: 'bonne-et-filou', awinMid: 59397, currency: 'USD', sites: ['ZGW'],
  url: 'https://bonneetfilou.com/',
  source: `Awin email "Bonne et Filou (59397): Last minute gifts for dog lovers" (an emoji left out), received 16 Dec 2026 (offers #106; ${OFFERS_1712})` };
// Dream Pairs (Kids' Gear World: 313 products, USD, the US), Awin email of 16 Dec 2026: "43% OFF Kids' Adjustable
// Drawstring Winter Snow Boots · USE CODE AT CHECKOUT BLC008 · Offers end December 30, 2026". One product: its name as
// KGW lists it (id 15286, $37.99 on 17 Dec 2026), written beside the code.
const DREAM_PAIRS = { retailer: 'Dream Pairs', slug: 'dream-pairs', awinMid: 76022, currency: 'USD', sites: ['KGW'],
  url: 'https://www.dreampairs.com/products/kids-adjustable-drawstring-winter-snow-boots-kkumsb2503',
  source: `Awin email "Dream Pairs (76022): Kids Snow Boots 45% OFF Code" (an emoji left out), received 16 Dec 2026 (offers #107; ${OFFERS_1712})` };

// The offers the owner approved on 18 Dec 2026 (lessons L335; plan, chat 3 block «Παρ 18/12 10:15 (3) · ΓΙΑ ΤΗ 4»; chat 4
// read the emails, Gmail read-only). Both for the UK view only (`countries`), each on the one site of its retailer. No bar.
const OFFERS_1812 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 18/12: 127,128», 18 Dec 2026';
// Bensons for Beds (Home Gear World: 910 products, UK), Adtraction email of 17 Dec 2026: "Start: 20/12/2026 17:00 End:
// 21/12/2026 09:00 Code: MATTS10 Offer: 10% mattresses & free recycling" (UK time; December: UTC, `from` and `until`).
// Adtraction, not Awin: /go/ makes the link from its products' own tracking links on ion.bensonsforbeds.co.uk (L335).
const BENSONS = { retailer: 'Bensons for Beds', slug: 'bensons-for-beds', network: 'adtraction', adtractionHost: 'ion.bensonsforbeds.co.uk',
  currency: 'GBP', sites: ['HGW'], countries: ['GB'],
  url: 'https://www.bensonsforbeds.co.uk/mattresses/',
  source: `Adtraction email "Bensons for Beds - New FLASH SALE this week - please update site", received 17 Dec 2026 (offers #127; ${OFFERS_1812})` };
// EMP UK (Men's Gear World: 5,304 products, UK), Awin email of 17 Dec 2026: "20% off (almost) everything when you spend
// £49.99 or more · Code: BOXINGDAY20 · Starts: 26.12.26 00:00. Ends: 26.12.26 23:59 (Europa/London)"; its terms leave
// out books, media, tickets, some bands (named in the email), vouchers and items that include a donation. Landing page:
// the email's tracking link (clothing-accessories).
const EMP_UK = { retailer: 'EMP UK', slug: 'emp', awinMid: 11298, currency: 'GBP', sites: ['MGW'], countries: ['GB'],
  url: 'https://www.emp.co.uk/clothing-accessories/',
  source: `Awin email "EMP UK (11298): EMP Deals: Vouchers, Discounts & Great Offers!", received 17 Dec 2026 (offers #128; ${OFFERS_1812})` };

// The offer the owner approved on 21 Dec 2026 (lessons L346; chat 3 now does the offers itself, owner 21 Dec 2026).
// Parabita GR (Women's Gear World: 1,193 products, Greece only, Linkwise programme 164 in
// tools/import-rules/lib/linkwise-programmes.mjs), Linkwise email of 21 Dec 2026 "New offer & New coupon (Celestino,
// Parabita)": code FREE, no delivery charge for orders delivered within Greece, until 23 Dec 2026 22:00 Greek time
// (20:00 UK: `until`). Like iQueens (L290), Linkwise: /go/ makes the deep link from its products' own tracking links.
// Greek view of WGW only (`countries`); the card says "No delivery charge from the retailer" in the visitor's language,
// never "free delivery" in our own words (L103, L330). No bar.
const OFFERS_2112 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 21/12: 155», 21 Dec 2026';
const PARABITA_GR = { retailer: 'Parabita GR', slug: 'parabita', network: 'linkwise', linkwiseProgramme: 164, currency: 'EUR', sites: ['WGW'],
  countries: ['GR'], url: 'https://parabita.com/',
  source: `Linkwise email "New offer & New coupon (Celestino, Parabita)", received 21 Dec 2026 (offers #155; ${OFFERS_2112})` };
// AsVIVA DE (Sporty Gear World: home fitness machines, Germany only, in German), Awin email of 22 Dec 2026: "vom
// 28.12.2026 bis 03.01.2027 läuft bei AsVIVA der „Neujahrs-Start“ ... Zusätzlich 5 % auf die Bestellung mit dem Code
// NEUSTART" (the code is in Awin's offers and earns commission). Until 3 Jan 2027 23:59 German time (22:59 UTC: `until`).
// For Germany (`countries`). The shop's own "bis zu 40 %" is never written (L107); no campaign line, no bar.
const OFFERS_2212 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 22/12: 167», 22 Dec 2026';
const ASVIVA_DE = { retailer: 'AsVIVA DE', slug: 'asviva', awinMid: 11908, currency: 'EUR', sites: ['SGW'], countries: ['DE'],
  url: 'https://www.asviva.de/',
  source: `Awin email "AsVIVA DE (11908): Neujahrs-Start: bis zu 40 % + 5 % mit NEUSTART", received 22 Dec 2026 (offers #167; ${OFFERS_2212})` };

// The ten offers the owner approved on 24 Dec 2026 (lessons L372; chat 3 read the emails, Gmail read-only). Each on the
// site(s) of its retailer, for the one country it is for (`countries`), with the retailer's own days and times. No bar.
const OFFERS_2412 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 24/12: 127,168,169,171,172,194,195,200,201,202», 24 Dec 2026';
// Bensons for Beds, Adtraction email of 22 Dec 2026: ORDERS5 "5% off orders" on two nights, 24/12 17:00 - 25/12 09:00 and
// 31/12 17:00 - 01/01 09:00, and MATTS10 again 03/01 17:00 - 04/01 09:00 (UK time = UTC). One entry a night.
const BENSONS_2412 = { ...BENSONS, source: `Adtraction email "Bensons for Beds - New FLASH SALE this week - please update site", received 22 Dec 2026 (offers #127, #172; ${OFFERS_2412})` };
// EMP UK, Awin email of 23 Dec 2026: SAVE15 (27.12.26 - 05.01.27) and MIDWEEK (06.01.27 only), 15% off (almost) everything,
// orders of £49.99 or more, exclusions on emp.co.uk/global-exclusions, not with other codes.
const EMP_2412 = { ...EMP_UK, source: `Awin email "EMP UK (11298): Into the New Year: Winter Sale & top deals" (an emoji left out), received 23 Dec 2026 (offers #194, #195; ${OFFERS_2412})` };
// Kaiia the Label (Women's Gear World: 886 products), Awin email of 22 Dec 2026: XMAS15 on 25 December and NYSALE15 on
// 1 January, "12 am - 11:59 pm One day only", full-price items only.
const KAIIA = { retailer: 'Kaiia the Label', slug: 'kaiia-the-label', awinMid: 25820, currency: 'GBP', sites: ['WGW'], countries: ['GB'],
  url: 'https://www.kaiiathelabel.com/collections/new-in',
  source: `Awin email "Kaiia the Label (25820): 15% Off Sale - Kaiia The Label", received 22 Dec 2026 (offers #168, #169; ${OFFERS_2412})` };
// AliExpress UK (all 13 sites), Awin email of 22 Dec 2026: six codes "Valid for selected items", 25 December 17:00 -
// 28 December 16:59. The email's landing page is an affiliate link of its own (s.click.aliexpress.com), so ours opens the
// shop's front page as an Awin click. Its "Up to 60% Off" is never written (L107).
const ALIEXPRESS_UK = { retailer: 'AliExpress UK', slug: 'aliexpress-uk', awinMid: 7035, currency: 'GBP', countries: ['GB'],
  sites: ['CGW', 'MGW', 'WGW', 'KGW', 'HGW', 'GGW', 'TGW', 'AGW', 'VGW', 'SGW', 'BGW', 'PGW', 'ZGW'],
  url: 'https://www.aliexpress.com/', kind: 'code', campaign: 'Boxing Day',
  start: '2026-12-25', end: '2026-12-28', from: '2026-12-25T17:00:00Z', until: '2026-12-28T16:59:00Z',
  source: `Awin email "AliExpress UK (7035): New AliExpress UK Promotion - Brand+ Day & Boxing", received 22 Dec 2026 (offers #171; ${OFFERS_2412})` };
// Spartoo GR (Linkwise programme 399; about 170,000 products on MGW, WGW and KGW), Linkwise email of 23 Dec 2026: 5JM26GR,
// 5% with no minimum, also with other offers, not for products marked «προϊόν Συνεργάτη»; until 10 Jan 2027 22:00 in
// Greece (20:00 UTC). Greek view only.
const SPARTOO_GR = { retailer: 'Spartoo GR', slug: 'spartoo', network: 'linkwise', linkwiseProgramme: 399, currency: 'EUR', sites: ['MGW', 'WGW', 'KGW'],
  countries: ['GR'], url: 'https://www.spartoo.gr/',
  source: `Linkwise email "New offers, New coupons etc (Parabita, Spartoo, mat fashion, Kouzinika, epapoutsia.gr, Modivo)", received 23 Dec 2026 (offers #200; ${OFFERS_2412})` };
// 365Rider DE (Sporty Gear World: 18,095 products, Germany, in German), Awin email of 24 Dec 2026: XMASGIFT7, 7% on the
// whole range except wheels, tyres and components, until 31 Dec 2026 23:59 German time (22:59 UTC). German view only.
const RIDER365_DE = { retailer: '365Rider DE', slug: '365rider', awinMid: 30677, currency: 'EUR', sites: ['SGW'], countries: ['DE'],
  url: 'https://www.365rider.com/content/136-regalos-de-navidad',
  source: `Awin email "365Rider DE (30677): Ein letzter Verkaufsboost vor 2027: 7 % EXTRA", received 24 Dec 2026 (offers #201; ${OFFERS_2412})` };

// ARIEL Bath US (Home Gear World: 418 products, delivers in the US only, Rakuten MID 54126), Rakuten email of 25 Dec 2026:
// "Fresh Start Savings (12/28 - 01/10) ... extra 5% off eligible items with code NEWYEAR5", select items only. US view only
// (`countries`), from 28 Dec to 10 Jan. The email's "up to 30%" is never written (L107); no campaign line, no bar. The first
// Rakuten code: /go/ makes the deep link from its products' own links (L383). Landing page: the retailer's front page.
const ARIEL_US = { retailer: 'ARIEL Bath US', slug: 'ariel-bath', network: 'rakuten', rakutenMid: 54126, currency: 'USD', sites: ['HGW'],
  countries: ['US'], url: 'https://www.arielbath.com/',
  source: 'Rakuten email "ARIEL Bath | New Year Sale - Up to 30% Off + Extra 5% From 12/28", received 25 Dec 2026 (offers #214; owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 27/12: 214», 27 Dec 2026)' };

const OFFERS_3012 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 30/12: 135, 216, 218», 30 Dec 2026';
// Easylife (Home Gear World, UK), Awin email of 28 Dec 2026: "Offer: 5% Off All Orders · End Date: Ongoing · Code: AAWG49W". UK view only.
const EASYLIFE = { retailer: 'Easylife', slug: 'easylife', awinMid: 6396, currency: 'GBP', sites: ['HGW'], countries: ['GB'], url: 'https://www.easylife.co.uk/',
  source: `Awin email "Welcome to the Easylife Affiliate Programme", received 28 Dec 2026 (offers #218; ${OFFERS_3012})` };
// Sunber Hair and Klaiyi Hair (Women's Gear World, wigs, US dollars, US view only), Awin emails of 27 and 28 Dec 2026: "HAPPY: $20 OFF
// orders over $99, $35 over $169, $50 over $239, $90 over $399", 29 Dec to 5 Jan; "22% OFF sitewide with code SAVE22", 11 Dec to 7 Jan.
const SUNBER_US = { retailer: 'Sunber Hair US', slug: 'sunber-hair', awinMid: 30171, currency: 'USD', sites: ['WGW'], countries: ['US'], url: 'https://www.sunberhair.com/',
  source: `Awin email "Sunber Hair (US) (30171): Sunber New Year | Up To $90 OFF With Code: HAPPY", received 27 Dec 2026 (offers #216; ${OFFERS_3012})` };
const KLAIYI_US = { retailer: 'Klaiyi Hair US', slug: 'klaiyi-hair', awinMid: 30175, currency: 'USD', sites: ['WGW'], countries: ['US'], url: 'https://www.klaiyihair.com/',
  source: `Awin email "Klaiyi Hair (US) (30175): Klaiyi New Year | Up To $60 OFF + 22% OFF", received 28 Dec 2026 (offers #135; ${OFFERS_3012})` };

// The offers the owner approved on 31 Dec 2026 (offers #231, #232, #241, #242; lessons L406).
const OFFERS_3112 = 'owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 31/12: 231, 232, 241, 242», 31 Dec 2026';
const ESR_3112 = `Awin email "ESR (EU) (128639): Celebrate the New Year with ESR", received 31 Dec 2026 (${OFFERS_3112})`;
const PETLIBRO_3112 = `Awin email "Petlibro UK Affiliate Program (77952): PETLIBRO New Year Sale", received 31 Dec 2026 (${OFFERS_3112})`;

export const PROMOS = [
  // The four Joybuy Halloween codes (halloween, beauty, sports, tools; email of 20 Oct 2026) were removed on 9 Nov 2026:
  // a Halloween code and its top bar in November look like a stale offer (Google Ads compliance, lessons L107).
  // The Joybuy sales ran with "up to 60% off" and "£5 off £20 every Thursday" from the email; those figures were removed on
  // 9 Nov 2026 (nobody can check them product by product, lessons L107): the cards say "Sale at Joybuy" and the campaign.
  { ...JOYBUY, id: 'joybuy-household', kind: 'sale', campaign: 'Household & Cleaning',
    url: 'https://www.joybuy.co.uk/campaign/active/WaWN6fWUxoEaEDqiHQcjqvfmPky', sites: ['HGW'], start: '2026-10-20', end: '2026-12-31', source: JOYBUY_EMAIL },
  { ...JOYBUY, id: 'joybuy-home-pet', kind: 'sale', campaign: 'Home & Living & Pet',
    url: 'https://www.joybuy.co.uk/campaign/active/8mf2xXjoDh2G5uWeA2efD3uQKxz', sites: ['HGW'], start: '2026-10-20', end: '2026-12-31', source: JOYBUY_EMAIL },
  { ...JOYBUY, id: 'joybuy-baby', kind: 'sale', campaign: 'Baby',
    url: 'https://www.joybuy.co.uk/campaign/active/3ch27U9EYB1mZUfSbrzEq886jtsx', sites: ['KGW'], start: '2026-10-20', end: '2026-12-31', source: JOYBUY_EMAIL },
  { ...JOYBUY, id: 'joybuy-hotpot', kind: 'sale', campaign: 'Hotpot & Asian Food',
    url: 'https://www.joybuy.co.uk/minihome/UK-Mini-HP-CN-Food', sites: ['HGW'], start: '2026-10-20', end: '2026-12-31', source: JOYBUY_EMAIL },
  { ...JOYBUY, id: 'joybuy-joy-day', kind: 'coupon', campaign: 'Joy Day', off: 15, minSpend: 99,
    url: 'https://www.joybuy.co.uk/campaign/active/ojYViWn7U8SqEeb4F2gE5Uw4MdW', sites: ['TGW'], start: '2026-10-26', end: '2026-10-31', source: JOYDAY_EMAIL },
  // The retailers' own Black Friday codes (lessons L114): 9 Nov - 6 Dec 2026, no bar.
  { ...TOOLED_UP, ...BLACK_FRIDAY_2026, id: 'tooled-up-claimfifty', code: 'CLAIMFIFTY', off: 50, minSpend: 500 },
  { ...TOOLED_UP, ...BLACK_FRIDAY_2026, id: 'tooled-up-claimsevfy', code: 'CLAIMSEVFY', off: 75, minSpend: 750 },
  { ...MY_TOOL_SHED, ...BLACK_FRIDAY_2026, id: 'my-tool-shed-claimfifty', code: 'CLAIMFIFTY', off: 50, minSpend: 500 },
  { ...MY_TOOL_SHED, ...BLACK_FRIDAY_2026, id: 'my-tool-shed-claimsevfy', code: 'CLAIMSEVFY', off: 75, minSpend: 750 },
  // A percentage with no minimum spend (lessons L186): "10% off your order", until 21 Nov 2026, no bar.
  { ...ANGEL_BAROCCO, id: 'angel-barocco-earlybf10', kind: 'code', campaign: 'Black Friday', code: 'EARLYBF10', pct: 10, minSpend: 0,
    start: '2026-11-11', end: '2026-11-21' },
  // Einhell: 15% when you spend £50 on Einhell (lessons L187), until 30 Dec 2026, no bar.
  { ...TOOLED_UP, ...EINHELL_2026, id: 'tooled-up-ein15pcdd', sites: ['CGW', 'AGW'],
    url: 'https://www.tooled-up.com/save-15-percent-on-einhell-products/landing/320/',
    source: `Awin email "Tooled Up (496): Einhell 15% Off Voucher Code – Now Live", received 16 Nov 2026 (${EINHELL_APPROVAL})` },
  { ...MY_TOOL_SHED, ...EINHELL_2026, id: 'my-tool-shed-ein15pcdd', sites: ['CGW', 'GGW'],
    url: 'https://www.mytoolshed.co.uk/save-15-percent-on-einhell-products/landing/320/',
    source: `Awin email "My Tool Shed (49385): 15% Off All Einhell with Our Voucher Code", received 16 Nov 2026 (${EINHELL_APPROVAL})` },
  // Joybuy's Black Friday vouchers (L187): £10 off £59 and £40 off £199 on selected products, 16-30 Nov 2026, no bar.
  { ...JOYBUY_BF, id: 'joybuy-bf-10-off-59', off: 10, minSpend: 59 },
  { ...JOYBUY_BF, id: 'joybuy-bf-40-off-199', off: 40, minSpend: 199 },
  // iHoverboard (L196): 8% off everything for Black Friday, and three codes for one product line each, no bar.
  { ...IHOVERBOARD, id: 'ihoverboard-bf8', kind: 'code', campaign: 'Black Friday', code: 'BF8%', pct: 8, minSpend: 0,
    url: 'https://www.ihoverboard.co.uk/', start: '2026-11-18', end: '2026-11-30' },
  { ...IHOVERBOARD, id: 'ihoverboard-12h1q4', kind: 'code', campaign: 'Self-balancing scooters', code: '12%H1Q4', pct: 12, minSpend: 0, on: 'H1, H2',
    url: 'https://www.ihoverboard.co.uk/collections/hoverboards', start: '2024-10-17', end: '2029-12-31' },
  { ...IHOVERBOARD, id: 'ihoverboard-15ik1s', kind: 'code', campaign: 'Kids electric scooters', code: '15%iK1S', pct: 15, minSpend: 0, on: 'iK1S',
    url: 'https://www.ihoverboard.co.uk/products/kids-electric-scooters', start: '2026-11-17', end: '2027-01-31' },
  { ...IHOVERBOARD, id: 'ihoverboard-f7ultra100', kind: 'code', campaign: 'Electric scooters', code: 'F7Ultra100', pct: 15, minSpend: 0, on: 'F7Ultra',
    url: 'https://www.ihoverboard.co.uk/products/iscooter-f7ultra-electric-scooter', start: '2026-10-16', end: '2027-03-31' },
  // Christmas codes of 30 Nov / 1 Dec 2026 (offers tracker «Προσφορές 1-12» #1, #2), no bar.
  { ...PLAYPRESS, id: 'playpress-play10', kind: 'code', campaign: 'Christmas', code: 'PLAY10', pct: 10, minSpend: 30,
    start: '2026-11-30', end: '2026-12-31' },
  { ...WEIRD_FISH, id: 'weird-fish-xmas20', kind: 'code', campaign: 'Christmas', code: 'XMAS20', pct: 20, minSpend: 0, on: 'reduced items',
    start: '2026-12-01', end: '2026-12-25' },
  // The codes of 8 Dec 2026 (OFFERS_0812), no bar.
  { ...ECOVACS, id: 'ecovacs-robot5', kind: 'code', campaign: 'Christmas', code: 'ROBOT5', pct: 5, minSpend: 0,
    start: '2026-12-07', end: '2026-12-31' },
  { ...OLIGHT, id: 'olight-10torch', kind: 'code', campaign: '', code: '10TORCH', pct: 10, minSpend: 0, on: 'full-price items',
    start: '2026-11-27', end: '2026-12-20' },
  { ...JOWISSA, id: 'jowissa-1212', kind: 'code', campaign: 'Christmas', code: '1212', pct: 12, minSpend: 0, on: 'eligible products',
    start: '2026-12-09', end: '2026-12-21' },
  { ...OMLET, id: 'omlet-jolly10', kind: 'code', campaign: 'Christmas', code: 'JOLLY10', pct: 10, minSpend: 0,
    on: 'all but chicken feeders and drinkers', start: '2026-12-07', end: '2026-12-17' },
  // The codes of 11 Dec 2026 (OFFERS_1112), no bar.
  { ...PETLIBRO, id: 'petlibro-plaff18', kind: 'code', campaign: 'Christmas', code: 'PLAFF18', pct: 18, minSpend: 0,
    on: 'eligible products, not accessories or the Granary Series', start: '2026-12-11', end: '2026-12-25' },
  { ...PETLIBRO, id: 'petlibro-plaff20', kind: 'code', campaign: 'Christmas', code: 'PLAFF20', pct: 20, minSpend: 0, on: 'bundles',
    start: '2026-12-11', end: '2026-12-25' },
  // iQueens GR (L290): Linkwise, Greek view of WGW only, until 16 Dec 2026 20:00 UK (22:00 in Greece), no bar.
  { ...IQUEENS_GR, id: 'iqueens-qnsflash10', kind: 'code', campaign: '', code: 'QNSFLASH10', pct: 10, minSpend: 0, on: 'selected products',
    start: '2026-12-09', end: '2026-12-16', until: '2026-12-16T20:00:00Z' },
  // The codes of 15 and 16 Dec 2026 (OFFERS_1512, OFFERS_1612, lessons L324), no bar.
  { ...AUTOPARTSTOYS, id: 'autopartstoys-christmas5', kind: 'code', campaign: 'Christmas', code: 'CHRISTMAS5', pct: 5, minSpend: 0,
    start: '2026-12-07', end: '2026-12-28', until: '2026-12-28T04:12:00Z' },
  { ...VO, id: 'vo-sale15', kind: 'code', campaign: 'Boxing Day', code: 'SALE15', pct: 15, minSpend: 0,
    start: '2026-12-26', end: '2027-01-03' },
  { ...NOTINO_GR, id: 'notino-christmas', kind: 'code', campaign: 'Christmas', code: 'CHRISTMAS', pct: 15, minSpend: 10,
    start: '2026-12-14', end: '2026-12-20', until: '2026-12-20T20:00:00Z' },
  // iQueens GR (L290): its new code replaces QNSFLASH10, extra 10% on everything, until 21 Dec 2026 22:00 in Greece.
  { ...IQUEENS_GR, id: 'iqueens-10qnsoff', kind: 'code', campaign: '', code: '10QNSOFF', pct: 10, minSpend: 0,
    start: '2026-12-14', end: '2026-12-21', until: '2026-12-21T20:00:00Z',
    source: `Linkwise email "New offers, New coupons etc (attica The Department Store, Celestino, ΑΒ Βασιλόπουλος, Notino, iQueens, Zoniou)", received 14 Dec 2026 (offers #76; ${OFFERS_1512})` },
  { ...NORMA24, id: 'norma24-afm10', kind: 'code', campaign: '', code: 'AFM_10_Dez26', off: 10, minSpend: 150,
    start: '2026-12-14', end: '2026-12-31', until: '2026-12-31T22:59:00Z' },
  { ...NORMA24, id: 'norma24-afm25', kind: 'code', campaign: '', code: 'AFM_25_Dez26', off: 25, minSpend: 320,
    start: '2026-12-14', end: '2026-12-31', until: '2026-12-31T22:59:00Z' },
  { ...MOJOFUN, id: 'mojofun-mojo15', kind: 'code', campaign: 'Christmas', code: 'MOJO15', pct: 15, minSpend: 0, on: 'your first order',
    start: '2026-12-15', end: '2027-03-31' },
  { ...TOBROS_GR, id: 'tobros-xmas20', kind: 'code', campaign: 'Christmas', code: 'XMAS20', pct: 20, minSpend: 0, on: 'selected products',
    start: '2026-12-15', end: '2026-12-22', until: '2026-12-22T20:00:00Z' },
  // #79 (OFFERS_1512): NORMA24 DE's delivery charge waived from €75, Germany only like its other two codes (L324, L330).
  { ...NORMA24, id: 'norma24-afm-vsk', kind: 'code', campaign: '', code: 'AFM_VSK_Dez26', freeDelivery: true, minSpend: 75,
    start: '2026-12-14', end: '2026-12-31', until: '2026-12-31T22:59:00Z',
    source: `Awin email "Norma24 DE (30917): NORMA24 Top-Angebote der Woche!", received 14 Dec 2026 (offers #79; ${OFFERS_1512})` },
  // The codes of 17 Dec 2026 (OFFERS_1712, lessons L330), no bar.
  { ...ESR_DE, id: 'esr-mrch20', kind: 'code', campaign: 'Christmas', code: 'MRCH20', pct: 20, minSpend: 0,
    start: '2026-12-16', end: '2026-12-28' },
  { ...BONNE_ET_FILOU, id: 'bonne-et-filou-xmas26', kind: 'code', campaign: 'Christmas', code: 'XMAS26', pct: 20, minSpend: 60,
    start: '2026-12-16', end: '2026-12-27' },
  { ...DREAM_PAIRS, id: 'dream-pairs-blc008', kind: 'code', campaign: '', code: 'BLC008', pct: 43, minSpend: 0,
    on: 'Kids Adjustable Drawstring Winter Snow Boots', start: '2026-12-16', end: '2026-12-30' },
  // The codes of 18 Dec 2026 (OFFERS_1812, lessons L335), UK view only, no bar.
  { ...BENSONS, id: 'bensons-matts10', kind: 'code', campaign: '', code: 'MATTS10', pct: 10, minSpend: 0,
    on: 'mattresses, with your old mattress recycled at no charge',
    start: '2026-12-20', end: '2026-12-21', from: '2026-12-20T17:00:00Z', until: '2026-12-21T09:00:00Z' },
  { ...EMP_UK, id: 'emp-boxingday20', kind: 'code', campaign: 'Boxing Day', code: 'BOXINGDAY20', pct: 20, minSpend: 49.99,
    on: 'almost everything when you spend £49.99 or more (not books, media, tickets, vouchers, items with a donation or some bands)',
    start: '2026-12-26', end: '2026-12-26' },
  // The code of 21 Dec 2026 (OFFERS_2112, lessons L346): Greek view of WGW only, until 23 Dec 2026 20:00 UK, no bar.
  { ...PARABITA_GR, id: 'parabita-free', kind: 'code', campaign: '', code: 'FREE', freeDelivery: true, minSpend: 0,
    start: '2026-12-21', end: '2026-12-23', until: '2026-12-23T20:00:00Z' },
  // The code of 22 Dec 2026 (OFFERS_2212): German view of SGW only, 28 Dec 2026 to 3 Jan 2027 23:59 German time, no bar.
  { ...ASVIVA_DE, id: 'asviva-neustart', kind: 'code', campaign: '', code: 'NEUSTART', pct: 5, minSpend: 0,
    start: '2026-12-28', end: '2027-01-03', until: '2027-01-03T22:59:00Z' },
  // The codes of 24 Dec 2026 (OFFERS_2412, lessons L372), no bar.
  { ...BENSONS_2412, id: 'bensons-orders5-xmas', kind: 'code', campaign: '', code: 'ORDERS5', pct: 5, minSpend: 0, url: 'https://www.bensonsforbeds.co.uk/',
    start: '2026-12-24', end: '2026-12-25', from: '2026-12-24T17:00:00Z', until: '2026-12-25T09:00:00Z' },
  { ...BENSONS_2412, id: 'bensons-orders5-new-year', kind: 'code', campaign: '', code: 'ORDERS5', pct: 5, minSpend: 0, url: 'https://www.bensonsforbeds.co.uk/',
    start: '2026-12-31', end: '2027-01-01', from: '2026-12-31T17:00:00Z', until: '2027-01-01T09:00:00Z' },
  { ...BENSONS_2412, id: 'bensons-matts10-jan', kind: 'code', campaign: '', code: 'MATTS10', pct: 10, minSpend: 0,
    on: 'mattresses, with your old mattress recycled at no charge',
    start: '2027-01-03', end: '2027-01-04', from: '2027-01-03T17:00:00Z', until: '2027-01-04T09:00:00Z' },
  { ...KAIIA, id: 'kaiia-xmas15', kind: 'code', campaign: 'Christmas', code: 'XMAS15', pct: 15, minSpend: 0, on: 'full-price items',
    start: '2026-12-25', end: '2026-12-25' },
  { ...KAIIA, id: 'kaiia-nysale15', kind: 'code', campaign: '', code: 'NYSALE15', pct: 15, minSpend: 0, on: 'full-price items',
    start: '2027-01-01', end: '2027-01-01' },
  { ...ALIEXPRESS_UK, id: 'aliexpress-uk-pdgb02', code: 'PDGB02', off: 2, minSpend: 15, on: 'selected products when you spend £15' },
  { ...ALIEXPRESS_UK, id: 'aliexpress-uk-pdgb05', code: 'PDGB05', off: 4, minSpend: 32, on: 'selected products when you spend £32' },
  { ...ALIEXPRESS_UK, id: 'aliexpress-uk-pdgb12', code: 'PDGB12', off: 9, minSpend: 80, on: 'selected products when you spend £80' },
  { ...ALIEXPRESS_UK, id: 'aliexpress-uk-pdgb20', code: 'PDGB20', off: 15, minSpend: 140, on: 'selected products when you spend £140' },
  { ...ALIEXPRESS_UK, id: 'aliexpress-uk-pdgb30', code: 'PDGB30', off: 25, minSpend: 215, on: 'selected products when you spend £215' },
  { ...ALIEXPRESS_UK, id: 'aliexpress-uk-pdgb45', code: 'PDGB45', off: 35, minSpend: 320, on: 'selected products when you spend £320' },
  { ...EMP_2412, id: 'emp-save15', kind: 'code', campaign: '', code: 'SAVE15', pct: 15, minSpend: 49.99,
    on: 'almost everything when you spend £49.99 or more (EMP lists what is left out)', start: '2026-12-27', end: '2027-01-05' },
  { ...EMP_2412, id: 'emp-midweek', kind: 'code', campaign: '', code: 'MIDWEEK', pct: 15, minSpend: 49.99,
    on: 'almost everything when you spend £49.99 or more (EMP lists what is left out)', start: '2027-01-06', end: '2027-01-06' },
  { ...SPARTOO_GR, id: 'spartoo-5jm26gr', kind: 'code', campaign: '', code: '5JM26GR', pct: 5, minSpend: 0,
    on: 'όλα, εκτός από όσα γράφουν «προϊόν Συνεργάτη»', start: '2026-12-23', end: '2027-01-10', until: '2027-01-10T20:00:00Z' },
  { ...RIDER365_DE, id: '365rider-xmasgift7', kind: 'code', campaign: '', code: 'XMASGIFT7', pct: 7, minSpend: 0,
    on: 'alles außer Laufrädern, Reifen und Komponenten', start: '2026-12-24', end: '2026-12-31', until: '2026-12-31T22:59:00Z' },
  { ...JOWISSA, id: 'jowissa-winter', kind: 'code', campaign: '', code: 'WINTER', pct: 25, minSpend: 0, countries: ['GB'],
    start: '2027-01-01', end: '2027-01-31',
    source: `Awin email "Jowissa (59933): Plan ahead: Jowissa Winter Sale, code inside", received 24 Dec 2026 (offers #202; ${OFFERS_2412})` },
  // The code of 27 Dec 2026 (offers #214, lessons L383): US view of HGW only, no bar.
  { ...ARIEL_US, id: 'ariel-newyear5', kind: 'code', campaign: '', code: 'NEWYEAR5', pct: 5, minSpend: 0, on: 'selected products',
    start: '2026-12-28', end: '2027-01-10' },
  // The code of 28 Dec 2026 (offers #215): US view of AGW only, no bar. Awin email: "Coupon Code: NEWYEAR5 · Starts: 12/30/26
  // 12:13 AM. Ends: 1/31/27 12:13 AM (Eastern Time Zone)" = 05:13 UTC of both days. The same word as ARIEL's, another shop.
  { ...AUTOPARTSTOYS, id: 'autopartstoys-newyear5', kind: 'code', campaign: '', code: 'NEWYEAR5', pct: 5, minSpend: 0, countries: ['US'],
    start: '2026-12-30', end: '2027-01-31', from: '2026-12-30T05:13:00Z', until: '2027-01-31T05:13:00Z',
    source: 'Awin email "AutoPartsToys (90763): New Year Special – 5% Off", received 28 Dec 2026 (offers #215; owner\'s approval «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ 28/12: 215», 28 Dec 2026)' },
  // The codes of 30 Dec 2026 (offers #135, #216, #218), of three shops that come in with the import of the same evening (lessons
  // L393, L395). No bar. Klaiyi: only SAVE22 of its email (NY18 gives less). Sunber: one code with four levels, one card.
  { ...EASYLIFE, id: 'easylife-aawg49w', kind: 'code', campaign: '', code: 'AAWG49W', pct: 5, minSpend: 0, start: '2026-12-30', end: '2027-12-31', noEnd: true },
  { ...SUNBER_US, id: 'sunber-happy', kind: 'code', campaign: '', code: 'HAPPY', off: 20, minSpend: 99,
    on: 'orders over $99, $35 off orders over $169, $50 off orders over $239, $90 off orders over $399', start: '2026-12-29', end: '2027-01-05' },
  { ...KLAIYI_US, id: 'klaiyi-save22', kind: 'code', campaign: '', code: 'SAVE22', pct: 22, minSpend: 0, start: '2026-12-11', end: '2027-01-07' },
  // The codes of 31 Dec 2026 (offers #231, #232, #241, #242, lessons L406). No bar. ESR DE only where it delivers (5 EU
  // countries, TGW); not HPNY25 (members of ESR only). Petlibro UK: PLAFF15 took the place of PLAFF18; the email gives its
  // codes no end date, so they end with its New Year campaign on 7 Jan.
  { ...ESR_DE, id: 'esr-hpny15', kind: 'code', campaign: '', code: 'HPNY15', pct: 15, minSpend: 0, start: '2026-12-30', end: '2027-02-01', source: ESR_3112 },
  { ...ESR_DE, id: 'esr-hpny20', kind: 'code', campaign: '', code: 'HPNY20', pct: 20, minSpend: 0, on: 'when you buy 2 items',
    start: '2026-12-30', end: '2027-02-01', source: ESR_3112 },
  { ...PETLIBRO, url: 'https://uk.petlibro.com/', id: 'petlibro-plaff15', kind: 'code', campaign: '', code: 'PLAFF15', pct: 15, minSpend: 0,
    on: 'eligible products, not accessories or refurbished products, and not with other discounts', start: '2026-12-31', end: '2027-01-07', source: PETLIBRO_3112 },
  { ...PETLIBRO, url: 'https://uk.petlibro.com/', id: 'petlibro-plaff20-ny', kind: 'code', campaign: '', code: 'PLAFF20', pct: 20, minSpend: 0, on: 'bundles',
    start: '2026-12-31', end: '2027-01-07', source: PETLIBRO_3112 }
];

export function promosFor(siteCode) {
  return PROMOS.filter(p => p.sites.includes(siteCode));
}
