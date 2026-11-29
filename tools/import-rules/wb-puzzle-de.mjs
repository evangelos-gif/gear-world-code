// Import rules for Puzzle DE (Daisycon programme 21636 "Puzzle (DE)", euros) on Kids' Gear World — Priority B of «Λείπουν 28-11» (row
// 224), chat 3, 29 Nov 2026 (lessons L248). Feed of 28-29 Nov 2026: 5,486 puzzles, German names ("Ravensburger Puzzle Neuschwanstein - 1000 Teile"), one folder
// ("Puzzles"). Kids' Gear World keeps puzzles up to 1,000 pieces (lib/wave-b.mjs puzzleShop); the page address is the
// shop's (https://www.puzzle.de/, the host of its photos), the card's button Daisycon's own link (L86). Shown only in Germany, in German
// (sites/_shared/wave-c.js).
import { puzzleShop } from './lib/wave-b.mjs';

const S = puzzleShop({ key: 'wb-puzzle-de', advertiserId: 21636, retailer: 'Puzzle DE', language: 'de', shopUrl: 'https://www.puzzle.de/' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
