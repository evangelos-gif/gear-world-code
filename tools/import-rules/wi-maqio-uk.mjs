// Import rules for Maqio (Awin 22787 "Maqio ltd", feed 112378, pounds) on Kids' Gear World. Wave I, chat 3, 6 Dec 2026
// (the approved shops still missing, «Λείπουν 4-12»; lessons L248, L253, L272). Feed of 6 Dec 2026: 4,521 toys of a UK
// toy shop, in 125 folders of its own (Action Figures 925, Toy Cars 439, Construction Sets 336, Dolls 327, Doll Playsets
// 246, Plushies 167, Card Games 109, Action Figure Playsets 97 ...), brands Hot Wheels, Barbie, LEGO, Transformers,
// Disney, Marvel, Star Wars. The shop's folder says where a toy goes (KGW's own groups, L56); a toy in another folder is
// placed by its name; what nothing places is a toy of KGW's broad group (listed under CHECK in the dry run).
// Left out: books (also activity and sticker books, "Children's Books"), the shop's mixed "Bundle" lots, video games
// (Gaming Gear World's), gift cards. UK shop: the sites' default delivery (GB), no line, no ALL UPDATES first.
import { legacyB, WORD, KC, KT, KS, KA, KH } from './lib/wave-b.mjs';

const NOT_A_TOY = whole => !/\b(?:dolls?|barbie|figures?|playsets?|plush)\b/i.test(whole);

const S = legacyB({
  key: 'wi-maqio-uk', advertiserId: 22787, retailer: 'Maqio UK', site: 'kgw', language: 'en', currency: 'GBP',
  hosts: ['maqio.com'], minPrice: 3, maxPrice: 500, maxPerSubcategory: 1200,
  not: [
    // "comics" alone is not a book here: "DC Comics" and "Marvel Comics" are toy brands (dry run of 7 Dec 2026).
    [WORD(['books?', 'annuals?', 'magazines?', 'comic books?', 'colouring pads?']), 'a book (Kids\' Gear World lists no books)'],
    // Adult costumes are never on the sites (owner's rule); Maqio also sells adult robes and dresses (dry run of 7 Dec 2026).
    // Only clothes for adults: a family game "for kids and adults" stays. "Men's" and "Women's" costumes too
    // ("Rubie's Marvel Thor Deluxe Men's Costume", second dry run of 7 Dec 2026).
    [/\b(?:adults?|men|women|ladies)'?s?\b[^|]{0,40}\b(?:costumes?|robes?|dress(?:es)?|outfits?|onesies?|wigs?)\b|\b(?:costumes?|robes?|dress(?:es)?|outfits?|onesies?)\b[^|]{0,40}\badults?\b/i, 'adult costume (never on the sites)'],
    [WORD(['bundles?', 'job lots?', 'mystery box(?:es)?']), 'a mixed lot of the shop (not one product)'],
    [WORD(['ps4', 'ps5', 'playstation', 'xbox', 'nintendo switch', 'video games?']), 'a video game (Gaming Gear World\'s)']
  ],
  pathPlaces: [
    [/^action figure playsets?$|^doll playsets?$|^playsets?$/i, KT, 'Dolls, Playsets & Toy Figures'],
    [/^action figures?$|^figures?$|^collectible figures?$/i, KT, 'Action & Toy Figures'],
    [/^toy cars?$|^die-?cast|^vehicles?$|^toy vehicles?$/i, KT, 'Toy Cars'],
    [/^construction (?:sets?|toys?)$|^building (?:sets?|toys?|blocks?)$/i, KT, 'Construction Set Toys'],
    [/^dolls?$|^fashion dolls?$/i, KT, 'Dolls'],
    [/^plush(?:ies|ie)?$|^soft toys?$|^cuddly toys?$/i, KT, 'Stuffed Animals & Cuddly Toys'],
    [/^card games?$|^trading cards?$/i, KT, 'Card Games'],
    [/^board games?$|^family games?$/i, KT, 'Board Games'],
    [/^(?:jigsaw )?puzzles?$|^jigsaws?$/i, KT, 'Jigsaw Puzzles'],
    [/^remote control|^rc\b/i, KT, 'Remote Control Cars & Lorries'],
    [/^arts? (?:&|and) crafts?$|^craft/i, KT, 'Arts & Crafts'],
    [/^model kits?$/i, KT, 'Model Kits'],
    [/^(?:toy )?trains?(?: sets?)?$/i, KT, 'Toy Trains & Train Sets'],
    [/^slime|^play ?dough|^putty/i, KT, 'Play Dough & Putty'],
    [/^blasters?$|^nerf/i, KT, 'Toy Weapons & Gadgets'],
    [/^educational toys?$|^learning toys?$|^stem\b/i, KT, 'Educational Toys']
  ],
  places: [
    // Clothes first only where no doll or figure is named ("Barbie Pyjama Party Playset" is a toy).
    [KC, 'Nightwear & Loungewear', WORD(['pyjamas?', 'pajamas?', 'onesies?', 'dressing gowns?']), NOT_A_TOY],
    [KS, 'Slippers', WORD(['slippers?']), NOT_A_TOY],
    [KC, 'Socks', WORD(['socks']), NOT_A_TOY],
    [KC, 'Clothing', WORD(['t-shirts?', 'hoodies?', 'sweatshirts?']), NOT_A_TOY],
    [KT, 'Construction Set Toys', WORD(['lego', 'duplo', 'mega bloks', 'mega construx', 'building sets?', 'building toys?', 'building blocks?', 'bricks', 'construction sets?'])],
    [KT, 'Jigsaw Puzzles', WORD(['jigsaws?', 'puzzles?'])],
    [KT, 'Card Games', WORD(['card games?', 'trading cards?', 'booster packs?', 'booster box(?:es)?', 'uno'])],
    [KT, 'Board Games', WORD(['board games?', 'family games?'])],
    [KT, 'Remote Control Cars & Lorries', WORD(['remote control', 'rc', 'r/c'])],
    [KT, 'Toy Weapons & Gadgets', WORD(['nerf', 'blasters?', 'water guns?'])],
    [KT, 'Stuffed Animals & Cuddly Toys', WORD(['plush', 'plushies', 'plushie', 'soft toys?', 'cuddly', 'teddy', 'teddies', 'squishmallows?'])],
    [KT, 'Dolls, Playsets & Toy Figures', WORD(['playsets?', 'play sets?'])],
    [KT, 'Dolls', WORD(['dolls?', 'barbie'])],
    [KT, 'Action & Toy Figures', WORD(['action figures?', 'figures?', 'figurines?'])],
    [KT, 'Toy Trains & Train Sets', WORD(['train sets?', 'trains?'])],
    [KT, 'Toy Cars', WORD(['die-?cast', 'diecast', 'hot wheels', 'matchbox', 'cars?', 'vehicles?', 'trucks?', 'monster trucks?'])],
    [KT, 'Play Dough & Putty', WORD(['slime', 'play-?doh', 'play dough', 'putty'])],
    [KT, 'Arts & Crafts', WORD(['craft kits?', 'crafts?', 'colouring', 'painting sets?', 'sticker sets?'])],
    [KT, 'Model Kits', WORD(['model kits?'])],
    [KC, 'Clothing', WORD(['costumes?', 'dress up', 'fancy dress'])],
    [KA, 'Bags & Backpacks', WORD(['backpacks?', 'rucksacks?', 'lunch bags?', 'school bags?'])],
    // Not toys, under toy folders of the shop (dry run of 7 Dec 2026): furniture and storage, hair brushes, snack boxes.
    [KH, 'Bedroom & Home', WORD(['bookshelf', 'bookshelves', 'bookcases?', 'storage (?:box(?:es)?|units?|bins?)', 'cable tidy', 'toy boxes?'])],
    [KA, 'Accessories', WORD(['hair ?brush(?:es)?', 'snack box(?:es)?', 'lunch box(?:es)?', 'pencil cases?', 'water bottles?'])]
  ],
  fallback: [KT, 'Toys & Games']
});
export const RULES = S.RULES; export const field = S.field; export const productKey = S.productKey;
export const rowInfo = S.rowInfo; export const displayName = S.displayName; export const displayBrand = S.displayBrand; export const classify = S.classify;
