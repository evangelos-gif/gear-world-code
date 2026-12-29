// Kastner & Oehler, DE shop (Awin 13643, feed 69865): the rules are in lib/kastner.mjs (lessons L395). DE only (sites/_shared/wave-l.js).
import { kastnerShop } from './lib/kastner.mjs';

const S = kastnerShop({ key: 'wl-kastner-de', retailer: 'Kastner Oehler DE', host: 'kastner-oehler.de', feed: 69865 });
export const { RULES, displayName, classify, field, feedFiles } = S;
