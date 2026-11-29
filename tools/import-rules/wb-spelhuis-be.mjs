// Import rules for Spelhuis BE (Daisycon programme 15618 "Spelhuis", spelhuis.be, euros) on Kids' Gear World — Priority B
// of «Λείπουν 28-11» (row 233), chat 3, 29 Nov 2026 (lessons L248). First feed of 28 Nov 2026: 7,123 rows of a Belgian
// games shop with Dutch names: board and party games, card games, puzzles, and the paints and parts of miniature
// war-games (Citadel, Vallejo, The Army Painter, Warhammer). Its folders are often wrong (3,582 rows sit in "Maskers"),
// so the name decides. Kids' Gear World keeps the games and puzzles (up to 1,000 pieces, as the puzzle shops); the hobby
// paints, miniatures and game accessories stay out. Shown only in Belgium, in Dutch (sites/_shared/wave-c.js).
import { legacyB, END, WORD, KT, piecesOf } from './lib/wave-b.mjs';

const HOBBY = WORD(['citadel', 'vallejo', 'army painter', 'warpaints', 'speedpaint', 'scenery', 'tuft', 'tufts', 'primer', 'spray', 'sprays', 'dips', 'vernis',
  'creall', 'chalk clay', 'warhammer', 'horus heresy', 'age of sigmar', 'kill team', 'miniatuur', 'miniaturen', 'miniatuurset', 'insert', 'inserts', 'sleeves',
  'rpg bag', 'dice bag', 'dobbelsteen', 'dobbelstenen', 'dice', 'd6', 'd20', 'fiches', 'album', 'albums', 'binder', 'binders', 'portfolio', 'pocket pages',
  'penseel', 'penselen', 'brush', 'mozaïek', 'mosaic', 'speelmat', 'playmat', 'deck box', 'toploader', 'paint rack', 'rack', 'verfrek', 'organizer', 'divider', 'dividers', 'polydice', 'kaarthouder', 'card holder']);
// Not for a children's site: adult party and drinking games, a games weekend with an apartment, tickets.
const ADULTS = WORD(['volwassenen', 'drankspel', 'drinkspel', 'drinking game', 'koppels', 'boardgameweekend', 'appartement', 'ticket', 'tickets', '2e-hands', 'tweedehands']);
const S = legacyB({
  key: 'wb-spelhuis-be', network: 'daisycon', advertiserId: 15618, retailer: 'Spelhuis BE', site: 'kgw', language: 'nl',
  shopUrl: 'https://www.spelhuis.be/', minPrice: 3, maxPrice: 400, maxPerSubcategory: 400,
  cut: [/\s*\|\s*[^|]{2,40}$/u],
  not: [[HOBBY, 'hobby paint, miniature or game accessory (not a children\'s game)'], [ADULTS, 'a game for adults, a second-hand copy, a games weekend or a ticket (not for Kids\' Gear World)']],
  places: [
    [KT, 'Jigsaw Puzzles', END(['puzzel', 'puzzels', 'legpuzzel', 'legpuzzels', 'puzzle'])],
    [KT, 'Card Games', END(['kaartspel', 'kaartspellen', 'speelkaarten', 'speelkaartendeck', 'kaartendeck', 'playing cards', 'poker kaarten', 'kwartet'])],
    [KT, 'Board Games', END(['bordspel', 'bordspellen', 'gezelschapsspel', 'gezelschapsspellen', 'partyspel', 'partyspellen', 'familiespel', 'reisspel', 'reisspellen',
      'dobbelspel', 'denkspel', 'escape room spel', 'escape room', 'uitbreiding', 'expansion', 'spel', 'spellen', 'game', 'games'])],
    [KT, 'Toys & Games', END(['speelgoed', 'breinbreker', 'breinbrekers'])]
  ],
  // A games shop: a title alone ("Triominos Extra Large", "Waterdraken (5+)") is a game (listed under CHECK).
  fallback: [KT, 'Board Games']
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
// Puzzles as on the puzzle shops (lib/wave-b.mjs puzzleShop): up to 1,000 pieces ("Butterflies - Puzzel (1000)").
export function classify(args) {
  const c = S.classify(args);
  if (c.reject || c.subcategory !== 'Jigsaw Puzzles') return c;
  const m = /\((\d{2,5})\)/.exec(String(args.name || ''));
  const p = piecesOf(args.name) || (m ? Number(m[1]) : null);
  if (p && p > 1000) return { reject: "an adult hobby puzzle of more than 1,000 pieces (Kids' Gear World keeps up to 1,000)" };
  return { ...c, subcategory: p && p >= 500 ? 'Family Puzzles' : 'Jigsaw Puzzles' };
}
