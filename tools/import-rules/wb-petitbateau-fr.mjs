// Import rules for Petit Bateau FR (Daisycon programme 23319 "Petit Bateau (EU)", petit-bateau.fr, euros) on Kids' Gear
// World — Priority B of «Λείπουν 28-11» (row 218), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026 (the French
// feed): 10,760 rows (one per size) of children's and baby clothes with French names and Google's French folders
// ("Hauts", "Pyjamas", "Robes", "Bodies bébés"); the shop's page path says for whom ("fille", "bebe-garcon",
// "naissance", "femme"). Kids' Gear World keeps the children's and baby clothes; the women's ("femme") stay out. KGW's
// clothes are one group, "Clothing" (with Socks and Nightwear & Loungewear apart, lib/bol-nl.mjs SITE_NAMES); hats,
// gloves and scarves go to Accessories. Shown only in France, in French (sites/_shared/wave-c.js).
import { legacyB, BEGIN, WORD, KIDS, KC, KS, KA } from './lib/wave-b.mjs';

const S = legacyB({
  key: 'wb-petitbateau-fr', network: 'daisycon', advertiserId: 23319, retailer: 'Petit Bateau FR', site: 'kgw', language: 'fr',
  shopUrl: 'https://www.petit-bateau.fr/', minPrice: 5, maxPrice: 400, maxPerSubcategory: 400,
  cut: [/\s*[-–]\s*taille\s+.*$/iu],
  notUrl: [[/^https?:\/\/[^/]+\/(?:femme|homme)\//i, "a women's or men's product (Kids' Gear World lists children's clothes)"]],
  not: [[BEGIN(['soutien-gorge', 'soutiens-gorge']), "a women's product (Kids' Gear World lists children's clothes)"],
    [WORD(['femme', 'homme', 'adulte']), "a women's or men's product (Kids' Gear World lists children's clothes)"]],
  folderFirst: true,
  places: [
    [KC, 'Nightwear & Loungewear', BEGIN(['pyjama', 'chemises de nuit', 'chemise de nuit', 'gigoteuse', "nids d'ange", "nid d'ange", 'vêtements de nuit', 'dors-bien', 'grenouillère'])],
    [KC, 'Socks', BEGIN(['chaussette', 'collant', 'mi-bas'])],
    [KS, 'Shoes', BEGIN(['chaussure', 'chaussons', 'sandale', 'bottes'])],
    [KA, 'Accessories', BEGIN(['chapeau', 'articles de chapellerie', 'bonnet', 'gants et moufles', 'écharpe', 'bandeau', "accessoires d'habillement", 'casquette', 'bob '])],
    [KC, 'Clothing', BEGIN(['hauts', 'robes', 'bodies', 'sous-vêtement', 'bas pour bébés', 'manteaux', 'combinaisons', 'vêtements pour bébés', 'shorts', 'jupes',
      'ensembles', 'maillots de bain', 'vêtements de bain', 'vêtements'])],
    ...KIDS.fr
  ]
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
