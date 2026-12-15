// The open-country rule (owner, 12 and 14 Nov 2026, lessons L151; since 15 Dec 2026 L322).
//
// A country is OPEN when the network can serve it on its own. Since 15 Dec 2026 (the owner through chat 1, block
// «Δευ 14/12 23:45», lessons L322): at least 80,000 fresh products that deliver there, from at least 4 retailers, and no
// retailer with more than 30% of them (before: 30,000, 4 and half). The UK, Ireland, Cyprus and Poland are always open
// (OPEN_EXCEPTIONS). The US keeps its own view (L141). A country that has opened closes only after 7 days in a row outside
// the rule (counted by the morning report, never by the sites themselves: the list changes only with an update of all
// the sites, a test with the numbers of the update's day, tests/worker/open-countries-l322.test.mjs, fails when a
// country meets the rule and is still closed). The numbers are the Group page's (gearworldgroup.com,
// src/group.js: every site's /api/stats, per country, about every hour); a product counts in every country its retailer
// delivers to (src/lib/delivery.js).
//
// OPEN_COUNTRIES is the list the sites use, written here by hand: a country that meets the rule on the Group page is
// added only with the update of all the sites (tools/sites-update-all.ps1, «ΕΓΚΡΙΝΩ ALL UPDATES»), never by itself.
// Belgium waited from 14 Nov 2026 (Pneus.be had 92% of what delivered there) to 15 Dec 2026 (L322).
// Poland (owner, 15 Nov 2026, lessons L157: "we can get round the rule, since it has so many different products and
// categories, open Poland"): opened before the rule, with AliExpress PL (about 28,000 different products in over 40
// categories, Polish names, prices in zloty). A retailer that delivers ONLY to open countries other than the UK
// (AliExpress PL) is seen only in their views, never in the all view (src/lib/visibility.js localOnlyRetailers), so a
// visitor from Germany or Greece does not get Polish names. A site where no retailer delivers to Poland gives a visitor
// from Poland the all view, not an empty page.
//   - An open country sees ONLY what delivers there (src/lib/visibility.js).
//   - Every other country sees ALL the products, each with "<retailer> delivers to ..." (src/pages/layout.js
//     deliveryLine), and the bar "We're adding retailers for your country ...". The United States keep the view of their
//     own of 14 Nov 2026 (lessons L141): what ships to the US. Google's crawlers keep the UK view (src/engine.js).
//   - Since 15 Nov 2026 (owner, lessons L165) "all" leaves out the shops that ship only to the US (seen only by visitors
//     from the US), and a feed in another language (deliversTo.languages) is seen only in the countries that speak it.
//     The Group counts such a feed only in those countries (src/lib/delivery.js shownCountries).
// Greece and Cyprus (owner, 14 Dec 2026, lessons L320: "a country with 1,700,000 products closed?"): the Group page's
// numbers that night (countryState, 23:20): Greece 1,739,778 products, 235 retailers, the biggest (VidaXL) 14.7%;
// Cyprus 360,395, 102 retailers, Spartoo 46.2%. Both meet the rule. A visitor from Greece or Cyprus sees only what
// delivers there (no more AliExpress UK, Joybuy or Case Luggage, which deliver only to the UK); a site with no retailer
// for them gives the all view with the bar, as Poland (L157); the Greek-only retailers leave the all view (L157).
// 15 Dec 2026 (the owner: «Θέλω να ανοίξουν Ιρλανδία, Ολλανδία-Βέλγιο, Γερμανία-Αυστρία», Spain by the rule, lessons
// L322): Ireland, the Netherlands, Belgium, Germany, Austria and Spain, with the countries each shop's own delivery page
// names (src/lib/checked-delivery.js). The sites' /api/stats of that morning with those countries added (where a feed's
// language is spoken, L165): the Netherlands 284,223 products, 70 retailers, the biggest 17.5%; Belgium 229,448, 54,
// 23.9% (31.6% before the check); Germany 169,754, 70, 13.1%; Austria 125,512, 47, 19.5%; Spain 97,268, 25, 22.8%;
// Ireland 87,785, 19, Eiretyres 60.9% (always open; the UK shops that deliver there wait for chat 3's Awin check).
export const OPEN_COUNTRIES = ['GB', 'PL', 'GR', 'CY', 'IE', 'NL', 'BE', 'DE', 'AT', 'ES'];
export const OPEN_EXCEPTIONS = ['GB', 'IE', 'CY', 'PL'];

export const OPEN_RULE = { products: 80000, retailers: 4, share: 0.3 };

// One country's numbers against the rule: { products, retailers, share, meets, missing: { products, retailers, share } }.
// c = { products, retailers, top } (top: the products of the retailer with the most). missing.products and
// missing.retailers: how many more are needed (0 = enough); missing.share: true while one retailer has more than half.
export function openCheck(c) {
  const num = v => Math.max(0, Math.floor(Number(v) || 0));
  const products = num(c && c.products);
  const retailers = num(c && c.retailers);
  const top = Math.min(products, num(c && c.top));
  const share = products ? top / products : 0;
  const missing = {
    products: Math.max(0, OPEN_RULE.products - products),
    retailers: Math.max(0, OPEN_RULE.retailers - retailers),
    share: products > 0 && share > OPEN_RULE.share
  };
  return { products, retailers, share, meets: products > 0 && !missing.products && !missing.retailers && !missing.share, missing };
}
