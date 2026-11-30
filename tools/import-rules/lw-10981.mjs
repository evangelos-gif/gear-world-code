// Linkwise programme 10981 (Greece and Cyprus, lessons L199): tools/import-rules/lib/linkwise.mjs and
// tools/import-rules/lib/linkwise-programmes.mjs. Yolenis (home and kitchen), approved 28 Nov 2026 (chat 7).
// Yolenis is also a Greek delicatessen: spoon sweets ("γλυκό του κουταλιού" read as cutlery), chocolate, baklava, pasta,
// biscuits, saffron, honey and gift boxes of them. Food never goes on the sites (L253): a name with a weight in grams or
// kilos, or one of these foods, is left out, so only the kitchenware, ceramics and decorations stay.
import { linkwiseRules, gr } from './lib/linkwise.mjs';

const base = await linkwiseRules(10981);
const FOOD = /(?<![\p{L}\p{N}])\d+(?:[.,]\d+)? ?(?:g|gr|γρ|kg|κιλ\S*)(?![\p{L}\p{N}])|γλυκο (?:του )?κουταλιου|σοκολατ|μπακλαβ|στριφταρ|κουλουρακ|αλειμμα|κροκοσ|κροκου|μελι(?![\p{L}])|μελομακαρον|κουραμπιε|λουκουμ|ζυμαρικ|χυλοπιτ|τραχαν|ελαιολαδ|ελαιες|ελιες|τσαι(?![\p{L}])|βοτανα|μπαχαρ|αλατι|πατε(?![\p{L}])|μαρμελαδ|κρασ|λικερ|τσιπουρ|ουζο|σαλτσ|καφεσ? |gourmet|delicacies|δωρο γευσ|γευστικ|καλαθι δωρ/u;
export const { RULES, displayName, productKey } = base;
// Only the real home items of the shop (mugs, plates, cutlery, towels, ornaments): its gift baskets and boxes ("Γλυκιά
// Έκπληξη", "Gluhwein Box", "Choco Lovers Xmas Edition") hold food or drink, whatever their folder (chat 3, 30 Nov 2026,
// lessons L253).
const HOME_ONLY = new Set(['Drinkware', 'Tableware', 'Cutlery', 'Towel', 'Ornament']);
export function classify(p) {
  if (FOOD.test(gr(p.name))) return { reject: 'food (never on the sites)' };
  const r = base.classify(p);
  if (r.reject || HOME_ONLY.has(r.subcategory)) return r;
  return { reject: 'a gift basket or box with food or drink (never on the sites)' };
}
