// Import rules for Puzzle FR (Daisycon programme 21638 "Puzzle (FR)", euros) on Kids' Gear World — Priority B of «Λείπουν 28-11» (row
// 224), chat 3, 29 Nov 2026 (lessons L248). Feed of 28-29 Nov 2026: 5,670 puzzles, French names ("Grafika Puzzle Stone Rose - 2000 pièces"), one folder
// ("Puzzles"). Kids' Gear World keeps puzzles up to 1,000 pieces (lib/wave-b.mjs puzzleShop); the page address is the
// shop's (https://www.puzzle.fr/, the host of its photos), the card's button Daisycon's own link (L86). Shown only in France, in French
// (sites/_shared/wave-c.js).
import { puzzleShop } from './lib/wave-b.mjs';

const S = puzzleShop({ key: 'wb-puzzle-fr', advertiserId: 21638, retailer: 'Puzzle FR', language: 'fr', shopUrl: 'https://www.puzzle.fr/' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
