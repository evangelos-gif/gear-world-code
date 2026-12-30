// Oxygen Clothing (Rakuten Advertising MID 45460, oxygenclothing.co.uk, pounds) on Men's Gear World (wave L1, chat 3, 29 Dec
// 2026, lessons L393; the owner, 29 Dec 2026: «ετοίμασε ένα import για όλα, δεν θέλω να μείνει τίποτα»). Waited since 30 Nov
// 2026 (wave D: «Rakuten rules for Men's Gear World next wave»). Catalogue of 6 Dec 2026: 7,852 rows, all in stock: a UK designer
// clothes shop (Polo Ralph Lauren, BOSS, Diesel, Deus Ex Machina). Its folders are the kind only («T-Shirt», «Sweats -
// Hoodies», «Dresses»), and nothing says men or women, so only brands that are menswear in this shop go in (MENSWEAR; Polo Ralph
// Lauren, Holland Cooper, Moschino, Vivienne Westwood ... are mixed and wait), without the rows a women's or children's word marks.
// A UK shop: no delivery line.
import { rulesOf, shopOf, noSale, clean } from './lib/wave-a.mjs';

export const RULES = rulesOf({ key: 'wl-oxygen-uk', network: 'rakuten', advertiserId: 45460, retailer: 'Oxygen Clothing', currency: 'GBP',
  shop: shopOf('oxygenclothing.co.uk'), sites: ['mgw'], minPrice: 8, maxPrice: 1500, maxPerSubcategory: 1500 });
export const displayName = name => noSale(clean(name)).trim();
export const rowInfo = get => ({ brand: get('brand_name') });
const WOMEN = /\bwom[ae]n'?s?\b|\bladies\b|dress(?:es)?\b|skirts?\b|\bbra(?:lette)?s?\b|bikini|swimsuit|heels?\b|wedge|espadrille|ballet|handbag|blouse|leggings|crop(?:ped)?\b|camisole|\bcami\b|bodysuit|playsuit|jumpsuit|pumps?\b|thong|corset|girl/i;
const MENSWEAR = /^(BOSS|BOSS Bodywear|HUGO|Fred Perry|Fred Perry Reissues|Lacoste|PS Paul Smith|Paul Smith|Barbour X Paul Smith|Belstaff|Ma\.Strum|J\.Lindeberg|Sandbanks|Billionaire Boys Club|BBC Icecream|Paul & Shark|Maharishi|C\.P\. Company|Sergio Tacchini|Mallet|Deus Ex Machina|Edwin|Parlez|Jacob Cohen|Gramicci|Stan Ray|Raeburn|Portuguese Flannel|HUF|Backside Club|Eton|Android Homme|Baracuta|Evisu|Colorful Standard|Barbour Int\. Steve McQueen|Barker|Psycho Bunny|Gran Sasso|Dime|Novesta|Purple Brand|Blauer|Vilebrequin)$/i;
const PLACE = [
  [/^T-?Shirt|^Vests?$/i, 'T-Shirts'], [/^Polo/i, 'Polo Shirts'], [/Hoodies/i, 'Hoodies'], [/Joggers|^Trousers|^Chinos/i, 'Trousers'],
  [/^Sweats - (?:Sweatshirts|Half Zip)|^Sweats$/i, 'Sweatshirts'], [/^Shorts/i, 'Shorts'], [/^Shirts/i, 'Shirts'], [/^Jeans/i, 'Jeans'],
  [/^Knitwear/i, 'Knitwear'], [/^Jackets|^Coats?/i, 'Jackets'], [/^Underwear/i, 'Underwear'], [/^Socks/i, 'Socks']
];
export function classify({ name, feedCategory = '', info = null }) {
  const n = displayName(name);
  const f = String(feedCategory || '').trim();
  if (!n) return { reject: 'no name' };
  if (!MENSWEAR.test(String((info && info.brand) || '').trim())) return { reject: 'a brand that is not only menswear (the feed does not say men or women)' };
  if (WOMEN.test(`${n} ${f}`)) return { reject: 'women\'s word or folder' };
  if (/\bkids?\b|\bjunior\b|\bboys?\b|\bbaby\b|toddler/i.test(`${n} ${f}`)) return { reject: 'children\'s' };
  for (const [re, subcategory] of PLACE) if (re.test(f)) return { site: 'mgw', siteCategory: 'Clothing', subcategory, name: n };
  if (/^Footwear - Trainers/i.test(f)) return { site: 'mgw', siteCategory: 'Shoes', subcategory: 'Trainers', name: n };
  if (/^Footwear - Boots/i.test(f)) return { site: 'mgw', siteCategory: 'Shoes', subcategory: 'Boots', name: n };
  return { reject: 'no clear men\'s kind (jewellery, sunglasses, bags, tops ...)' };
}
