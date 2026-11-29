// Import rules for Puzzle BE (Daisycon programme 21043 "Puzzle (BE)", euros) on Kids' Gear World — Priority B of «Λείπουν 28-11» (row
// 224), chat 3, 29 Nov 2026 (lessons L248). Feed of 28-29 Nov 2026: 5,788 rows, French names, one folder
// ("Puzzles"). Kids' Gear World keeps puzzles up to 1,000 pieces (lib/wave-b.mjs puzzleShop); the page address is the
// shop's (https://puzzle.be/, the host of its photos), the card's button Daisycon's own link (L86). Shown only in Belgium, in French
// (sites/_shared/wave-c.js).
import { puzzleShop } from './lib/wave-b.mjs';

const S = puzzleShop({ key: 'wb-puzzle-be', advertiserId: 21043, retailer: 'Puzzle BE', language: 'fr', shopUrl: 'https://puzzle.be/' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
