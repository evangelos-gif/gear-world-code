// The Gear World app on Google Play (owner, 22 Nov 2026: "we got the app, put it on the page so people can download
// it", lessons L218) and, from L332, on the App Store too (iPhone 1.0.4, released 17 Dec 2026 in the United Kingdom and
// Greece). The official badges sit at the top of the home page, under the hero buttons, on every site on this engine,
// and in the hero of gearworldgroup.com and megastoresgearworld.com. Each badge shows only to a visitor from a country where that store has the app:
// Apple's "Download on the App Store" first (Apple's rule for a row of badges), then Google's "Get it on Google Play".
// An iPhone or an iPad never gets the Google Play badge, an Android phone never gets the App Store one. Never in a cached
// copy of a page: the engine adds the row to each answer (src/engine.js withAppBar), like the country bar.

// The app's page on Google Play. The utm_ tags show in Play Console which site brought the download.
export const APP_PLAY_URL = 'https://play.google.com/store/apps/details?id=com.gearworldhub.app';

// Where the app is published on Google Play (production 1.0.1, 22 Nov 2026: United Kingdom, Greece, Cyprus; the same
// evening the owner added Poland and the United States). A visitor
// from anywhere else would land on "not available in your country". A new country of the app: add it here.
export const APP_COUNTRIES = ['GB', 'GR', 'CY', 'PL', 'US'];

// The languages of Google's own badge files kept in assets/app/google-play-<code>.png (the official PNGs, unchanged).
// English is the default in the HTML. Albanian keeps English: Google's Albanian file still has the old Play logo, and
// the brand rules say never to use an out-of-date badge.
export const APP_BADGE_LANGS = ['el', 'de', 'it', 'es', 'fr', 'nl', 'pl', 'pt', 'ro', 'ru'];
export const APP_BADGE_FILES = ['en', ...APP_BADGE_LANGS];

// The badge file for a page language (el-GR -> el; Albanian and any other language -> en). For the pages written
// by the Worker in the visitor's language (Mega Stores); the 13 sites swap the badge in the site script.
export function appBadgeFile(lang) {
  const base = String(lang || '').toLowerCase().split('-')[0];
  return APP_BADGE_LANGS.includes(base) ? base : 'en';
}

// The texts (every dictionary has them; each badge carries its store's own words in each language).
export const APP_BAR_TEXT = 'Search all our sites from your phone.';
export const APP_BADGE_LABEL = 'Get it on Google Play';
export const APP_STORE_LABEL = 'Download on the App Store';

// The app on the App Store (lessons L332): iPhone only (not iPad, Mac or Vision Pro), released by the owner on 17 Dec 2026
// («ΕΓΚΡΙΝΩ APP STORE ΚΥΚΛΟΦΟΡΙΑ 1.0.4») in the United Kingdom and Greece. The link names the visitor's own App Store
// country: on a computer, apps.apple.com without a country can open a country where the app is not sold. A new country
// of the App Store: add it here, with its two-letter code (Apple uses the same, in lower case, in the link).
export const APP_STORE_ID = '6826229215';
export const APP_STORE_COUNTRIES = ['GB', 'GR'];
export function appStoreUrl(country) {
  const cc = String(country || '').toUpperCase();
  const store = APP_STORE_COUNTRIES.includes(cc) ? cc : APP_STORE_COUNTRIES[0];
  return `https://apps.apple.com/${store.toLowerCase()}/app/gear-world/id${APP_STORE_ID}`;
}
// Apple's own badge files (black, from Apple's marketing tools, unchanged SVG) in assets/app/app-store-<code>.svg: the same
// languages as Google's. Apple has no Albanian badge, so Albanian keeps English, as for Google. The French file is wider.
export const APP_STORE_FILES = ['en', ...APP_BADGE_LANGS];
export const APP_STORE_SIZES = { fr: [127, 40] };
export function appStoreSize(lang) {
  return APP_STORE_SIZES[appBadgeFile(lang)] || [120, 40];
}

// iPhone, iPad and iPod in the user agent. An iPad that asks for desktop pages says "Macintosh": the site script hides
// the badge there (a Mac has no touch screen, an iPad has); on the pages with no script (Group, Mega Stores) the CSS
// does, with @supports (-webkit-touch-callout: none), which only Safari on iPhone and iPad knows.
const APPLE_MOBILE = /\b(iPhone|iPad|iPod)\b/;

const ANDROID = /\bAndroid\b/;

// Which badges a visitor gets: { apple, play }. App Store: from a country of the App Store, not on Android. Google Play:
// from a country of Google Play, not on an iPhone or iPad. A computer in the UK or Greece gets both.
export function appBadges(country, userAgent) {
  const cc = String(country || '').toUpperCase();
  const ua = String(userAgent || '');
  return {
    apple: APP_STORE_COUNTRIES.includes(cc) && !ANDROID.test(ua),
    play: APP_COUNTRIES.includes(cc) && !APPLE_MOBILE.test(ua)
  };
}

export function appBarWanted(country, userAgent) {
  const b = appBadges(country, userAgent);
  return b.apple || b.play;
}

// The link of a site's badge: the app's page with the site code as utm_source.
export function appPlayUrl(code) {
  const source = `gearworld-${String(code || '').toLowerCase().replace(/[^a-z0-9-]/g, '')}`;
  return `${APP_PLAY_URL}&utm_source=${source}&utm_medium=site&utm_campaign=app_bar`;
}
