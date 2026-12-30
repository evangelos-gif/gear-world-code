// Puzzle AT (Daisycon 21637 "Puzzle (AT)", euros) on Kids' Gear World: as Puzzle DE, for Austria. Feed of 20 Dec 2026: 5,205 puzzles, German names;
// up to 1,000 pieces. Wave L3 (chat 3, 30 Dec 2026, lessons L396). Austria only, in German (sites/_shared/wave-l.js).
import { puzzleShop } from './lib/wave-b.mjs';

const S = puzzleShop({ key: 'wl-puzzle-at', advertiserId: 21637, retailer: 'Puzzle AT', language: 'de', shopUrl: 'https://puzzle.at/' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
