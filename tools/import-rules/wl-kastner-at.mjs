// Kastner & Oehler, AT shop (Awin 13643, feed 32165): the rules are in lib/kastner.mjs (lessons L395). AT only (sites/_shared/wave-l.js).
import { kastnerShop } from './lib/kastner.mjs';

const S = kastnerShop({ key: 'wl-kastner-at', retailer: 'Kastner Oehler AT', host: 'kastner-oehler.at', feed: 32165 });
export const { RULES, displayName, classify, field, feedFiles } = S;
