// What the app tells the Hub and the sites about itself (version 1.0.2), the delivery country the person chose,
// and what the app never shows. No React or native code here, so it can be tested with plain Node.

/** Mega Stores opens in the phone's own browser, never inside the app (owner's decision «Α», 25/11/2026). */
export const MEGA_STORES_URL = 'https://megastoresgearworld.com/';

/**
 * Mega Stores has a page per country (Manager 25/11/2026: /de/ /at/ /nl/ /be/ /us/ /pl/; /gr/ exists too). The app
 * opens Greece, Germany, the Netherlands, Poland and the United States at their own page (all opened 25-28/11/2026),
 * and Cyprus at the Greek page, as it has none of its own (owner, 28/11/2026: «ΕΓΚΡΙΝΩ ΚΑΡΤΑ MEGA STORES ΚΑΙ
 * ΕΛΛΑΔΑ», Germany, Netherlands, Cyprus, Poland, USA). The United Kingdom has no page of its own (/uk/ and /gb/ do not
 * exist): the main page shows UK visitors the UK stores (owner's screenshot from the UK, 28/11/2026: 9 stores), so the
 * UK opens the main page and has the card too (owner, 28/11/2026).
 */
const MEGA_STORES_PAGES: Record<string, string> = { GB: '', GR: 'gr/', CY: 'gr/', DE: 'de/', NL: 'nl/', PL: 'pl/', US: 'us/' };

const megaCode = (country: string, phoneRegion?: string | null) => (country || phoneRegion || '').trim().toUpperCase();

/** The chosen delivery country decides; on "Automatic", the country set on the phone. Always opens in the browser. */
export function megaStoresUrl(country: string, phoneRegion?: string | null): string {
  return MEGA_STORES_URL + (MEGA_STORES_PAGES[megaCode(country, phoneRegion)] ?? '');
}

/**
 * The Mega Stores card on Home shows only where Mega Stores has stores for the person's country: elsewhere its main
 * page says "No store of Mega Stores is listed for your country yet" (checked 25/11/2026).
 */
export function hasMegaStoresPage(country: string, phoneRegion?: string | null): boolean {
  return Object.prototype.hasOwnProperty.call(MEGA_STORES_PAGES, megaCode(country, phoneRegion));
}

/**
 * The stores that pass by on the Mega Stores card, like the Hub's banner (owner, 28/11/2026). These are the stores of
 * each country's Mega Stores page on 28/11/2026 (the UK: the owner's screenshot of the main page from the UK); Cyprus
 * has the Greek page. The Hub can send newer lists in app-config.json ("mega_stores"), without a new app version.
 * Amazon and the 5 big Linkwise retailers are never shown, here too (decision «Α», lessons L226): see megaStoreNames.
 * Since 10/12/2026 the UK card also shows the names "Amazon" and "eBay" as text (CARD_NAME_ONLY); Mega Stores has both
 * (megastoresgearworld.com/stores/ebay/ live on 10/12/2026).
 */
const MEGA_STORES_GR = ['Κωτσόβολος', 'Public', 'Sephora', 'e-shop.gr', 'ΑΒ Βασιλόπουλος', 'Kouzinika GR', 'Katoikein GR',
  'Minipini GR', 'XXXL Leo GR', 'CasualShoes GR', 'Parex GR', 'Tsakiris Mallas GR'];
const MEGA_STORE_NAMES: Record<string, string[]> = {
  GB: ['Amazon UK', 'eBay', 'AliExpress UK', 'Joybuy', 'Tooled Up', 'My Tool Shed', 'PCHUB.UK', 'GS Workwear', 'Back to the Office', 'DHgate'],
  GR: MEGA_STORES_GR,
  CY: MEGA_STORES_GR,
  DE: ['Westwing DE', 'La Redoute DE', 'Reidl', 'Uhrcenter', 'HOME-TEX', 'Invicta Stores'],
  NL: ['HOME-TEX', 'Invicta Stores', 'refurbed NL', 'Westwing NL', 'La Redoute NL', 'VEVOR', 'Dille Kamille NL', 'Autobandenmarkt.nl'],
  PL: ['HOME-TEX', 'Invicta Stores', 'AliExpress PL'],
  US: ['TEMU', 'Tameson', 'eCosmetics', 'Diecast Models Wholesale', 'Garvee', 'Jeulia', 'FragranceShop.com', 'Aosom',
    'Fragrance Outlet', 'Perfumania', 'Dream Pairs']
};

/** The countries the app is published in (Google Play and App Store, 23/11/2026). */
export const DELIVERY_COUNTRIES = ['GB', 'GR', 'CY', 'PL', 'US', 'DE'] as const;
export type Country = (typeof DELIVERY_COUNTRIES)[number];

/** Each country in its own language, the way the language list shows each language. */
export const COUNTRY_NAMES: Record<Country, string> = {
  GB: 'United Kingdom', GR: 'Ελλάδα', CY: 'Κύπρος', PL: 'Polska', US: 'United States', DE: 'Deutschland'
};

/**
 * iPhone 1.0.7 (owner 21/12/2026: open the app step by step to more countries): the iPhone has the countries the app has
 * on Google Play, the United Kingdom, Greece, Cyprus, Poland, the United States and Germany, chosen in Settings, never
 * "automatic" by where the phone is. The first default is the phone's region when it is one of them, else the United
 * Kingdom, and it is stored. Android keeps "automatic" too. (1.0.4–1.0.6: the United Kingdom or Greece only, 10/12/2026.)
 */
export const IOS_DELIVERY_COUNTRIES: readonly Country[] = ['GB', 'GR', 'CY', 'PL', 'US', 'DE'];

export function iosDeliveryCountry(stored: unknown, region?: string | null): Country {
  const ok = (c: unknown): c is Country => typeof c === 'string' && (IOS_DELIVERY_COUNTRIES as readonly string[]).includes(c);
  if (ok(stored)) return stored;
  const r = (region ?? '').trim().toUpperCase();
  return ok(r) ? r : 'GB';
}

export function isCountry(v: unknown): v is Country {
  return typeof v === 'string' && (DELIVERY_COUNTRIES as readonly string[]).includes(v);
}

/**
 * Amazon is never shown or linked inside the app: the app is not declared at Amazon Associates, only
 * megastoresgearworld.com is (owner's decision «Α», 25/11/2026). Checked on the retailer and on every link.
 */
const AMAZON = /amazon|amzn\./i;

/**
 * eBay is never shown or linked inside the app either: only megastoresgearworld.com is declared at the eBay Partner
 * Network, and the app needs eBay's own approval (Special Business Models; owner 10/12/2026). Retailer name and links.
 */
const EBAY = /(?:^|[^a-z])e-?bay(?:[^a-z]|$)/i;
const EBAY_URL = /\/\/(?:[a-z0-9-]+\.)*ebay\.[a-z.]+(?:[/:?#]|$)/i;

/**
 * The only exception, the Mega Stores card (owner 10/12/2026, «ΕΓΚΡΙΝΩ ΟΝΟΜΑΤΑ AMAZON ΚΑΙ EBAY ΣΤΗΝ ΚΑΡΤΑ MEGA STORES»):
 * on the UK card these names pass by with the other stores, as text only, no logo; a tap opens megastoresgearworld.com
 * in the browser like every name on the card. Nothing else changes: no product, price, link or search from them in the
 * app (isShown stays false). A name shows only when the country's Mega Stores list has it, and the Hub can take one
 * off with its hidden list (for example eBay, if eBay does not approve the app).
 */
const CARD_NAME_ONLY: Record<string, readonly string[]> = { GB: ['Amazon', 'eBay'] };

/**
 * The 5 big Linkwise retailers stay out of the app, never shown and never compared (lessons L226, 25/11/2026). The
 * other Linkwise retailers of the 13 sites may show in Greece and Cyprus (Linkwise approved the app, 25/11/2026).
 * Names are compared whole (after a " GR" ending), so "Public Desire" is not "Public".
 */
const NEVER_RETAILERS = new Set([
  'kotsovolos', 'κωτσόβολος', 'κωτσοβολος', 'public', 'sephora', 'e-shop', 'e-shop.gr', 'eshop',
  'ab', 'αβ', 'ab vassilopoulos', 'ab vasilopoulos', 'ab βασιλόπουλος', 'αβ βασιλόπουλος'
]);
const NEVER_HOSTS = /\/\/(?:www\.)?(?:kotsovolos|public|sephora|e-shop|ab)\.gr(?:[/:?#]|$)/i;

type State = { version: string; android: boolean; country: Country | ''; hidden: Set<string> };
const state: State = { version: '', android: false, country: '', hidden: new Set() };

export function setClientVersion(version: string): void {
  state.version = /^[0-9][0-9A-Za-z.+-]{0,30}$/.test(version) ? version : '';
}

/** 'android' or 'ios' (react-native's Platform.OS), set once at start. */
export function setClientPlatform(os: string): void {
  state.android = os === 'android';
}

/** '' means automatic: the Hub and the sites use the country the phone is in, as before 1.0.2. */
export function setDeliveryCountry(code: unknown): void {
  state.country = isCountry(code) ? code : '';
}

export function deliveryCountry(): Country | '' {
  return state.country;
}

/**
 * Sent with every request, so the Hub and the sites can tell the app apart from a browser. Android also names itself
 * "GearWorld/<version> Android" (21/12/2026, L339): the sites' Cloudflare country check lets /api/products through for
 * a User-Agent that starts with "GearWorld/", as the iPhone's own "GearWorld/<build> CFNetwork" does; Android's default
 * was "okhttp/4.9.2", which many bots use too.
 */
export function clientHeaders(): Record<string, string> {
  const h: Record<string, string> = { 'X-GW-Client': `gear-world-app/${state.version || '0'}` };
  if (state.android) h['User-Agent'] = `GearWorld/${state.version || '0'} Android`;
  return h;
}

const norm = (s: string) => s.trim().toLowerCase();
const baseName = (s: string) => norm(s).replace(/\s+gr$/, '');

/**
 * The iPhone (version 1.0.4, after Apple's guideline 5.6 review of 7/12/2026) reads no file from our server that changes
 * what it shows: the retailers it does not show are fixed in the build (the Hub's app-config.json list on 8/12/2026)
 * and the Mega Stores card uses the app's own lists. Any change there comes in a new build that Apple reviews.
 */
export const IOS_HIDDEN_RETAILERS: readonly string[] = ['bol.com'];

export function setHiddenRetailers(names: readonly string[]): void {
  state.hidden = new Set(names.map(norm).filter(Boolean));
}

/** false for Amazon, eBay, the 5 big Linkwise retailers and any retailer the Hub asks the app to hide (app-config.json). */
export function isShown(p: { retailer: string; productUrl?: string; outUrl?: string }): boolean {
  const urls = [p.productUrl ?? '', p.outUrl ?? ''];
  if (AMAZON.test(p.retailer) || urls.some(u => AMAZON.test(u))) return false;
  if (EBAY.test(p.retailer) || urls.some(u => EBAY_URL.test(u))) return false;
  if (NEVER_RETAILERS.has(baseName(p.retailer)) || urls.some(u => NEVER_HOSTS.test(u))) return false;
  return !state.hidden.has(norm(p.retailer));
}

/** The Mega Stores lists the Hub sends, by country code ("GB", "GR"...). */
export type MegaStoresMap = Record<string, string[]>;

export type AppConfig = { hiddenRetailers: string[]; megaStores: MegaStoresMap };

/** "Westwing DE" reads "Westwing" on the card: the country is already the person's own. */
const megaName = (s: string) => s.trim().replace(/\s+(?:GR|CY|UK|GB|DE|NL|PL|US)$/, '');

/**
 * The stores that pass by on the Mega Stores card for the person's country: the Hub's newest list when it sent one,
 * else the app's own. Never the 5 big Linkwise retailers or a retailer the Hub hides (same rule as products); Amazon and
 * eBay only as names on the UK card (CARD_NAME_ONLY).
 */
export function megaStoreNames(country: string, phoneRegion?: string | null, live?: MegaStoresMap | null): string[] {
  const code = megaCode(country, phoneRegion);
  if (!hasMegaStoresPage(country, phoneRegion)) return [];
  const own = (k: string) => (live && Object.prototype.hasOwnProperty.call(live, k) ? live[k] : undefined);
  const list = own(code) ?? (code === 'CY' ? own('GR') : undefined) ?? MEGA_STORE_NAMES[code] ?? [];
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of list) {
    const name = megaName(raw);
    const key = norm(name);
    if (!key || seen.has(key)) continue;
    const nameOnly = (CARD_NAME_ONLY[code] ?? []).find(n => norm(n) === key);
    if (nameOnly) {
      if ([...state.hidden].some(h => h.replace(/\s+(?:gr|cy|uk|gb|de|nl|pl|us)$/, '') === key)) continue;
      seen.add(key);
      names.push(nameOnly);
      continue;
    }
    if (!isShown({ retailer: raw }) || !isShown({ retailer: name })) continue;
    seen.add(key);
    names.push(name);
  }
  return names.slice(0, 30);
}

/**
 * The Hub's file for the app (gearworldhub.com/app-config.json): what the app hides, without a new app version.
 * Anything that is not a list of short names is ignored; a missing or broken file hides nothing extra.
 */
export function parseAppConfig(data: unknown): AppConfig {
  const raw = (data as { hidden_retailers?: unknown } | null)?.hidden_retailers;
  const hiddenRetailers = Array.isArray(raw)
    ? raw.filter((x): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= 80).slice(0, 500)
    : [];
  return { hiddenRetailers, megaStores: parseMegaStores((data as { mega_stores?: unknown } | null)?.mega_stores) };
}

/** "mega_stores": {"GB": ["Joybuy", ...], ...}. Only two-letter countries with lists of short names are kept. */
function parseMegaStores(raw: unknown): MegaStoresMap {
  const out: MegaStoresMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 60)) {
    const code = k.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code) || !Array.isArray(v)) continue;
    out[code] = v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= 60).slice(0, 60);
  }
  return out;
}
