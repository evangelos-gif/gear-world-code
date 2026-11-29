// Import rules for Go Puzzle DE (Daisycon programme 21471 "Go Puzzle (DE)", euros) on Kids' Gear World — Priority B of «Λείπουν 28-11» (row
// 224), chat 3, 29 Nov 2026 (lessons L248). Feed of 28-29 Nov 2026: 120 puzzles, German names, one folder
// ("Puzzles"). Kids' Gear World keeps puzzles up to 1,000 pieces (lib/wave-b.mjs puzzleShop); the page address is the
// shop's (https://www.go-puzzle.de/, the host of its photos), the card's button Daisycon's own link (L86). Shown only in Germany, in German
// (sites/_shared/wave-c.js).
import { puzzleShop } from './lib/wave-b.mjs';

const S = puzzleShop({ key: 'wb-gopuzzle-de', advertiserId: 21471, retailer: 'Go Puzzle DE', language: 'de', shopUrl: 'https://www.go-puzzle.de/' });
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const displayBrand = S.displayBrand;
export const classify = S.classify;
