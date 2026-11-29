// Linkwise programme 10981 (Greece and Cyprus, lessons L199): tools/import-rules/lib/linkwise.mjs and
// tools/import-rules/lib/linkwise-programmes.mjs. Yolenis (home and kitchen), approved 28 Nov 2026 (chat 7).
// Yolenis is also a Greek delicatessen: spoon sweets ("γλυκό του κουταλιού" read as cutlery), chocolate, baklava, pasta,
// biscuits, saffron, honey and gift boxes of them. Food never goes on the sites (L251): a name with a weight in grams or
// kilos, or one of these foods, is left out, so only the kitchenware, ceramics and decorations stay.
import { linkwiseRules, gr } from './lib/linkwise.mjs';

const base = await linkwiseRules(10981);
const FOOD = /(?<![\p{L}\p{N}])\d+(?:[.,]\d+)? ?(?:g|gr|γρ|kg|κιλ\S*)(?![\p{L}\p{N}])|γλυκο (?:του )?κουταλιου|σοκολατ|μπακλαβ|στριφταρ|κουλουρακ|αλειμμα|κροκοσ|κροκου|μελι(?![\p{L}])|μελομακαρον|κουραμπιε|λουκουμ|ζυμαρικ|χυλοπιτ|τραχαν|ελαιολαδ|ελαιες|ελιες|τσαι(?![\p{L}])|βοτανα|μπαχαρ|αλατι|πατε(?![\p{L}])|μαρμελαδ|κρασ|λικερ|τσιπουρ|ουζο|σαλτσ|καφεσ? |gourmet|delicacies|δωρο γευσ|γευστικ|καλαθι δωρ/u;
export const { RULES, displayName, productKey } = base;
export function classify(p) {
  if (FOOD.test(gr(p.name))) return { reject: 'food (never on the sites)' };
  return base.classify(p);
}
