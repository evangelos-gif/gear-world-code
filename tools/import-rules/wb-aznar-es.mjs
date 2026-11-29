// Import rules for Colchones Aznar ES (Daisycon programme 21353 "Colchones Aznar (INT)", colchonesaznar.com, euros) on Home
// Gear World — Priority B of «Λείπουν 28-11» (row 188), chat 3, 29 Nov 2026 (lessons L248). Feed of 28 Nov 2026 (the
// Spanish feed): 4,470 rows of a Spanish bed shop with Spanish names and no folders ("Colchón Hr visco Boranza 3.0 Pikolin
// 30 cm firmeza extra 140x182 cm", "Canapé Abatible Arcón de madera ... 180x190 cm Bruma"): mattresses, storage bed bases
// (canapé), slatted bases (somier), headboards, toppers, pillows, sheets and duvets. The name's first words say what it is
// (o.lead): a "Funda colchón" is a mattress cover, a "Canapé colchón" a bed base. Legs, fittings and pistons stay out (spare
// parts). Shown only in Spain, in Spanish (sites/_shared/wave-c.js).
import { legacyB, BEGIN } from './lib/wave-b.mjs';

const FU = 'Furniture', BB = 'Bedding & Bath';
const S = legacyB({
  key: 'wb-aznar-es', network: 'daisycon', advertiserId: 21353, retailer: 'Colchones Aznar ES', site: 'hgw', language: 'es',
  shopUrl: 'https://colchonesaznar.com/', minPrice: 10, maxPrice: 4000, maxPerSubcategory: 400,
  lead: n => n.split(/\s+/).slice(0, 2).join(' '),
  not: [[/^(?:patas|pata|herrajes|hidráulicos|pistones|pistón|kit de|collarín|bolsa|tornillos)\b/iu, 'a spare part (legs, fittings, pistons) of a bed']],
  places: [
    [BB, 'Mattress Topper', BEGIN(['topper', 'sobrecolchón', 'sobrecolchon', 'cubre colchón', 'cubrecolchón', 'cubre colchon', 'protector', 'funda colchón', 'funda de colchón',
      'funda protectora', 'funda colchon'])],
    [BB, 'Bed Linen', BEGIN(['funda nórdica', 'funda nordica', 'funda de nórdico', 'juego de funda'])],
    [BB, 'Pillow', BEGIN(['almohada', 'funda de almohada', 'cojín', 'cojin', 'cuña', 'cuna viscoelástica'])],
    [BB, 'Bed Sheet', BEGIN(['sábana', 'sabana', 'juego de sábanas', 'juego de sabanas'])],
    [BB, 'Duvet', BEGIN(['nórdico', 'nordico', 'relleno nórdico', 'relleno', 'edredón', 'edredon'])],
    [FU, 'Headboard', BEGIN(['cabecero', 'cabezal'])],
    [FU, 'Bed Frame', BEGIN(['canapé', 'canape', 'base tapizada', 'base ', 'somier', 'gran somier', 'cama', 'arcón', 'arcon', 'litera', 'plegatin', 'conjunto'])],
    [FU, 'Mattress', BEGIN(['colchón', 'colchon', 'colchones', 'colchoneta', 'pack colchón', 'pack colchon'])],
    [FU, 'Sofa', BEGIN(['sofá', 'sofa', 'sillón', 'sillon'])],
    [FU, 'Footstool', BEGIN(['pouf', 'puf'])]
  ]
});
export const RULES = S.RULES;
export const field = S.field;
export const productKey = S.productKey;
export const rowInfo = S.rowInfo;
export const displayName = S.displayName;
export const classify = S.classify;
