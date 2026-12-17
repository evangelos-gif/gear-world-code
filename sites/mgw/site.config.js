// Men's Gear World - everything that is specific to this site lives here.
// The shared engine in src/ must never contain a site name, domain or colour.

import { promosFor, AWIN_PUBLISHER_ID } from '../../promos/promos.js';
import { networkFor } from '../../promos/network.js';
// bol.com (NL and BE only, Dutch names, lessons L204): sites/_shared/bol.js.
import { bolDelivery, BOL_SITES } from '../_shared/bol.js';
import { waveDelivery } from '../_shared/wave-a.js';
import { LINKWISE_GR } from './linkwise-gr.js';

const BOL = bolDelivery(BOL_SITES.mgw);
// Priority A of «Λείπουν 25-11» (lessons L234): ../_shared/wave-a.js.
const WAVE_A = waveDelivery('mgw');

export default {
  code: 'MGW',
  name: "Men's Gear World",
  shortName: "Men's Gear World",
  domain: 'mensgearworld.com',
  lang: 'en-GB',
  locale: 'en-GB',
  currency: 'GBP',
  assetVersion: '2026-12-17-mgw-appstore-1',
  promos: promosFor('MGW'),
  awinPublisherId: AWIN_PUBLISHER_ID,
  storagePrefix: 'mgw',
  // The index allowlist (chat 1, 11 Dec 2026, src/lib/seo-index.js): with a filled seo_index table in the D1 only the
  // products on it are indexed and in the sitemaps, and category pages after page 5 are noindex. Without the table, or
  // with it empty, every page is as before. false = off on this site (a deploy); emptying the table = off without one.
  seoIndex: true,

  // The site keeps the database it already has (lessons L28); the Hub import router keeps writing to it.
  // The old site had no category pages (categories were buttons on the home page), so these addresses are new.
  database: {
    layout: 'legacy',
    categories: {
      clothing: ['Clothing'],
      watches: ['Watches'],
      jewellery: ["Men's Jewellery"],
      shoes: ['Shoes'],
      'everyday-carry': ['Everyday Carry / EDC'],
      'bags-accessories': ['Bags & Accessories'],
      'grooming-fragrances': ['Grooming & Fragrances']
    },
    // The same shop comes in under two names from two feeds; shown once, with its usual name.
    retailerNames: {
      'Watch Enclave Affiliate Programme': 'Watch Enclave',
      'Joybuy UK': 'Joybuy',
      'Opulensi Perfumes Lattafa Sapil Anfar': 'Opulensi Perfumes'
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
  // Country codes: src/lib/delivery.js. All the retailers here are UK shops except Wavytalk:
  // wavytalk.com sells in US dollars and ships within the United States; only a few products go abroad
  // (wavytalk.com/policies/shipping-policy, 25 Oct 2026).
  // US: shops whose shipping page (read 13-14 Nov 2026, L62) ships within the United States only; the US view (L141).
  // Ireland: Bazta IE and Plusshop IE (ie.bazta.com, ie.plusshop.com, read 14 Nov 2026: "only delivered to addresses in
  // Ireland"; round 2c, L144).
  // Uhrcenter (uhrcenter.de ships to the UK, the EU and more, not the US; read 14 Nov 2026): its names are German, so only
  // where German is spoken (round 2c, L144).
  // Invicta Stores (invictastores.eu, Daisycon, euros; "Delivery Time" read 15 Nov 2026): most of Europe, not Spain,
  // Portugal or the US. It ships to the UK too, but says it is "not responsible for any customs duties or taxes" outside
  // the EU, so a UK buyer could pay import VAT and duty on delivery: not in the UK view (round 3, L147).
  // AliExpress PL (Awin 12044, pl.aliexpress.com, Polish names, prices in zloty): Poland only, so only the Poland view
  // shows it (owner, 15 Nov 2026, lessons L157); its prices get "≈ £…" (foreignCurrencies PLN).
  // Uhrcenter's feed is in German: only visitors from the German-speaking countries it delivers to see it (lessons L165).
  deliversTo: { default: ['GB'], retailers: { 'Optica Bassol': ['GB', 'IE'], 'AliExpress PL': ['PL'], 'Bazta IE': ['IE'], 'Plusshop IE': ['IE'], Uhrcenter: ['DE', 'AT', 'CH', 'LI', 'LU'], Wavytalk: ['US'], Jeulia: ['US'], 'Dream Pairs': ['US'], Maceoo: ['US'],
    'Invicta Stores': ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'RO', 'SE', 'SI', 'SK', 'CH', 'NO', 'IS'],
    // Mass import round 2 (15 Nov 2026, lessons L164): TEMU's US feed only to the US, in dollars ("≈ £…" needs USD).
    TEMU: ['US'],
    // Wave 3 (approvals file of chat 7, 16 Nov 2026, lessons L171): the US shops only to the US.
    'FragranceShop.com': ['US'], Perfumania: ['US'], 'Fragrance Outlet': ['US'], eCosmetics: ['US'],
    Buycoolshirts: ['US'], eFootwear: ['US'], Menseventwear: ['US'], 'NORTIV 8': ['US'], Incerunmen: ['US'],
    'TSAR BOMBA': ['US'], Chamaripa: ['US'], COOFANDY: ['US'],
    // Linkwise (Greece and Cyprus, lessons L199): ./linkwise-gr.js.
    ...LINKWISE_GR.retailers, ...BOL.retailers, ...WAVE_A.retailers }, languages: { Uhrcenter: 'de', ...LINKWISE_GR.languages, ...BOL.languages, ...WAVE_A.languages } },
  foreignCurrencies: ['USD', 'PLN'],
  displayCurrencies: ['GBP', 'EUR', 'PLN', 'ALL', 'RON', 'RUB'],
  cart: { name: 'Saved list', maxItems: 30 },
  voiceSearch: true,

  // Gear World family look in black and gold, like the Men's Gear World logo.
  themeColor: '#0b0b0d',
  cssColorMap: {
    '#0a1222': '#0b0b0d',
    '#060b16': '#060607',
    '#0f1b30': '#151518',
    '#14243f': '#1c1c21',
    '#22344f': '#2e2c28',
    '#e8edf5': '#f1eee8',
    '#a9b6c8': '#bdb6a8',
    '#6cc8ff': '#f0d9a0',
    '#f3f5f8': '#f6f4ef',
    '#dde3ea': '#e4dfd4',
    '#111a28': '#16140f',
    '#4b5666': '#5a554b',
    '#1747d1': '#8a6417',
    '#0d1e3b': '#17140c',
    '#10284d': '#2a2210',
    '#050912': '#050505',
    '#dbe3ee': '#e8e2d6',
    '#c9d3e0': '#d6cfc2',
    '#c3cdda': '#cfc8ba',
    '#b6c2d2': '#c4bcac',
    'rgba(6, 11, 22,': 'rgba(6, 6, 7,',
    'rgba(10, 18, 34,': 'rgba(11, 11, 13,'
  },
  brandAccent: 'Gear World',
  heroEyebrow: 'Independent price comparison for men',
  // Hero and category photos: the site's own images (docs/IMAGE-CREDITS.md).
  heroImage: { src: 'img/hero-1672.webp', small: 'img/hero-960.webp', width: 1672, height: 941 },
  categoryImages: true,

  homeTitle: "Men's Gear World | Compare Men's Clothing, Watches, Jewellery & Grooming",
  homeDescription:
    "Compare prices on men's clothing, watches, jewellery, shoes, grooming and everyday carry across retailers. Independent price comparison: find the product, then buy direct.",
  heroTitle: "Compare men's gear prices in one place",
  heroText: 'Clothing, watches, jewellery, shoes, grooming and everyday carry in one place. Find the product, then buy direct from the retailer.',
  searchPlaceholder: 'Search watches, jackets, rings...',
  topic: "men's gear",
  topicTitle: "Men's Gear",
  topicLong: "men's",

  contactEmail: 'contact@mensgearworld.com',
  operatorName: 'Gear World',
  turnstileSiteKey: '',
  cloudflareAnalyticsToken: '',

  hub: { name: 'Gear World Hub', url: 'https://gearworldhub.com/', tagline: 'One Hub. Every Gear World.' },
  // The other 12 Gear World sites, from the one shared list (promos/network.js, lessons L99).
  network: networkFor('MGW'),

  categories: [
    {
      slug: 'clothing', name: 'Clothing', nav: 'Clothing', short: 'clothing', icon: 'home',
      intro: 'T-shirts, hoodies, shirts, trousers, jackets and socks, from streetwear to workwear. Compare prices across retailers before you buy.',
      description: "Compare prices on men's T-shirts, hoodies, shirts, trousers, jackets and socks across retailers."
    },
    {
      slug: 'watches', name: 'Watches', nav: 'Watches', short: 'watches', icon: 'watch',
      intro: 'Chronographs, dress watches, sports watches and smartwatches. See the price at each retailer before you choose.',
      description: "Compare men's watch prices: chronographs, dress watches, sports watches and smartwatches across retailers."
    },
    {
      slug: 'jewellery', name: "Men's Jewellery", nav: 'Jewellery', short: 'jewellery', icon: 'home',
      intro: 'Rings, wedding bands, chains, bracelets and necklaces in gold, silver and steel.',
      description: "Compare prices on men's rings, wedding bands, chains, bracelets and necklaces across retailers."
    },
    {
      slug: 'shoes', name: 'Shoes', nav: 'Shoes', short: 'shoes', icon: 'home',
      intro: 'Trainers, running shoes, boots and slippers.',
      description: "Compare prices on men's trainers, running shoes, boots and slippers across retailers."
    },
    {
      slug: 'everyday-carry', name: 'Everyday Carry / EDC', nav: 'EDC', short: 'everyday carry', icon: 'plug',
      intro: 'Torches, multi-tools, wallets and pocket gear for every day.',
      description: 'Compare prices on EDC torches, multi-tools, wallets and pocket gear across retailers.'
    },
    {
      slug: 'bags-accessories', name: 'Bags & Accessories', nav: 'Bags', short: 'bags and accessories', icon: 'home',
      intro: 'Bags, wallets, sunglasses, belts and other accessories.',
      description: "Compare prices on men's bags, wallets, sunglasses and belts across retailers."
    },
    {
      slug: 'grooming-fragrances', name: 'Grooming & Fragrances', nav: 'Grooming', short: 'grooming and fragrances', icon: 'home',
      intro: 'Shavers, trimmers, aftershave, perfume and perfume oils.',
      description: "Compare prices on men's shavers, trimmers, aftershave and perfume across retailers."
    },
    {
      slug: 'gifts-for-him', name: 'Gifts for Him', nav: 'Gifts', short: 'gifts', icon: 'home',
      intro: 'Gift ideas from £15 to £150: watches, jewellery, fragrances, everyday carry and bags, plus gift sets. Compare prices across retailers before you buy.',
      description: "Gift ideas for him from £15 to £150: men's watches, jewellery, fragrances, everyday carry, bags and gift sets, with prices across retailers.",
      // A collection: products from these categories in this price range, plus anything named "gift".
      collection: { from: ['watches', 'jewellery', 'grooming-fragrances', 'everyday-carry', 'bags-accessories'], minPrice: 15, maxPrice: 150, words: ['gift'] }
    }
  ],

  // Words that must never appear on this site's pages outside the network links block (lessons L01).
  foreignMarkers: [
    'KGW', 'HGW', 'TGW', 'GGW', 'WGW', 'CGW',
    'Home Gear', 'Garden Gear', 'Technology Gear', 'Tech Gear', 'Kids Gear', "Kids' Gear", 'Construction Gear',
    "Women's Gear", 'trade or profession'
  ]
};
