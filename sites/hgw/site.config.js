// Home Gear World - everything that is specific to this site lives here.
// The shared engine in src/ must never contain a site name, domain or colour.

import { promosFor, AWIN_PUBLISHER_ID } from '../../promos/promos.js';
import { networkFor } from '../../promos/network.js';
// bol.com (NL and BE only, Dutch names, lessons L204): sites/_shared/bol.js.
import { bolDelivery, BOL_SITES } from '../_shared/bol.js';
import { waveDelivery } from '../_shared/wave-a.js';
import { LINKWISE_GR } from './linkwise-gr.js';

const BOL = bolDelivery(BOL_SITES.hgw);
// Priority A of «Λείπουν 25-11» (lessons L234): ../_shared/wave-a.js.
const WAVE_A = waveDelivery('hgw');

export default {
  code: 'HGW',
  name: 'Home Gear World',
  shortName: 'Home Gear World',
  domain: 'homegearworld.com',
  lang: 'en-GB',
  locale: 'en-GB',
  currency: 'GBP',
  assetVersion: '2026-12-17-hgw-appstore-1',
  promos: promosFor('HGW'),
  awinPublisherId: AWIN_PUBLISHER_ID,
  storagePrefix: 'hgw',
  // The index allowlist (chat 1, 11 Dec 2026, src/lib/seo-index.js): with a filled seo_index table in the D1 only the
  // products on it are indexed and in the sitemaps, and category pages after page 5 are noindex. Without the table, or
  // with it empty, every page is as before. false = off on this site (a deploy); emptying the table = off without one.
  seoIndex: true,

  // The site keeps the database it already has (lessons L28); the Hub import router keeps writing to it.
  // Product addresses stay the same as on the old site: /product/<name>-<id>/.
  database: {
    layout: 'legacy',
    categories: {
      furniture: ['Furniture'],
      'kitchen-dining': ['Kitchen & Dining'],
      'home-appliances': ['Home Appliances'],
      'bedding-bath': ['Bedding & Bath'],
      'home-decor': ['Home Decor'],
      lighting: ['Lighting'],
      'storage-organisation': ['Storage & Organisation'],
      'cleaning-laundry': ['Cleaning & Laundry'],
      'smart-home': ['Smart Home'],
      'home-office': ['Home Office']
    },
    retailerNames: {
      'Joybuy UK': 'Joybuy'
    }
  },

  // Same product (same EAN) from several retailers: one card, and a price table on its page.
  groupOffers: true,

  // Countries that see only the retailers that deliver there instead of the UK view with its bar (lessons L107); none yet.
  strictCountries: [],
  languages: [
    { code: 'en-GB', label: 'English' },
    { code: 'el-GR', label: 'Ελληνικά' },
    { code: 'de-DE', label: 'Deutsch' },
    { code: 'fr-FR', label: 'Français' },
    { code: 'it-IT', label: 'Italiano' },
    { code: 'es-ES', label: 'Español' },
    { code: 'pt-PT', label: 'Português' },
    { code: 'nl-NL', label: 'Nederlands' },
    { code: 'pl-PL', label: 'Polski' },
    { code: 'sq-AL', label: 'Shqip' },
    { code: 'ro-RO', label: 'Română' },
    { code: 'ru-RU', label: 'Русский' }
  ],
  // Where the retailers deliver (lessons L62): every product card and product page says it, so a visitor from
  // any country sees at once whether they can order. default: every retailer not named in retailers.
  // Country codes: src/lib/delivery.js. The retailers not named are UK shops.
  // Massive import round 2b (14 Nov 2026, lessons L107): European shops, each with the countries of its own shipping page (L62).
  // US: shops whose shipping page (read 13-14 Nov 2026, L62) ships within the United States only; the US view (L141).
  // Ireland: Bazta IE and Plusshop IE (ie.bazta.com, ie.plusshop.com, read 14 Nov 2026: "only delivered to addresses in
  // Ireland"; round 2c, L144).
  // HOME-TEX (home-tex.com, Daisycon, euros; "Fast delivery" read 15 Nov 2026): the 19 countries below; "We do not ship
  // to Greenland, Iceland, the UK, and the Faroe Islands"; Denmark, Norway and Sweden have shops of their own (round 3, L147).
  // AliExpress PL (Awin 12044, pl.aliexpress.com, Polish names, prices in zloty): Poland only, so only the Poland view
  // shows it (owner, 15 Nov 2026, lessons L157); its prices get "≈ £…" (foreignCurrencies PLN).
  deliversTo: { default: ['GB'], retailers: { 'AliExpress PL': ['PL'], 'Bazta IE': ['IE'], 'Plusshop IE': ['IE'], SwitchBot: ['EU'], Kincmo: ['US'], AlorAir: ['US'], 'Mosaic Weighted Blankets': ['US'],
    'HOME-TEX': ['AT', 'BE', 'BG', 'CH', 'CZ', 'DE', 'EE', 'ES', 'FI', 'FR', 'HU', 'IT', 'LT', 'LU', 'LV', 'NL', 'PL', 'RO', 'SK'],
    // Mass import round 2 (15 Nov 2026, lessons L164): US shops and TEMU's US feed only to the US (dollars, US plugs);
    // Narwal EU (euros, EU plugs) only to the EU.
    TEMU: ['US'], Imarku: ['US'], 'Super Area Rugs': ['US'], 'LOOMY Home': ['US'], Rowabi: ['US'], Airdog: ['US'], 'Narwal EU': ['EU'],
    // Daisycon Wave 3 (chat 9, 17 Nov 2026): Westwing, one shop per country, names in that country's language (L165).
    'Westwing NL': ['NL'], 'Westwing DE': ['DE'], 'Westwing FR': ['FR'], 'Westwing IT': ['IT'], 'Westwing ES': ['ES'],
    // More Daisycon home shops (chat 9, 17 Nov 2026), each in its own country and language. Baobab Collection (EU) is shown
    // only in France for now: its names are French, and Belgium and Luxembourg would each need a view of their own.
    'La Redoute NL': ['NL'], 'La Redoute DE': ['DE'], 'Dille Kamille NL': ['NL'], 'Dille Kamille FR': ['FR'], 'Miss Towels': ['NL'],
    'WoodWick NL': ['NL'], Kerstland: ['NL'], 'Baobab Collection': ['FR'],
    // Wave 3 (approvals file of chat 7, 16 Nov 2026, lessons L171): the US shops only to the US; Zepter (euros) only to the EU.
    'INSPECIAL HOME': ['US'], 'Sleep Zone': ['US'], 'Sleep and Beyond': ['US'], BlindsMagic: ['US'],
    'Dr.Prepare': ['US'], MEEDEN: ['US'], Buture: ['US'], Garvee: ['US'], GardePro: ['US'], MOVA: ['US'],
    Aosom: ['US'], Zepter: ['EU'],
    // Linkwise (Greece, lessons L199): ./linkwise-gr.js.
    ...LINKWISE_GR.retailers, ...BOL.retailers, ...WAVE_A.retailers },
    languages: { 'Westwing NL': 'nl', 'Westwing DE': 'de', 'Westwing FR': 'fr', 'Westwing IT': 'it', 'Westwing ES': 'es',
      'La Redoute NL': 'nl', 'La Redoute DE': 'de', 'Dille Kamille NL': 'nl', 'Dille Kamille FR': 'fr', 'Miss Towels': 'nl', 'WoodWick NL': 'nl',
      Kerstland: 'nl', 'Baobab Collection': 'fr', ...LINKWISE_GR.languages, ...BOL.languages, ...WAVE_A.languages } },
  foreignCurrencies: ['USD', 'PLN'],
  displayCurrencies: ['GBP', 'EUR', 'PLN', 'ALL', 'RON', 'RUB'],
  cart: { name: 'Saved list', maxItems: 30 },
  voiceSearch: true,

  // Gear World family look in midnight navy with warm gold, like the Home Gear World logo and photos.
  themeColor: '#07101d',
  cssColorMap: {
    '#0a1222': '#07101d',
    '#060b16': '#050b15',
    '#0f1b30': '#0b1f33',
    '#14243f': '#102a44',
    '#22344f': '#1d3a5c',
    '#e8edf5': '#eef2f7',
    '#a9b6c8': '#aeb9c7',
    '#6cc8ff': '#7cc0ff',
    '#f2b84b': '#d6a94c',
    '#ffd27a': '#f0cf82',
    '#1747d1': '#1667d8',
    '#0d1e3b': '#0b1f33',
    '#10284d': '#08275f',
    'rgba(6, 11, 22,': 'rgba(5, 11, 21,',
    'rgba(10, 18, 34,': 'rgba(7, 16, 29,'
  },
  brandAccent: 'Gear World',
  heroEyebrow: 'Independent price comparison for your home',
  // The old site's hero is a small banner with its logo printed on it, so the hero uses the theme only.
  // Category photos are the site's own images, without their printed titles (docs/IMAGE-CREDITS.md).
  heroImage: null,
  categoryImages: true,

  homeTitle: 'Home Gear World | Compare Furniture, Appliances, Lighting & Home Essentials',
  homeDescription:
    'Compare prices on furniture, kitchen and dining, home appliances, bedding, decor, lighting, storage, cleaning, smart home and home office across retailers. Independent price comparison: find the product, then buy direct.',
  heroTitle: 'Compare home gear prices in one place',
  heroText: 'Furniture, appliances, lighting, bedding, decor and home office in one place. Find the product, then buy direct from the retailer.',
  searchPlaceholder: 'Search sofas, lamps, air fryers...',
  topic: 'home gear',
  topicTitle: 'Home Gear',
  topicLong: 'home',

  contactEmail: 'contact@homegearworld.com',
  operatorName: 'Gear World',
  turnstileSiteKey: '',
  cloudflareAnalyticsToken: '',

  hub: { name: 'Gear World Hub', url: 'https://gearworldhub.com/', tagline: 'One Hub. Every Gear World.' },
  // The other 12 Gear World sites, from the one shared list (promos/network.js, lessons L99).
  network: networkFor('HGW'),

  categories: [
    {
      slug: 'furniture', name: 'Furniture', nav: 'Furniture', short: 'furniture', icon: 'home',
      intro: 'Sofas, chairs, tables, beds, shelving and outdoor furniture. Compare prices across retailers before you buy.',
      description: 'Compare prices on sofas, chairs, tables, beds, shelving and outdoor furniture across retailers.'
    },
    {
      slug: 'kitchen-dining', name: 'Kitchen & Dining', nav: 'Kitchen', short: 'kitchen and dining', icon: 'home',
      intro: 'Cookware, knives, tableware, glasses, kitchen storage and small kitchen helpers.',
      description: 'Compare prices on cookware, knives, tableware, glasses and kitchen storage across retailers.'
    },
    {
      slug: 'home-appliances', name: 'Home Appliances', nav: 'Appliances', short: 'home appliances', icon: 'plug',
      intro: 'Air fryers, kettles, coffee machines, vacuum cleaners, fans and heaters.',
      description: 'Compare prices on air fryers, kettles, coffee machines, vacuum cleaners, fans and heaters across retailers.'
    },
    {
      slug: 'bedding-bath', name: 'Bedding & Bath', nav: 'Bedding', short: 'bedding and bath', icon: 'home',
      intro: 'Duvets, pillows, bed linen, throws, towels and bathroom accessories.',
      description: 'Compare prices on duvets, pillows, bed linen, throws, towels and bathroom accessories across retailers.'
    },
    {
      slug: 'home-decor', name: 'Home Decor', nav: 'Decor', short: 'home decor', icon: 'home',
      intro: 'Cushions, mirrors, wall art, vases, candles, clocks and artificial plants.',
      description: 'Compare prices on cushions, mirrors, wall art, vases, candles and clocks across retailers.'
    },
    {
      slug: 'lighting', name: 'Lighting', nav: 'Lighting', short: 'lighting', icon: 'home',
      intro: 'Ceiling lights, table and floor lamps, LED strips, wall lights and outdoor lighting.',
      description: 'Compare prices on ceiling lights, table and floor lamps, LED strips and outdoor lighting across retailers.'
    },
    {
      slug: 'storage-organisation', name: 'Storage & Organisation', nav: 'Storage', short: 'storage and organisation', icon: 'home',
      intro: 'Boxes, baskets, shelves, wardrobe organisers, shoe racks and hooks.',
      description: 'Compare prices on storage boxes, baskets, shelves, wardrobe organisers and shoe racks across retailers.'
    },
    {
      slug: 'cleaning-laundry', name: 'Cleaning & Laundry', nav: 'Cleaning', short: 'cleaning and laundry', icon: 'home',
      intro: 'Mops, brushes, laundry baskets, airers, ironing boards and cleaning tools.',
      description: 'Compare prices on mops, brushes, laundry baskets, airers, ironing boards and cleaning tools across retailers.'
    },
    {
      slug: 'smart-home', name: 'Smart Home', nav: 'Smart Home', short: 'smart home gear', icon: 'plug',
      intro: 'Smart plugs, bulbs, cameras, doorbells, sensors and thermostats.',
      description: 'Compare prices on smart plugs, bulbs, cameras, doorbells, sensors and thermostats across retailers.'
    },
    {
      slug: 'home-office', name: 'Home Office', nav: 'Office', short: 'home office gear', icon: 'home',
      intro: 'Desks, office chairs, monitor stands, desk lamps, stationery and storage.',
      description: 'Compare prices on desks, office chairs, monitor stands, desk lamps, stationery and storage across retailers.'
    }
  ],

  // Words that must never appear on this site's pages outside the network links block (lessons L01).
  foreignMarkers: [
    'MGW', 'WGW', 'KGW', 'TGW', 'GGW', 'CGW',
    'Garden Gear', 'Technology Gear', 'Tech Gear', 'Kids Gear', "Kids' Gear", 'Construction Gear',
    "Men's Gear", "Women's Gear", 'trade or profession'
  ]
};
