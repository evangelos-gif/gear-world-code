// Sam's Club US (Rakuten Advertising MID 38733, samsclub.com, dollars) on Home, Women's, Men's and Kids' Gear World
// (wave L2, chat 3, 29 Dec 2026, lessons L395; the owner, 29 Dec 2026: «να μην αφήνουμε προϊόντα έξω και μισά feeds»).
// Catalogue of 6 Dec 2026: 34,310 rows, one per colour and size («Member's Mark Sheet Set:- Arctic White, King»): the part after «:-» is
// the option, one card per name. In: furniture, mattresses, bedding, towels, rugs, blinds, kitchen; clothes with a word that says men, women
// or children; women's fine jewellery. Out: food, drinks, alcohol, health, books, gift cards, plans, tyres (Car Gear World is on
// the newer engine), team and licensed goods, and clothes that say nobody. The shop sells to members: the retailer's page says so.
// The US only (sites/_shared/wave-l.js).
import { rulesOf, shopOf, noSale, clean, hgwPlace, hgwName, wgwFashion, mgwFashion, CHARACTER, SERVICE } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-samsclub-us', network: 'rakuten', advertiserId: 38733, retailer: 'Sams Club US', currency: 'USD',
  shop: shopOf('samsclub.com'), sites: ['hgw', 'wgw', 'mgw', 'kgw'], minPrice: 8, maxPrice: 6000, joinSameNameAcrossFeeds: true });
const SIZE = /\s*[-–,/\s]\s*(?:XXS|XS|S|SM|M|MED|L|LG|LARGE|MEDIUM|SMALL|XL|XXL|[2-5]X?L?|\d{1,2}(?:\.5)?[MTKW]?(?:\/\d{1,2}[MTX]?)?|\d{2}\s?x\s?\d{2}|(?:XS|S|M|L|XL)\s?\(?\d{1,2}(?:\/\d{1,2}X?)?\)?)\s*$/i;
// «Skechers Mens Water Sandal - Navy 8:- Navy, 8»: the options after «:-» are cut from the end of the name too, one card per product.
export function base(name) {
  const m = /^(.*?)\s*:-?\s(.*)$/.exec(String(name || ''));
  let n = (m ? m[1] : String(name || '')).trim();
  const opts = (m ? m[2] : '').split(/,|\//).map(o => o.replace(/online only|medium$/i, '').trim()).filter(Boolean);
  const wear = /\b(?:men'?s?|wom[ae]n'?s?|boys?|girls?|kids?|baby|toddler|youth)\b/i.test(n);
  for (let prev = ''; prev !== n;) {
    prev = n;
    for (const o of opts) if (n.length > o.length + 8 && n.toLowerCase().endsWith(o.toLowerCase()) && /[\s,(/-]/.test(n[n.length - o.length - 1])) n = n.slice(0, n.length - o.length);
    if (wear) n = n.replace(SIZE, '');
    n = n.replace(/[\s,(/–-]+$/, '').trim();
  }
  return n.length >= 8 ? n : (m ? m[1] : String(name || ''));
}
export const displayName = name => { let n = noSale(clean(base(name))).trim(); if (n === n.toUpperCase()) n = n.toLowerCase().replace(/(^|[\s/-])([a-z])/g, (_, a, b) => a + b.toUpperCase()); return n; };
export const productKey = get => { const n = base(get('product_name')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return n.length >= 8 ? `sams:${n}` : ''; };
const OUT = /^Food|Alcohol|Beverages|Health|Gift Card|Warrant|Books|Tires|Auto|Office Supplies|Pharmacy|Pet|Tobacco|Batteries|Paper Products|Flowers|Plants/i;
const TEAM = /\b(?:Volunteers|Wildcats|Bulldogs|Tigers|Logo Series|YouTheFan|Lilo|Stitch|Hello Kitty|Bluey|Paw Patrol|Barbie|Pokemon|Minecraft)\b|\b(?:NCAA|NFL|MLB|NBA|NHL|Collegiate|University|Logo Brands|Barnyard Fans|College)\b/i;
export function classify({ name, feedCategory = '' }) {
  const n = displayName(name);
  if (!n) return { reject: 'no name' };
  if (SERVICE.test(n) || OUT.test(feedCategory) || /protection plan|haul away|assembly\b|membership|gift card|\b(?:wine|vodka|whisk|beer|vitamin|supplement|multivitamin)/i.test(n)) return { reject: 'food, drink, health, books, tyres, a plan or a service' };
  if (TEAM.test(n) || CHARACTER.test(n) || /licensed character|disney|marvel/i.test(n)) return { reject: 'team or licensed goods' };
  const clothes = /Clothing, Jewelry & Shoes > (?:Clothing|Shoes)|^(?:Pants|Shirts|Vests|Underwear|Apparel)/i.test(feedCategory) && !/shoe rack|puzzle|pizza/i.test(n);
  if (/Jewelry/i.test(feedCategory) && !/> (?:Clothing|Shoes)/i.test(feedCategory)) {
    if (/\b(?:men'?s|gents?|cuff)\b/i.test(n)) return { reject: 'men\'s jewellery' };
    const sub = /ring\b|rings\b|\bband\b/i.test(n) && !/earring/i.test(n) ? 'Rings' : /earring|studs?\b|hoops?\b/i.test(n) ? 'Earrings' : /necklace|pendant|chain|strand/i.test(n) ? 'Necklaces' : /bracelet|bangle/i.test(n) ? 'Bracelets' : '';
    return sub && !/box|organizer|cleaner/i.test(n) ? { site: 'wgw', siteCategory: "Women's Jewellery", subcategory: sub, name: n } : { reject: 'jewellery of no clear kind' };
  }
  if (clothes) {
    const kid = /\b(?:kids?|girls?|boys?|baby|toddler|infant|youth|newborn)\b/i.test(n), w = /\b(?:wom[ae]n'?s?|ladies)\b/i.test(n), m = /\bmen'?s\b/i.test(n);
    if (/diaper|pull-ups|training pants|gummy/i.test(n)) return { reject: 'nappies or health' };
    if (kid) return /shoe|sneaker|boot|sandal|slipper/i.test(n) ? { site: 'kgw', siteCategory: 'Shoes', subcategory: 'Shoes', name: n }
      : { site: 'kgw', siteCategory: 'Clothing', subcategory: /sock/i.test(n) ? 'Socks' : /pajama|sleep/i.test(n) ? 'Nightwear & Loungewear' : 'Clothing', name: n };
    if (w === m) return { reject: 'clothes that do not say men or women' };
    const p = w ? wgwFashion(n, '') : mgwFashion(n, '');
    return p ? { site: w ? 'wgw' : 'mgw', ...p, name: n } : { reject: 'no clear kind of clothing' };
  }
  if (!/Home|Furniture|Chairs|Beds?\b|Window|Cabinets|Bedding|Tables|Desks|Sofas|Lamps|Rugs|Mattress|Cookware|Kitchen|Plates|Tumblers|Towels/i.test(feedCategory) || /Lawn|Outdoor Living|TVs/i.test(feedCategory)) return { reject: 'a folder the four sites do not show' };
  if (/paper plate|disposable|foam (?:bowl|plate|cup)|plastic (?:lid|cutlery)|shop towels|\d+ ct\b/i.test(n)) return { reject: 'disposable tableware' };
  if (/\b(?:coat|jacket|vest|parka|robe|sweater|hoodie|leggings?)\b/i.test(n)) return { reject: 'clothes in a home folder' };
  if (/adirondack|patio|outdoor|sunbrella|garage|file cabinet|commercial|\bcooler\b/i.test(n)) return { reject: 'garden, garage or office equipment' };
  const h = hgwName(n), p = hgwPlace(h, feedCategory);
  return p.reject ? p : { site: 'hgw', siteCategory: p.siteCategory, subcategory: p.subcategory, name: h };
}
