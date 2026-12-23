// «Άρθρα & οδηγοί» / "Articles & guides" on Home (owner 23/12/2026, «Α τώρα, Γ στην 1.0.9»): one bar that opens the
// blog in the phone's browser (gearworldhub.com/blog/, or gearworld.gr/blog/ for Greece and Cyprus). In the 12 languages
// of the app. Never a price, never that Gear World sells anything, never "buy now", "cart", "SALE" or "-N%" (L107);
// in Greek «ιστοσελίδες», never «sites» or «κόσμοι» (L336).
export const BLOG_KEYS = ['blogTitle', 'blogBarText'] as const;

export type BlogKey = (typeof BLOG_KEYS)[number];

export const BLOG_STRINGS: Record<string, Record<BlogKey, string>> = {
  'en-GB': { blogTitle: 'Articles & guides', blogBarText: 'Buying guides, seasonal tips and our own price figures.' },
  'el-GR': { blogTitle: 'Άρθρα & οδηγοί', blogBarText: 'Οδηγοί αγοράς, συμβουλές της εποχής και τα δικά μας στοιχεία τιμών.' },
  'de-DE': { blogTitle: 'Artikel & Ratgeber', blogBarText: 'Kaufratgeber, Tipps zur Saison und unsere eigenen Preisdaten.' },
  'fr-FR': { blogTitle: 'Articles et guides', blogBarText: "Guides d'achat, conseils de saison et nos propres relevés de prix." },
  'it-IT': { blogTitle: 'Articoli e guide', blogBarText: "Guide all'acquisto, consigli di stagione e i nostri dati sui prezzi." },
  'es-ES': { blogTitle: 'Artículos y guías', blogBarText: 'Guías de compra, consejos de temporada y nuestros propios datos de precios.' },
  'pt-PT': { blogTitle: 'Artigos e guias', blogBarText: 'Guias de compra, dicas da época e os nossos próprios registos de preços.' },
  'nl-NL': { blogTitle: 'Artikelen en gidsen', blogBarText: 'Koopgidsen, tips voor het seizoen en onze eigen prijsgegevens.' },
  'sq-AL': { blogTitle: 'Artikuj dhe udhëzues', blogBarText: 'Udhëzues blerjeje, këshilla sezonale dhe të dhënat tona për çmimet.' },
  'ro-RO': { blogTitle: 'Articole și ghiduri', blogBarText: 'Ghiduri de cumpărare, sfaturi de sezon și propriile noastre date despre prețuri.' },
  'ru-RU': { blogTitle: 'Статьи и гиды', blogBarText: 'Гиды по покупкам, сезонные советы и наши собственные данные о ценах.' },
  'pl-PL': { blogTitle: 'Artykuły i poradniki', blogBarText: 'Poradniki zakupowe, sezonowe porady i nasze własne dane o cenach.' }
};
