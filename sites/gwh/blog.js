// GWH-BLOG (lessons L359; owner, 23 Dec 2026: «να τα βάζει η ίδια, όχι η 4», the plan's blocks of 10:45, 10:55 and 11:00).
// The blog of the Hub (gearworldhub.com/blog/, English) and of gearworld.gr (gearworld.gr/blog/, Greek). The chat
// «Blog · Άρθρα» publishes the articles itself, without a deploy: it writes rows of the table blog_articles of the Hub's
// D1 (gear-world-registry, binding gear_world_registry; sites/gwh/migrations/0005_blog.sql), INSERT and UPDATE only, after
// the owner's phrase «ΕΓΚΡΙΝΩ ΑΡΘΡΑ BLOG <ημερομηνία>».
//
// Whoever writes a row, this code trusts none of it:
// - every text is plain text, escaped here; HTML or a script in a row shows as its letters, never as a tag;
// - the body knows three things only: an empty line starts a paragraph, a line «## …» is a subheading, a line «- …» is a
//   bullet; a link is [text](https://…) or a bare https://… address, and becomes a link ONLY to our own addresses
//   (BLOG_DOMAINS: the 13 sites, the Hub, gearworld.gr, Mega Stores, the Group), never /out/ or /go/ (a retailer link):
//   any other address stays as plain text;
// - a row shows only with status 'published' and its published_at (YYYY-MM-DD) today or earlier (London); 'draft' and
//   'hidden' answer 404; a wrong slug, language or date never shows; long texts are cut at the limits below;
// - the pages are noindex while the blog has no article, kept 5 minutes (one D1 read per page and data centre at most
//   every 5 minutes), and a busy database answers 503 «try again», never another page.
// English rows (lang 'en') are the Hub's, Greek rows (lang 'el') gearworld.gr's. A translation (translation_of = the slug
// of the English article) shows nowhere yet, in no list, page or map, gearworld.gr included (Blog · Άρθρα, 13:15): the
// translations step (Thu 24 Dec 2026) gives them gearworldhub.com/blog/<lang>/<slug>/ with hreflang.
// Owner, 23 Dec 2026 13:15 («και βγαίνουν live σήμερα», with pictures):
// - image / image_alt: a picture of ours only (a file of the Hub such as /hub-cgw.jpg, or an https address of our own
//   domains), .jpg .jpeg .png or .webp; at the top of the article, in the list, in og:image and in the schema;
// - a line [[product:cgw-119212]] on its own: a card of that product, read live from its site as the /dora/ pages do
//   (photo, name, price, the day of the price check, the retailer, a link to the product's page on our site, never /out/
//   or /go/); several such lines in a row make one grid; a product that is gone, out of stock or does not deliver to the
//   blog's country (en = GB, el = GR) shows nothing, not even its code.

import { GR_PAGE_SITES, euro, greekDay } from "./gr-pages.js";
import { HUB_USER_AGENT } from "./security.js";
import { photosBlocked } from "./photos-blocked.js";

export const BLOG_TABLE = "blog_articles";
export const BLOG_CACHE_SECONDS = 300;
// A new version with every change of the pages, so a release never shows the copy of the 5 minutes before (L344).
export const BLOG_CACHE_VERSION = "20261223-l363";
export const BLOG_LIMITS = Object.freeze({ title: 120, summary: 300, body: 20000, list: 60, alt: 150, cards: 24 });
export const BLOG_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
export const BLOG_STATUSES = Object.freeze(["draft", "published", "hidden"]);
// Our own addresses: the only hosts a link of an article may lead to (www. allowed).
export const BLOG_DOMAINS = Object.freeze([
  "gearworldhub.com", "gearworld.gr", "megastoresgearworld.com", "gearworldgroup.com",
  "constructiongearworld.com", "gardengearworld.com", "homegearworld.com", "kidsgearworld.com", "mensgearworld.com",
  "womensgearworld.com", "technologygearworld.com", "cargearworld.com", "travelgearworld.com", "sportygearworld.com",
  "bikergearworld.com", "gaminggearworld.com", "petsgearworld.com"
]);
const DOMAINS = new Set(BLOG_DOMAINS);

const EDITIONS = Object.freeze({
  en: Object.freeze({
    lang: "en", htmlLang: "en-GB", origin: "https://gearworldhub.com", site: "Gear World Hub", locale: "en_GB",
    h1: "Gear World blog", title: "Gear World blog: guides and tips", crumbHome: "Home", crumb: "Blog",
    lead: "Guides and tips from Gear World, the price comparison of our 13 sites.",
    empty: "The first articles are on their way.", all: "All articles", updated: "Updated", by: "By",
    country: "GB", currency: "GBP", checked: "Price checked", store: "Retailer", view: "See the product",
    gone: "This article is not available.", goneLead: "It may have been moved or taken down.",
    busy: "The blog is busy right now. Please try again in a minute.",
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    footer: `<footer class="lg-footer">
  <div class="lg-wrap">
    <nav class="lg-legal" aria-label="Legal">
      <a href="/about/">About</a>
      <a href="/privacy/">Privacy</a>
      <a href="/cookies/">Cookies</a>
      <a href="/terms/">Terms</a>
      <a href="/affiliate-disclosure/">Affiliate disclosure</a>
      <a href="/contact/">Contact</a>
    </nav>
    <p>&copy; 2026 Gear World · Evangelos Kalogerakis, United Kingdom · We do not sell products: we show you which store has them. When you buy through a link on one of our sites, we may earn a commission from the store, at no extra cost to you.</p>
  </div>
</footer>`
  }),
  el: Object.freeze({
    lang: "el", htmlLang: "el-GR", origin: "https://gearworld.gr", site: "Gear World Ελλάδα", locale: "el_GR",
    h1: "Το blog του Gear World", title: "Το blog του Gear World: οδηγοί και συμβουλές", crumbHome: "Αρχική", crumb: "Άρθρα",
    lead: "Οδηγοί και συμβουλές από το Gear World, τη σύγκριση τιμών των 13 ιστοσελίδων μας.",
    empty: "Τα πρώτα άρθρα έρχονται σύντομα.", all: "Όλα τα άρθρα", updated: "Ενημερώθηκε", by: "Από",
    country: "GR", currency: "EUR", checked: "τιμή ελέγχου", store: "Κατάστημα", view: "Δες το προϊόν",
    gone: "Αυτό το άρθρο δεν είναι διαθέσιμο.", goneLead: "Μπορεί να μετακινήθηκε ή να αποσύρθηκε.",
    busy: "Το blog είναι απασχολημένο αυτή τη στιγμή. Δοκιμάστε ξανά σε ένα λεπτό.",
    months: ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"],
    footer: `<footer class="lg-footer">
  <div class="lg-wrap">
    <nav class="lg-legal" aria-label="Νομικά">
      <a href="/about/">Σχετικά</a>
      <a href="/privacy/">Απόρρητο</a>
      <a href="/cookies/">Cookies</a>
      <a href="/terms/">Όροι</a>
      <a href="/affiliate-disclosure/">Γνωστοποίηση συνεργασιών</a>
      <a href="/contact/">Επικοινωνία</a>
    </nav>
    <p>&copy; 2026 Gear World · Evangelos Kalogerakis, Ηνωμένο Βασίλειο · Δεν πουλάμε προϊόντα: σας δείχνουμε σε ποιο κατάστημα θα τα βρείτε. Όταν αγοράζετε μέσα από σύνδεσμο μιας ιστοσελίδας μας, μπορεί να πάρουμε προμήθεια από το κατάστημα, χωρίς επιπλέον κόστος για εσάς.</p>
  </div>
</footer>`
  })
});
export function blogEdition(lang) { return EDITIONS[lang] || null; }

// ---- The translations (L363; Blog · Άρθρα and the owner, 23 Dec 2026: «ο πελάτης να μπορεί να διαβάσει το άρθρο στη
// γλώσσα του», a visible «Language / Γλώσσα» on the article and a list per language). Only on gearworldhub.com: a row
// with translation_of = the slug of an English article is shown at /blog/<lang>/<slug>/, and /blog/<lang>/ lists them.
// gearworld.gr stays Greek only (its articles are not translated; /blog/<lang>/ is a 404 there). A Greek translation
// of an English article lives at gearworldhub.com/blog/el/<slug>/, never on gearworld.gr. The products of a translated
// article are those of the English one (GB, £). The words of the page are in its language; no offer or sale words.
export const BLOG_TR_LANGS = Object.freeze(["de", "fr", "it", "es", "pt", "nl", "pl", "ro", "ru", "sq", "el"]);
export const BLOG_LANG_NAMES = Object.freeze({
  en: "English", de: "Deutsch", fr: "Français", it: "Italiano", es: "Español", pt: "Português", nl: "Nederlands",
  pl: "Polski", ro: "Română", ru: "Русский", sq: "Shqip", el: "Ελληνικά"
});
const TR = {
  de: { htmlLang: "de-DE", locale: "de_DE", h1: "Gear World Blog", title: "Gear World Blog: Ratgeber und Tipps",
    lead: "Ratgeber und Tipps von Gear World, dem Preisvergleich unserer 13 Websites.", empty: "Die ersten Artikel kommen bald.",
    all: "Alle Artikel", updated: "Aktualisiert", by: "Von", checked: "Preis geprüft", store: "Händler", view: "Zum Produkt",
    gone: "Dieser Artikel ist nicht verfügbar.", goneLead: "Er wurde vielleicht verschoben oder entfernt.",
    busy: "Der Blog ist gerade ausgelastet. Bitte versuchen Sie es in einer Minute erneut.", crumbHome: "Startseite", crumb: "Blog",
    langWord: "Sprache", crumbAria: "Navigationspfad", dayTpl: "{d}. {m} {y}",
    note: "Wir verkaufen keine Produkte: Wir zeigen Ihnen, welcher Händler sie hat. Wenn Sie über einen Link auf einer unserer Websites kaufen, erhalten wir möglicherweise eine Provision vom Händler, ohne Mehrkosten für Sie.",
    months: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"] },
  fr: { htmlLang: "fr-FR", locale: "fr_FR", h1: "Blog Gear World", title: "Blog Gear World : guides et conseils",
    lead: "Guides et conseils de Gear World, le comparateur de prix de nos 13 sites.", empty: "Les premiers articles arrivent bientôt.",
    all: "Tous les articles", updated: "Mis à jour le", by: "Par", checked: "Prix vérifié le", store: "Marchand", view: "Voir le produit",
    gone: "Cet article n'est pas disponible.", goneLead: "Il a peut-être été déplacé ou retiré.",
    busy: "Le blog est très sollicité. Réessayez dans une minute.", crumbHome: "Accueil", crumb: "Blog",
    langWord: "Langue", crumbAria: "Fil d'Ariane",
    note: "Nous ne vendons pas de produits : nous vous montrons quel marchand les propose. Si vous achetez via un lien de l'un de nos sites, nous pouvons recevoir une commission du marchand, sans coût supplémentaire pour vous.",
    months: ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"] },
  it: { htmlLang: "it-IT", locale: "it_IT", h1: "Blog di Gear World", title: "Blog di Gear World: guide e consigli",
    lead: "Guide e consigli di Gear World, il confronto prezzi dei nostri 13 siti.", empty: "I primi articoli arrivano presto.",
    all: "Tutti gli articoli", updated: "Aggiornato il", by: "Di", checked: "Prezzo verificato il", store: "Rivenditore", view: "Vedi il prodotto",
    gone: "Questo articolo non è disponibile.", goneLead: "Potrebbe essere stato spostato o rimosso.",
    busy: "Il blog è molto occupato. Riprova tra un minuto.", crumbHome: "Home", crumb: "Blog",
    langWord: "Lingua", crumbAria: "Percorso",
    note: "Non vendiamo prodotti: ti mostriamo quale rivenditore li ha. Se acquisti tramite un link di uno dei nostri siti, potremmo ricevere una commissione dal rivenditore, senza costi aggiuntivi per te.",
    months: ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"] },
  es: { htmlLang: "es-ES", locale: "es_ES", h1: "Blog de Gear World", title: "Blog de Gear World: guías y consejos",
    lead: "Guías y consejos de Gear World, el comparador de precios de nuestros 13 sitios.", empty: "Los primeros artículos llegan pronto.",
    all: "Todos los artículos", updated: "Actualizado el", by: "Por", checked: "Precio comprobado el", store: "Vendedor", view: "Ver el producto",
    gone: "Este artículo no está disponible.", goneLead: "Puede que se haya movido o retirado.",
    busy: "El blog está muy ocupado. Vuelve a intentarlo en un minuto.", crumbHome: "Inicio", crumb: "Blog",
    langWord: "Idioma", crumbAria: "Ruta", dayTpl: "{d} de {m} de {y}",
    note: "No vendemos productos: te mostramos qué vendedor los tiene. Si compras a través de un enlace de uno de nuestros sitios, podemos recibir una comisión del vendedor, sin coste adicional para ti.",
    months: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"] },
  pt: { htmlLang: "pt-PT", locale: "pt_PT", h1: "Blog da Gear World", title: "Blog da Gear World: guias e dicas",
    lead: "Guias e dicas da Gear World, a comparação de preços dos nossos 13 sites.", empty: "Os primeiros artigos chegam em breve.",
    all: "Todos os artigos", updated: "Atualizado a", by: "Por", checked: "Preço verificado a", store: "Vendedor", view: "Ver o produto",
    gone: "Este artigo não está disponível.", goneLead: "Pode ter sido movido ou retirado.",
    busy: "O blog está muito ocupado. Tente novamente dentro de um minuto.", crumbHome: "Início", crumb: "Blog",
    langWord: "Idioma", crumbAria: "Caminho", dayTpl: "{d} de {m} de {y}",
    note: "Não vendemos produtos: mostramos-lhe que vendedor os tem. Se comprar através de um link de um dos nossos sites, podemos receber uma comissão do vendedor, sem custo adicional para si.",
    months: ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"] },
  nl: { htmlLang: "nl-NL", locale: "nl_NL", h1: "Gear World blog", title: "Gear World blog: gidsen en tips",
    lead: "Gidsen en tips van Gear World, de prijsvergelijking van onze 13 sites.", empty: "De eerste artikelen komen eraan.",
    all: "Alle artikelen", updated: "Bijgewerkt op", by: "Door", checked: "Prijs gecontroleerd op", store: "Verkoper", view: "Bekijk het product",
    gone: "Dit artikel is niet beschikbaar.", goneLead: "Het is misschien verplaatst of verwijderd.",
    busy: "De blog is nu erg druk. Probeer het over een minuut opnieuw.", crumbHome: "Home", crumb: "Blog",
    langWord: "Taal", crumbAria: "Kruimelpad",
    note: "Wij verkopen geen producten: we laten zien welke verkoper ze heeft. Als je via een link op een van onze sites koopt, kunnen we een commissie van de verkoper ontvangen, zonder extra kosten voor jou.",
    months: ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"] },
  pl: { htmlLang: "pl-PL", locale: "pl_PL", h1: "Blog Gear World", title: "Blog Gear World: poradniki i wskazówki",
    lead: "Poradniki i wskazówki od Gear World, porównywarki cen naszych 13 serwisów.", empty: "Pierwsze artykuły już wkrótce.",
    all: "Wszystkie artykuły", updated: "Zaktualizowano", by: "Autor:", checked: "Cena sprawdzona", store: "Sprzedawca", view: "Zobacz produkt",
    gone: "Ten artykuł jest niedostępny.", goneLead: "Mógł zostać przeniesiony lub usunięty.",
    busy: "Blog jest teraz przeciążony. Spróbuj ponownie za minutę.", crumbHome: "Strona główna", crumb: "Blog",
    langWord: "Język", crumbAria: "Ścieżka",
    note: "Nie sprzedajemy produktów: pokazujemy, który sprzedawca je ma. Gdy kupujesz przez link na jednej z naszych stron, możemy otrzymać prowizję od sprzedawcy, bez dodatkowych kosztów dla Ciebie.",
    months: ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"] },
  ro: { htmlLang: "ro-RO", locale: "ro_RO", h1: "Blogul Gear World", title: "Blogul Gear World: ghiduri și sfaturi",
    lead: "Ghiduri și sfaturi de la Gear World, comparatorul de prețuri al celor 13 site-uri ale noastre.", empty: "Primele articole sosesc în curând.",
    all: "Toate articolele", updated: "Actualizat la", by: "De", checked: "Preț verificat la", store: "Vânzător", view: "Vezi produsul",
    gone: "Acest articol nu este disponibil.", goneLead: "Este posibil să fi fost mutat sau retras.",
    busy: "Blogul este foarte solicitat acum. Încearcă din nou peste un minut.", crumbHome: "Acasă", crumb: "Blog",
    langWord: "Limba", crumbAria: "Traseu",
    note: "Nu vindem produse: îți arătăm ce vânzător le are. Când cumperi printr-un link de pe unul dintre site-urile noastre, putem primi un comision de la vânzător, fără costuri suplimentare pentru tine.",
    months: ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"] },
  ru: { htmlLang: "ru-RU", locale: "ru_RU", h1: "Блог Gear World", title: "Блог Gear World: руководства и советы",
    lead: "Руководства и советы от Gear World — сравнения цен на наших 13 сайтах.", empty: "Первые статьи скоро появятся.",
    all: "Все статьи", updated: "Обновлено", by: "Автор:", checked: "Цена проверена", store: "Продавец", view: "Посмотреть товар",
    gone: "Эта статья недоступна.", goneLead: "Возможно, она была перемещена или удалена.",
    busy: "Блог сейчас перегружен. Попробуйте ещё раз через минуту.", crumbHome: "Главная", crumb: "Блог",
    langWord: "Язык", crumbAria: "Навигация",
    note: "Мы не продаём товары: мы показываем, у какого продавца они есть. Если вы покупаете по ссылке на одном из наших сайтов, мы можем получить комиссию от продавца без дополнительных затрат для вас.",
    months: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"] },
  sq: { htmlLang: "sq-AL", locale: "sq_AL", h1: "Blogu i Gear World", title: "Blogu i Gear World: udhëzues dhe këshilla",
    lead: "Udhëzues dhe këshilla nga Gear World, krahasimi i çmimeve i 13 faqeve tona.", empty: "Artikujt e parë vijnë së shpejti.",
    all: "Të gjithë artikujt", updated: "Përditësuar më", by: "Nga", checked: "Çmimi i kontrolluar më", store: "Shitësi", view: "Shiko produktin",
    gone: "Ky artikull nuk është i disponueshëm.", goneLead: "Mund të jetë zhvendosur ose hequr.",
    busy: "Blogu është i ngarkuar tani. Provo përsëri pas një minute.", crumbHome: "Kryefaqja", crumb: "Blog",
    langWord: "Gjuha", crumbAria: "Rruga",
    note: "Ne nuk shesim produkte: ju tregojmë cili shitës i ka. Kur blini përmes një lidhjeje në një nga faqet tona, mund të marrim një komision nga shitësi, pa kosto shtesë për ju.",
    months: ["janar", "shkurt", "mars", "prill", "maj", "qershor", "korrik", "gusht", "shtator", "tetor", "nëntor", "dhjetor"] }
};
// The footer of a translated page: the Hub's own legal pages (they open in the visitor's language) and the commission
// note in the page's language.
const trFooter = note => EDITIONS.en.footer.replace(/<p>[\s\S]*?<\/p>/, `<p>&copy; 2026 Gear World · Evangelos Kalogerakis, United Kingdom · ${escHtml(note)}</p>`);
const TR_EDITIONS = Object.freeze(Object.fromEntries(BLOG_TR_LANGS.map(lang => {
  const g = EDITIONS.el;
  const words = lang === "el"
    ? { htmlLang: g.htmlLang, locale: g.locale, h1: g.h1, title: g.title, lead: g.lead, empty: g.empty, all: g.all, updated: g.updated, by: g.by,
      checked: g.checked, store: g.store, view: g.view, gone: g.gone, goneLead: g.goneLead, busy: g.busy, crumbHome: g.crumbHome, crumb: g.crumb,
      months: g.months, langWord: "Γλώσσα", crumbAria: "Διαδρομή", footer: g.footer }
    : { ...TR[lang], footer: trFooter(TR[lang].note) };
  return [lang, Object.freeze({ ...EDITIONS.en, ...words, lang, base: `/blog/${lang}/`, translation: true })];
})));
export function blogTrEdition(lang) { return TR_EDITIONS[lang] || null; }
const baseOf = ed => ed.base || "/blog/";

export function escHtml(v) {
  return String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
// Plain text of a row: one form of every letter (NFC), \n line ends, no control characters, at most `max` letters.
export function plainText(v, max) {
  const t = String(v ?? "").normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  return [...t].slice(0, max).join("");
}
const oneLine = (v, max) => plainText(v, max).replace(/\s+/g, " ").trim();

// The address of a link of an article, or '' when it may not be a link (not https, not ours, /out/ or /go/, a user name).
export function blogLink(href) {
  let u;
  try { u = new URL(String(href || "").trim()); } catch (_) { return ""; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return "";
  const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  if (!DOMAINS.has(host)) return "";
  let path;
  try { path = decodeURIComponent(u.pathname); } catch (_) { return ""; }
  if (/^\/+(?:out|go)(?:\/|$)/i.test(path.replace(/\\/g, "/"))) return "";
  return u.toString();
}
// The picture of an article: a file of the Hub ("/hub-cgw.jpg") or an https address of our own domains, a .jpg, .jpeg,
// .png or .webp, nothing else ('' when it is not one). The page uses it as it is; og:image gets the full address.
const IMAGE_PATH = /^\/(?!\/)[A-Za-z0-9._~\/-]{1,200}\.(?:jpe?g|png|webp)$/i;
export function blogImage(src) {
  const t = String(src || "").trim();
  if (!t) return "";
  if (t.startsWith("/")) return IMAGE_PATH.test(t) && !/\.\.|\/\//.test(t) ? t : "";
  const href = blogLink(t);
  if (!href) return "";
  const u = new URL(href);
  return !u.search && !u.hash && IMAGE_PATH.test(u.pathname) && !/\.\.|\/\//.test(u.pathname) ? u.toString() : "";
}
const absolute = (src, ed) => (src.startsWith("/") ? ed.origin + src : src);

// One line of text with its links: [text](https://…) and bare https://… addresses (ours only become links).
const LINK = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s()<>]{1,600})\)|(https?:\/\/[^\s<>()\[\]]{1,600})/g;
export function inlineHtml(text) {
  const s = String(text || "");
  let out = "";
  let last = 0;
  for (const m of s.matchAll(LINK)) {
    out += escHtml(s.slice(last, m.index));
    last = m.index + m[0].length;
    if (m[1] !== undefined) {
      const href = blogLink(m[2]);
      out += href ? `<a href="${escHtml(href)}">${escHtml(m[1])}</a>` : escHtml(m[1]);
      continue;
    }
    // A bare address: a full stop or comma after it belongs to the sentence.
    let url = m[3];
    let tail = "";
    const t = /[.,;:!?»"']+$/.exec(url);
    if (t) { tail = t[0]; url = url.slice(0, -tail.length); }
    const href = blogLink(url);
    out += (href ? `<a href="${escHtml(href)}">${escHtml(url)}</a>` : escHtml(url)) + escHtml(tail);
  }
  return out + escHtml(s.slice(last));
}
// ---- Product cards ([[product:cgw-119212]], read live from the sites like the /dora/ pages) ----
export const PRODUCT_LINE = /^\[\[product:([a-z]{3})-(\d{1,12})\]\]$/;
// The products an article names, in order, once each, at most BLOG_LIMITS.cards (only the 13 sites' codes).
export function productRefs(text) {
  const out = [];
  const seen = new Set();
  for (const line of plainText(text, BLOG_LIMITS.body).split("\n")) {
    const m = PRODUCT_LINE.exec(line.trim());
    if (!m || !GR_PAGE_SITES[m[1]]) continue;
    const id = Number(m[2]);
    const key = `${m[1]}:${id}`;
    if (!Number.isSafeInteger(id) || id <= 0 || seen.has(key)) continue;
    seen.add(key);
    out.push({ site: m[1], id });
    if (out.length >= BLOG_LIMITS.cards) break;
  }
  return out;
}
const EU = new Set(["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
export function deliversTo(list, cc) {
  const codes = (Array.isArray(list) ? list : []).map(c => String(c || "").trim().toUpperCase());
  return codes.includes(cc) || (cc === "GB" && codes.includes("UK")) || codes.includes("WORLD") || (codes.includes("EU") && EU.has(cc));
}
// A product that may have a card in this edition: its site's own product page (never /out/ or /go/), in the edition's
// currency, in stock or "check at the retailer", delivering to the edition's country, with a day of the price check.
export function cardProduct(p, site, ed) {
  if (!p || photosBlocked(p.retailer)) return false;
  let page;
  try { page = new URL(String(p.product_url || "")); } catch (_) { return false; }
  const host = page.hostname.toLowerCase().replace(/^www\./, "");
  if (page.protocol !== "https:" || host !== GR_PAGE_SITES[site] || /\/(out|go)\//i.test(page.pathname)) return false;
  return deliversTo(p.delivers_to, ed.country) && String(p.currency || "").toUpperCase() === ed.currency && Number(p.price) > 0 &&
    String(p.stock_status || "") !== "out_of_stock" && Boolean(greekDay(p.checked_at)) && String(p.product_name || "").trim() !== "";
}
// The cards' products: one question per site (GET /api/products?ids=, the edition's country), a slow site never holds
// the page more than 4.5 seconds, a site that does not answer gives no cards. Map "site:id" -> product.
export async function blogProducts(refs, ed, fetcher = fetch) {
  const bySite = new Map();
  for (const r of refs) {
    if (!bySite.has(r.site)) bySite.set(r.site, []);
    bySite.get(r.site).push(r.id);
  }
  const found = new Map();
  await Promise.all([...bySite].map(async ([site, ids]) => {
    const url = new URL("/api/products", `https://${GR_PAGE_SITES[site]}`);
    url.searchParams.set("ids", ids.join(","));
    url.searchParams.set("limit", String(ids.length));
    url.searchParams.set("deliver_to", ed.country);
    url.searchParams.set("badges", "1");
    url.searchParams.set("translate", "0");
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const r = await fetcher(url.toString(), { headers: { Accept: "application/json", "User-Agent": HUB_USER_AGENT }, signal: controller.signal });
      if (!r || !r.ok) return;
      const body = await r.json();
      for (const p of Array.isArray(body && body.products) ? body.products : []) {
        const id = Number(p && p.id);
        if (ids.includes(id) && cardProduct(p, site, ed)) found.set(`${site}:${id}`, p);
      }
    } catch (_) { /* no cards from this site */ } finally {
      clearTimeout(timer);
    }
  }));
  return found;
}
function money(n, ed) {
  const v = Number(n);
  if (ed.currency === "EUR") return euro(v);
  const [whole, cents] = v.toFixed(2).split(".");
  return `£${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents}`;
}
function productCard(p, ed) {
  const page = new URL(String(p.product_url));
  if (ed.lang === "el") page.searchParams.set("lang", "el");
  const img = /^https:\/\//.test(String(p.image_url || "")) ? `<span class="gwb-photo"><img src="${escHtml(p.image_url)}" alt="${escHtml(oneLine(p.product_name, 200))}" width="320" height="320" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>` : "";
  const day = ed.lang === "el" ? greekDay(p.checked_at) : blogDay(String(p.checked_at).slice(0, 10), ed);
  return `<li class="gwb-card"><a class="gwb-plink" href="${escHtml(page.toString())}">${img}<span class="gwb-pname" translate="no">${escHtml(oneLine(p.product_name, 200))}</span><span class="gwb-price">${escHtml(money(p.price, ed))} <small>${escHtml(ed.checked)} ${escHtml(day)}</small></span><span class="gwb-store">${escHtml(ed.store)}: <span translate="no">${escHtml(oneLine(p.retailer, 80))}</span></span><span class="gwb-go">${escHtml(ed.view)}</span></a></li>`;
}

// The body of an article: paragraphs, «## » subheadings, «- » bullets and product cards, nothing else. products: the
// Map of blogProducts (a card line whose product is not in it shows nothing).
export function bodyHtml(text, ed = EDITIONS.en, products = new Map()) {
  const lines = plainText(text, BLOG_LIMITS.body).split("\n");
  const out = [];
  let para = [];
  let list = [];
  let cards = [];
  const flushPara = () => { if (para.length) out.push(`<p>${para.map(inlineHtml).join(" ")}</p>`); para = []; };
  const flushList = () => { if (list.length) out.push(`<ul>${list.map(x => `<li>${inlineHtml(x)}</li>`).join("")}</ul>`); list = []; };
  const flushCards = () => { if (cards.length) out.push(`<ul class="gwb-cards">${cards.join("")}</ul>`); cards = []; };
  const flush = () => { flushPara(); flushList(); flushCards(); };
  let shown = 0;
  for (const raw of lines) {
    const t = raw.replace(/\s+$/, "").trim();
    const c = PRODUCT_LINE.exec(t);
    if (c) {
      flushPara();
      flushList();
      const p = GR_PAGE_SITES[c[1]] ? products.get(`${c[1]}:${Number(c[2])}`) : null;
      if (p && shown < BLOG_LIMITS.cards) { cards.push(productCard(p, ed)); shown++; }
      continue;
    }
    if (!t) { flush(); continue; }
    flushCards();
    const h = /^#{2,3}\s+(.+)$/.exec(t);
    if (h) { flush(); out.push(`<h2>${inlineHtml(h[1].trim())}</h2>`); continue; }
    const b = /^[-•*]\s+(.+)$/.exec(t);
    if (b) { flushPara(); list.push(b[1].trim()); continue; }
    flushList();
    para.push(t);
  }
  flush();
  return out.join("\n");
}

// "2026-12-23" -> "23 December 2026" / "23 Δεκεμβρίου 2026" ('' when it is not a day).
export function blogDay(d, ed) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ""));
  if (!m) return "";
  const month = Number(m[2]) - 1;
  if (month < 0 || month > 11) return "";
  return String(ed.dayTpl || "{d} {m} {y}").replace("{d}", String(Number(m[3]))).replace("{m}", ed.months[month]).replace("{y}", m[1]);
}
export function londonDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// A row as it may be shown, or null (wrong language, slug, status, date, or no title).
export function cleanArticle(row, lang, today, opts = {}) {
  if (!row || row.lang !== lang || !BLOG_SLUG.test(String(row.slug || ""))) return null;
  // A translation (translation_of = the English article's slug) shows only where it is asked for (L363: the Hub's
  // /blog/<lang>/ pages); everywhere else, gearworld.gr included, only the articles that are no translation.
  const of = String(row.translation_of ?? "").trim();
  if (opts.translation ? !BLOG_SLUG.test(of) : of) return null;
  if (row.status !== "published") return null;
  const day = String(row.published_at || "").slice(0, 10);
  if (!DAY.test(day) || day > today) return null;
  const title = oneLine(row.title, BLOG_LIMITS.title);
  if (!title) return null;
  const updated = String(row.updated_at || "").slice(0, 10);
  return {
    slug: row.slug, title, summary: oneLine(row.summary, BLOG_LIMITS.summary), body: row.body === undefined ? undefined : String(row.body ?? ""),
    published: day, updated: DAY.test(updated) && updated > day ? updated : "", author: oneLine(row.author, 80) || "Gear World",
    image: blogImage(row.image), imageAlt: oneLine(row.image_alt, BLOG_LIMITS.alt), translationOf: opts.translation ? of : ""
  };
}

// ---- D1 (read only) ----
const missingTable = err => /no such table/i.test(String((err && err.message) || err));
const TR_WHERE = tr => (tr ? "(translation_of IS NOT NULL AND translation_of <> '')" : "(translation_of IS NULL OR translation_of = '')");
export async function listArticles(db, lang, today, limit = BLOG_LIMITS.list, opts = {}) {
  if (!db) return [];
  try {
    const r = await db.prepare(`SELECT lang, slug, title, summary, status, published_at, updated_at, author, image, image_alt, translation_of FROM ${BLOG_TABLE} WHERE lang = ? AND status = 'published' AND published_at <= ? AND ${TR_WHERE(opts.translation)} ORDER BY published_at DESC, id DESC LIMIT ?`)
      .bind(lang, today, limit).all();
    return ((r && r.results) || []).map(x => cleanArticle(x, lang, today, opts)).filter(Boolean);
  } catch (err) {
    if (missingTable(err)) return [];
    throw err;
  }
}
export async function getArticle(db, lang, slug, today, opts = {}) {
  if (!db || !BLOG_SLUG.test(String(slug || ""))) return null;
  try {
    const row = await db.prepare(`SELECT lang, slug, title, summary, body, status, published_at, updated_at, author, image, image_alt, translation_of FROM ${BLOG_TABLE} WHERE lang = ? AND slug = ? AND status = 'published' AND published_at <= ? AND ${TR_WHERE(opts.translation)} LIMIT 1`)
      .bind(lang, slug, today).first();
    return cleanArticle(row, lang, today, opts);
  } catch (err) {
    if (missingTable(err)) return null;
    throw err;
  }
}

// L363: every published version of one English article: { lang, slug }, English first, then the translations in the
// order of BLOG_TR_LANGS. The English one is there only when it is published itself.
export async function articleVersions(db, enSlug, today) {
  if (!db || !BLOG_SLUG.test(String(enSlug || ""))) return [];
  try {
    const r = await db.prepare(`SELECT lang, slug, translation_of FROM ${BLOG_TABLE} WHERE status = 'published' AND published_at <= ? AND ((lang = 'en' AND slug = ? AND (translation_of IS NULL OR translation_of = '')) OR translation_of = ?)`)
      .bind(today, enSlug, enSlug).all();
    const rows = ((r && r.results) || []).filter(x => BLOG_SLUG.test(String(x.slug || "")) && (x.lang === "en" ? !String(x.translation_of ?? "").trim() : BLOG_TR_LANGS.includes(x.lang)));
    const order = ["en", ...BLOG_TR_LANGS];
    const seen = new Set();
    return rows.sort((a, b) => order.indexOf(a.lang) - order.indexOf(b.lang)).filter(x => !seen.has(x.lang) && seen.add(x.lang)).map(x => ({ lang: x.lang, slug: x.slug }));
  } catch (err) {
    if (missingTable(err)) return [];
    throw err;
  }
}
// L363: the languages of the Hub's blog that have a published translation (for the row of the lists).
export async function blogLanguages(db, today) {
  if (!db) return [];
  try {
    const r = await db.prepare(`SELECT DISTINCT lang FROM ${BLOG_TABLE} WHERE status = 'published' AND published_at <= ? AND translation_of IS NOT NULL AND translation_of <> ''`).bind(today).all();
    const have = new Set(((r && r.results) || []).map(x => x.lang));
    return BLOG_TR_LANGS.filter(l => have.has(l));
  } catch (err) {
    if (missingTable(err)) return [];
    throw err;
  }
}
const versionHref = (ed, v) => `${ed.origin}${v.lang === "en" ? "/blog/" : `/blog/${v.lang}/`}${v.slug ? `${v.slug}/` : ""}`;
const htmlLangOf = lang => (lang === "en" ? EDITIONS.en.htmlLang : TR_EDITIONS[lang].htmlLang);
// The visible «Language / Γλώσσα» row: one link per version, the page's own marked; nothing with fewer than 2.
function langsNav(ed, versions) {
  if (!versions || versions.length < 2) return "";
  const label = ed.lang === "en" ? "Language" : `Language / ${ed.langWord}`;
  const items = versions.map(v => (v.lang === ed.lang
    ? `<span class="gwb-lang gwb-lang-on" lang="${htmlLangOf(v.lang)}" aria-current="page">${escHtml(BLOG_LANG_NAMES[v.lang])}</span>`
    : `<a class="gwb-lang" href="${escHtml(versionHref(ed, v).slice(ed.origin.length))}" hreflang="${htmlLangOf(v.lang)}" lang="${htmlLangOf(v.lang)}">${escHtml(BLOG_LANG_NAMES[v.lang])}</a>`));
  return `<nav class="gwb-langs" aria-label="Language"><span class="gwb-langs-label">${escHtml(label)}</span> ${items.join(" ")}</nav>`;
}
// <link rel="alternate" hreflang> for every version, and x-default = the English one when there is one.
function alternates(ed, versions) {
  if (!versions || versions.length < 2) return "";
  const links = versions.map(v => `<link rel="alternate" hreflang="${htmlLangOf(v.lang)}" href="${escHtml(versionHref(ed, v))}">`);
  const en = versions.find(v => v.lang === "en");
  if (en) links.push(`<link rel="alternate" hreflang="x-default" href="${escHtml(versionHref(ed, en))}">`);
  return links.join("\n");
}

// ---- The pages ----
// /blog -> /blog/; /blog/ = the list; /blog/<slug>/ = an article; /blog/<slug> -> /blog/<slug>/; anything else under
// /blog/ is a 404 of the blog; null = not a blog address.
export function blogRoute(pathname) {
  const p = String(pathname || "");
  if (p === "/blog") return { kind: "redirect", to: "/blog/" };
  // L363: /blog/<lang>/ and /blog/<lang>/<slug>/ of the translations (a language code is never an English slug).
  const li = /^\/blog\/([a-z]{2})(\/?)$/.exec(p);
  if (li && BLOG_TR_LANGS.includes(li[1])) return li[2] ? { kind: "langIndex", lang: li[1], path: `/blog/${li[1]}/` } : { kind: "redirect", to: `/blog/${li[1]}/` };
  const la = /^\/blog\/([a-z]{2})\/([^/]+)(\/?)$/.exec(p);
  if (la && BLOG_TR_LANGS.includes(la[1])) {
    if (!BLOG_SLUG.test(la[2])) return { kind: "missing", path: p };
    if (!la[3]) return { kind: "redirect", to: `/blog/${la[1]}/${la[2]}/` };
    return { kind: "langArticle", lang: la[1], slug: la[2], path: `/blog/${la[1]}/${la[2]}/` };
  }
  if (p === "/blog/" || p === "/blog/index.html") return { kind: "index", path: "/blog/" };
  const m = /^\/blog\/([^/]+)(\/?)$/.exec(p);
  if (!m) return p.startsWith("/blog/") ? { kind: "missing", path: p } : null;
  if (!BLOG_SLUG.test(m[1])) return { kind: "missing", path: p };
  if (!m[2]) return { kind: "redirect", to: `/blog/${m[1]}/` };
  return { kind: "article", slug: m[1], path: `/blog/${m[1]}/` };
}
const BLOG_STYLE = `<style>
.gwb-lead{font-size:1.05rem;line-height:1.55;max-width:46rem}
.gwb-list{list-style:none;margin:1.5rem 0;padding:0;display:grid;gap:1rem;max-width:46rem}
.gwb-item{border:1px solid #d5dbe3;border-radius:12px;background:#fff;color:#0b2a4a}
.gwb-item a{display:block;padding:1rem 1.1rem;color:inherit;text-decoration:none}
.gwb-item a:hover,.gwb-item a:focus{background:#f4f6f9}
.gwb-item h2{margin:0 0 .35rem;font-size:1.15rem;color:#1f5fa8}
.gwb-item p{margin:0;line-height:1.5}
.gwb-date{display:block;margin-top:.45rem;font-size:.85rem;color:#5a6472}
.gwb-meta{color:#c9d4e3;font-size:.95rem}
.gwb-body{max-width:46rem;line-height:1.65;font-size:1.05rem}
.gwb-body h2{margin:1.8rem 0 .6rem;font-size:1.25rem}
.gwb-body ul{padding-left:1.2rem}
.gwb-body a{color:#6cb6ff}
.gwb-back{margin-top:2rem}
.gwb-thumb{display:block;aspect-ratio:16/9;margin:-1rem -1.1rem .8rem;border-radius:12px 12px 0 0;overflow:hidden;background:#f4f6f9}
.gwb-thumb img,.gwb-hero img{width:100%;height:100%;object-fit:cover;display:block}
.gwb-hero{max-width:46rem;margin:1rem 0 1.5rem;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#132238}
.gwb-cards{list-style:none;margin:1.5rem 0;padding:0;display:grid;gap:1rem;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
.gwb-card{border:1px solid #d5dbe3;border-radius:12px;background:#fff;color:#0b2a4a;overflow:hidden}
.gwb-plink{display:flex;flex-direction:column;gap:.35rem;height:100%;padding:.75rem;color:inherit;text-decoration:none}
.gwb-photo{display:block;aspect-ratio:1/1;background:#f4f6f9;border-radius:8px;overflow:hidden}
.gwb-photo img{width:100%;height:100%;object-fit:contain}
.gwb-pname{font-weight:600;line-height:1.3}
.gwb-price{font-size:1.15rem;font-weight:700;color:#0b2a4a}
.gwb-price small{display:block;font-size:.75rem;font-weight:400;color:#5a6472}
.gwb-store{font-size:.85rem;color:#3d4652}
.gwb-go{margin-top:auto;align-self:flex-start;background:#1f5fa8;color:#fff;border-radius:999px;padding:.45rem .9rem;font-weight:600;font-size:.9rem}
.gwb-plink:hover .gwb-go,.gwb-plink:focus .gwb-go{background:#c45a00}
.gwb-body .gwb-cards a{color:inherit}
.gwb-langs{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;margin:.5rem 0 1rem;max-width:46rem}
.gwb-langs-label{font-weight:700;margin-right:.25rem;color:var(--text,#f5f7fb)}
.gwb-lang{display:inline-block;padding:.3rem .7rem;border:1px solid var(--muted,#c9d4e3);border-radius:999px;color:var(--text,#f5f7fb);text-decoration:none;font-size:.95rem;line-height:1.35}
a.gwb-lang:hover,a.gwb-lang:focus-visible{border-color:var(--gold,#ffc94d);color:var(--gold,#ffc94d);text-decoration:underline}
.gwb-lang-on{background:var(--gold,#ffc94d);border-color:var(--gold,#ffc94d);color:#08111f;font-weight:800}
</style>`;
function shell(ed, { title, description, path, robots, body, crumb, ld, ogType = "website", image = "", alt = "" }) {
  const url = ed.origin + path;
  const json = ld ? JSON.stringify(ld).replace(/</g, "\\u003c").replace(/-->/g, "--\\u003e") : "";
  return `<!doctype html>
<html lang="${ed.htmlLang}" data-gw-blog="${ed.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)}</title>
<meta name="description" content="${escHtml(description)}">
<link rel="canonical" href="${escHtml(url)}">
${alt}
<meta name="robots" content="${robots}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${escHtml(ed.site)}">
<meta property="og:locale" content="${ed.locale}">
<meta property="og:title" content="${escHtml(title)}">
<meta property="og:description" content="${escHtml(description)}">
<meta property="og:url" content="${escHtml(url)}">
<meta property="og:image" content="${escHtml(image ? absolute(image, ed) : `${ed.origin}${ed.origin === EDITIONS.el.origin ? "/og-gr.jpg" : "/og-hub.jpg"}`)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/legal/legal.css?v=20261022">
${BLOG_STYLE}
${json ? `<script type="application/ld+json">${json}</script>` : ""}
</head>
<body>
<header class="lg-header">
  <div class="lg-wrap"><a class="lg-brand" href="/">Gear <span>World</span></a></div>
</header>
<main class="lg-wrap lg-main">
  <nav class="lg-crumbs" aria-label="${escHtml(ed.crumbAria || (ed.lang === "el" ? "Διαδρομή" : "Breadcrumb"))}"><a href="/">${escHtml(ed.crumbHome)}</a> <span aria-hidden="true">/</span> ${crumb}</nav>
  ${body}
</main>
${ed.footer.replace("&copy; 2026", `&copy; ${new Date().getUTCFullYear()}`)}
</body>
</html>
`;
}
export function blogIndexHtml(ed, articles, langs = []) {
  const base = baseOf(ed);
  const items = articles.map(a => `<li class="gwb-item"><a href="${base}${escHtml(a.slug)}/">${a.image ? `<span class="gwb-thumb"><img src="${escHtml(a.image)}" alt="${escHtml(a.imageAlt)}" loading="lazy" decoding="async"></span>` : ""}<h2>${escHtml(a.title)}</h2>${a.summary ? `<p>${escHtml(a.summary)}</p>` : ""}<span class="gwb-date"><time datetime="${a.published}">${escHtml(blogDay(a.published, ed))}</time></span></a></li>`);
  const ld = articles.length ? {
    "@context": "https://schema.org", "@type": "Blog", name: ed.h1, url: `${ed.origin}${base}`, inLanguage: ed.htmlLang,
    blogPost: articles.map(a => ({ "@type": "BlogPosting", headline: a.title, url: `${ed.origin}${base}${a.slug}/`, datePublished: a.published, ...(a.image ? { image: absolute(a.image, ed) } : {}) }))
  } : null;
  // L363: on the Hub, the lists of the languages that have articles (English and each translation language).
  const listVersions = langs.length ? [{ lang: "en", slug: "" }, ...langs.map(l => ({ lang: l, slug: "" }))] : [];
  return shell(ed, {
    title: ed.title, description: ed.lead, path: base, robots: articles.length ? "index,follow" : "noindex,follow", ld, alt: alternates(ed, listVersions),
    crumb: ed.translation ? `<a href="/blog/">${escHtml(ed.crumb)}</a> <span aria-hidden="true">/</span> <span>${escHtml(BLOG_LANG_NAMES[ed.lang])}</span>` : `<span>${escHtml(ed.crumb)}</span>`,
    body: `${langsNav(ed, listVersions)}
  <h1>${escHtml(ed.h1)}</h1>
  <p class="gwb-lead">${escHtml(ed.lead)}</p>
  ${items.length ? `<ul class="gwb-list">\n${items.join("\n")}\n</ul>` : `<p class="gwb-lead">${escHtml(ed.empty)}</p>`}`
  });
}
export function blogArticleHtml(ed, a, products = new Map(), versions = []) {
  const base = baseOf(ed);
  const path = `${base}${a.slug}/`;
  const meta = [`<time datetime="${a.published}">${escHtml(blogDay(a.published, ed))}</time>`];
  if (a.updated) meta.push(`${escHtml(ed.updated)} <time datetime="${a.updated}">${escHtml(blogDay(a.updated, ed))}</time>`);
  meta.push(`${escHtml(ed.by)} ${escHtml(a.author)}`);
  const ld = {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: a.title, description: a.summary || undefined,
    datePublished: a.published, dateModified: a.updated || a.published, inLanguage: ed.htmlLang,
    author: { "@type": "Organization", name: a.author }, publisher: { "@type": "Organization", name: "Gear World" },
    mainEntityOfPage: ed.origin + path, ...(a.image ? { image: absolute(a.image, ed) } : {})
  };
  return shell(ed, {
    title: `${a.title} | Gear World`, description: a.summary || a.title, path, robots: "index,follow", ld, ogType: "article", image: a.image,
    alt: alternates(ed, versions),
    crumb: `<a href="${base}">${escHtml(ed.crumb)}</a> <span aria-hidden="true">/</span> <span>${escHtml(a.title)}</span>`,
    body: `<article>
  ${langsNav(ed, versions)}
  <h1>${escHtml(a.title)}</h1>
  <p class="gwb-meta">${meta.join(" · ")}</p>
  ${a.image ? `<figure class="gwb-hero"><img src="${escHtml(a.image)}" alt="${escHtml(a.imageAlt)}" decoding="async"></figure>` : ""}
  <div class="gwb-body">
${bodyHtml(a.body, ed, products)}
  </div>
  <p class="gwb-back"><a href="${base}">← ${escHtml(ed.all)}</a></p>
</article>`
  });
}
function notFoundHtml(ed, path) {
  return shell(ed, {
    title: `${ed.gone} | Gear World`, description: ed.gone, path, robots: "noindex,follow",
    crumb: `<a href="${baseOf(ed)}">${escHtml(ed.crumb)}</a>`,
    body: `<h1>${escHtml(ed.gone)}</h1>
  <p class="gwb-lead">${escHtml(ed.goneLead)}</p>
  <p class="gwb-back"><a href="${baseOf(ed)}">← ${escHtml(ed.all)}</a></p>`
  });
}

// The paths of the published articles of one language, for the sitemap of gearworld.gr ([] on any error).
export async function blogSitemapPaths(env, lang, now = new Date()) {
  try {
    const list = await listArticles(env && env.gear_world_registry, lang, londonDay(now), 500);
    return list.length ? ["/blog/", ...list.map(a => `/blog/${a.slug}/`)] : [];
  } catch (_) { return []; }
}

// ---- The sitemap of the Hub's blog (L378) ----
// gearworldhub.com/sitemap.xml is the gwh-sitemap Worker (a fixed list of pages, it does not read the D1), so the blog has
// its own file: gearworldhub.com/blog/sitemap.xml, named in public/robots.txt too. The English articles, the lists and
// articles of every language with a published translation, each article with its other languages (hreflang) as on its
// page. Published rows of today or earlier only. gearworld.gr has its articles in its own sitemap.xml (L359): 404 there.
export const BLOG_SITEMAP_PATH = "/blog/sitemap.xml";
export async function blogSitemapXml(db, today) {
  const ed = EDITIONS.en;
  let rows = [];
  if (db) {
    try {
      const r = await db.prepare(`SELECT lang, slug, title, status, published_at, updated_at, translation_of FROM ${BLOG_TABLE} WHERE status = 'published' AND published_at <= ? ORDER BY published_at DESC, id DESC LIMIT 5000`).bind(today).all();
      rows = (r && r.results) || [];
    } catch (err) { if (!missingTable(err)) throw err; }
  }
  const order = ["en", ...BLOG_TR_LANGS];
  const items = rows.map(x => {
    const translation = x.lang !== "en";
    if (translation && !BLOG_TR_LANGS.includes(x.lang)) return null;
    const a = cleanArticle(x, x.lang, today, { translation });
    return a ? { lang: x.lang, slug: a.slug, group: translation ? a.translationOf : a.slug, day: a.updated || a.published } : null;
  }).filter(Boolean);
  const groups = new Map();
  for (const x of items) {
    const g = groups.get(x.group) || groups.set(x.group, []).get(x.group);
    if (!g.some(v => v.lang === x.lang)) g.push(x);
  }
  for (const g of groups.values()) g.sort((a, b) => order.indexOf(a.lang) - order.indexOf(b.lang));
  const entry = (href, day, alt = "") => `<url><loc>${escHtml(href)}</loc>${day ? `<lastmod>${day}</lastmod>` : ""}${alt}</url>`;
  const alts = g => {
    if (g.length < 2) return "";
    const link = (lang, v) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${escHtml(versionHref(ed, v))}"/>`;
    const en = g.find(v => v.lang === "en");
    return g.map(v => link(htmlLangOf(v.lang), v)).join("") + (en ? link("x-default", en) : "");
  };
  const urls = [];
  for (const lang of order) {
    const mine = items.filter(x => x.lang === lang);
    if (!mine.length) continue;
    urls.push(entry(versionHref(ed, { lang }), mine.map(x => x.day).sort().pop()));
    for (const x of mine) urls.push(entry(versionHref(ed, x), x.day, alts(groups.get(x.group))));
  }
  return urls.length ? `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n` : "";
}

// ---- The home page (L361) ----
// Owner, 23 Dec 2026: «Πάνω με λίνκ στο μπλογκ και κάρτα με τα τρία νεότερα άρθρα με Λινκ στον τίτλο τους», his marked
// screenshot of the phone page (the menu row; the place of the season card), and «βγάλε το What are you looking for, το
// έχουμε και πιο κάτω». On the home page of gearworldhub.com (English) and gearworld.gr (Greek) the Worker
//   1. always takes the season card off the page (#gwh2Campaigns, «Compare prices, for you or as a gift» with its button
//      «What are you looking for?», the same as the section «What are you looking for?» further down): it stays in the
//      HTML inside a <div hidden>, so hub-v2.js and the page checks of the file do not change;
//   2. when the blog has at least one published article in the page's language: a link «Blog» («Άρθρα» on gearworld.gr)
//      in the top menu after «Gift finder», and in the place of the season card a card with the 3 newest articles, each
//      title a link to its article (/blog/<slug>/), its day, and «All articles» to /blog/. No price, no store, no /out/.
// Every piece is between <!--GWH-BLOG--> and <!--/GWH-BLOG-->, so the tools that compare the live page with the file
// (gwh-hub-v2.ps1 Get-LiveSha and the others) take them out first and get the file back byte for byte. The D1 is asked at
// most once per 5 minutes per data centre (Cache API); an error shows the page without the card, never a broken page.
export const BLOG_HOME_MAX = 3;
export const BLOG_HOME_CSS = "/blog-home.css";
export const BLOG_HOME_MARK = "<!--GWH-BLOG-->";
export const BLOG_HOME_MARK_END = "<!--/GWH-BLOG-->";
const HOME = Object.freeze({
  en: Object.freeze({ nav: "Blog", eyebrow: "Gear World blog", all: "All articles", aria: "The newest articles of the Gear World blog" }),
  el: Object.freeze({ nav: "Άρθρα", eyebrow: "Άρθρα του Gear World", all: "Όλα τα άρθρα", aria: "Τα νεότερα άρθρα του Gear World" })
});
const marked = html => `${BLOG_HOME_MARK}${html}${BLOG_HOME_MARK_END}`;
const NAV_GIFTS = /<a href="#gifts" data-gwh2="navGifts">[^<]*<\/a>/;
// L362 (owner, 23 Dec 2026: «thelo sto GR na min ehei mono giortes na ehei 3 diaforetika arthra»): on gearworld.gr the card
// stands right under the search, before «Ποιος γιορτάζει» (L350; before «Δημοφιλή» on a day without the box): it was the
// last thing of the first section, so on a phone he saw only the name days. gearworldhub.com keeps the L361 place.
const GR_FIRST = Object.freeze(["<!-- GWH-GR-NAMEDAY (L350) -->", '<div class="gwh2-popular"']);
const SEASON_BOX = /<div class="gwh2-strip-box" id="gwh2Campaigns"[^>]*><\/div>/;
// Theme colours of the page (--text, --soft, --accent: dark blue, grey and gold, never red or green).
export const BLOG_HOME_STYLE = `.gwb-home-list{flex:1 0 100%;list-style:none;margin:4px 0 6px;padding:0;display:grid;gap:9px;}
.gwb-home-list li{display:flex;align-items:flex-start;gap:10px;margin:0;padding:0;}
.gwb-home-img{flex:0 0 auto;width:96px;height:54px;object-fit:cover;border:1px solid var(--line-strong);border-radius:8px;background:var(--line);}
.gwb-home-text{flex:1 1 auto;min-width:0;}
.gwb-home-title{display:block;color:var(--text);font-size:16px;font-weight:800;line-height:1.3;text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px;text-underline-offset:3px;}
.gwb-home-title:hover,.gwb-home-title:focus-visible{color:var(--accent);}
.gwb-home-day{display:block;margin-top:2px;color:var(--soft);font-size:13px;}
.gwh2 .hero-copy .gwb-home .gwb-home-list{align-self:stretch;}
.gwh2 .hero-copy .gwh2-strip-box.gwb-home-first,.gwh2-top-grid .gwh2-strip-box.gwb-home-first{order:0;flex:0 0 auto;margin:6px 0 0;}
.gwb-home-first ~ .gr-nd{margin-top:0;}
`;
// The 3 newest of the language as { slug, title, published }; [] when there are none or the D1 cannot be read.
export async function blogHomeArticles(env, ctx, lang, opts = {}) {
  const ed = blogEdition(lang);
  if (!ed) return [];
  const cache = opts.cache === undefined ? (typeof caches !== "undefined" ? caches.default : null) : opts.cache;
  const key = new Request(`${ed.origin}/__blog-home-${BLOG_CACHE_VERSION}-${ed.lang}`, { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) { const list = JSON.parse(await hit.text()); if (Array.isArray(list)) return list; }
    } catch (_) { /* no copy */ }
  }
  let list;
  try {
    list = (await listArticles(env && env.gear_world_registry, ed.lang, londonDay(opts.now || new Date()), BLOG_HOME_MAX))
      .map(a => ({ slug: a.slug, title: a.title, published: a.published, image: a.image || "" }));
  } catch (err) {
    console.error("blog home read failed", err && err.message);
    return [];
  }
  if (cache) {
    const put = cache.put(key, new Response(JSON.stringify(list), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${BLOG_CACHE_SECONDS}` } })).catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put);
  }
  return list;
}
export function blogHomeCardHtml(lang, articles) {
  const ed = blogEdition(lang);
  const t = HOME[lang];
  if (!ed || !t) return "";
  const items = (Array.isArray(articles) ? articles : [])
    .filter(a => a && BLOG_SLUG.test(String(a.slug || "")) && oneLine(a.title, BLOG_LIMITS.title))
    .slice(0, BLOG_HOME_MAX)
    .map(a => {
      // Blog · Άρθρα (23 Dec 2026): a small picture beside each title, the article's own (ours only); none = text only.
      const img = blogImage(a.image);
      const pic = img ? `<img class="gwb-home-img" src="${escHtml(img)}" alt="" width="96" height="54" loading="lazy" decoding="async">` : "";
      return `<li>${pic}<span class="gwb-home-text"><a class="gwb-home-title" href="/blog/${a.slug}/">${escHtml(oneLine(a.title, BLOG_LIMITS.title))}</a><span class="gwb-home-day">${escHtml(blogDay(a.published, ed))}</span></span></li>`;
    });
  if (!items.length) return "";
  return `<div class="gwh2-strip-box gwb-home-box${lang === "el" ? " gwb-home-first" : ""}" data-gw-blog-home="${ed.lang}"><section class="gwh2-strip gwb-home" aria-label="${escHtml(t.aria)}"><span class="gwh2-eyebrow">${escHtml(t.eyebrow)}</span><ol class="gwb-home-list">${items.join("")}</ol><div class="gwh2-slide-foot"><a class="gwh2-btn" href="/blog/">${escHtml(t.all)}</a></div></section></div>`;
}
// The home page with the season card off and, with articles, the menu link and the card. Another page (no season card)
// comes back as it was.
export function blogHomeHtml(html, lang, articles) {
  const text = String(html ?? "");
  const t = HOME[lang];
  const box = SEASON_BOX.exec(text);
  if (!t || !box) return text;
  const card = blogHomeCardHtml(lang, articles);
  // Where the card goes: -1 = in the season card's place.
  const first = card && lang === "el" ? GR_FIRST.map(m => text.indexOf(m)).find(i => i >= 0 && i < box.index) ?? -1 : -1;
  const before = first < 0 ? text.slice(0, box.index) : text.slice(0, first) + marked(card) + text.slice(first, box.index);
  let out = before + marked(`${first < 0 ? card : ""}<div hidden>`) + box[0] + marked("</div>") + text.slice(box.index + box[0].length);
  if (card) {
    out = out.replace(NAV_GIFTS, m => m + marked(`<a href="/blog/" data-gw-blog-nav>${escHtml(t.nav)}</a>`));
    out = out.replace("</head>", () => marked(`<link rel="stylesheet" href="${BLOG_HOME_CSS}?v=${BLOG_CACHE_VERSION}">`) + "</head>");
  }
  return out;
}
// What the tools compare: the page without the pieces above (the file itself).
export function withoutBlogHome(html) {
  return String(html ?? "").replace(/<!--GWH-BLOG-->[\s\S]*?<!--\/GWH-BLOG-->/g, "");
}

// The answer of a blog address (null for any other address). isGr: the page is gearworld.gr's (Greek rows), else the
// Hub's (English rows). One copy per page for 5 minutes (Cache API); HEAD answers without a body.
export async function blogResponse(request, env, ctx, isGr, opts = {}) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  // L361: the style of the home page card (a file of the Hub's own address, so the page's CSP allows it).
  if (url.pathname === BLOG_HOME_CSS) {
    return new Response(request.method === "HEAD" ? null : BLOG_HOME_STYLE, {
      headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" }
    });
  }
  // L378: the sitemap of the Hub's blog. A busy database = 503 that no cache keeps, never an empty list for Google.
  if (url.pathname === BLOG_SITEMAP_PATH && !isGr) {
    let xml = "";
    try { xml = await blogSitemapXml(env && env.gear_world_registry, londonDay(opts.now || new Date())); } catch (err) {
      console.error("blog sitemap read failed", err && err.message);
      return new Response(null, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "300" } });
    }
    if (xml) {
      return new Response(request.method === "HEAD" ? null : xml, {
        headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" }
      });
    }
  }
  let route = blogRoute(url.pathname);
  if (!route) return null;
  // L363: the translations are the Hub's only; on gearworld.gr their addresses are a 404 of its Greek blog.
  const tr = route.kind === "langIndex" || route.kind === "langArticle" || (route.kind === "redirect" && /^\/blog\/[a-z]{2}\//.test(route.to) && BLOG_TR_LANGS.includes(route.to.slice(6, 8)));
  if (tr && isGr) route = { kind: "missing", path: url.pathname };
  const ed = route.kind === "langIndex" || route.kind === "langArticle" ? blogTrEdition(route.lang) : blogEdition(isGr ? "el" : "en");
  if (route.kind === "redirect") return new Response(null, { status: 301, headers: { Location: route.to, "Cache-Control": "public, max-age=3600" } });
  const html = (text, status, cache) => new Response(request.method === "HEAD" ? null : text, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cache, "Content-Language": ed.htmlLang, "X-Content-Type-Options": "nosniff" }
  });
  if (route.kind === "missing") return html(notFoundHtml(ed, route.path), 404, "public, max-age=300");
  const cache = opts.cache === undefined ? (typeof caches !== "undefined" ? caches.default : null) : opts.cache;
  const key = new Request(`${ed.origin}/__blog-${BLOG_CACHE_VERSION}-${ed.lang}${route.path}`, { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) return html(await hit.text(), Number(hit.headers.get("X-GW-Blog-Status")) || 200, `public, max-age=${BLOG_CACHE_SECONDS}`);
    } catch (_) { /* no copy */ }
  }
  const db = env && env.gear_world_registry;
  const today = londonDay(opts.now || new Date());
  let text;
  let status = 200;
  try {
    if (route.kind === "index") {
      text = blogIndexHtml(ed, await listArticles(db, ed.lang, today), isGr ? [] : await blogLanguages(db, today));
    } else if (route.kind === "langIndex") {
      text = blogIndexHtml(ed, await listArticles(db, ed.lang, today, BLOG_LIMITS.list, { translation: true }), await blogLanguages(db, today));
    } else {
      const translation = route.kind === "langArticle";
      const a = await getArticle(db, ed.lang, route.slug, today, { translation });
      const refs = a ? productRefs(a.body) : [];
      // L363: the versions in other languages, on the Hub only (gearworld.gr is not translated).
      const versions = a && !isGr ? await articleVersions(db, translation ? a.translationOf : (ed.lang === "en" ? a.slug : ""), today) : [];
      if (a) text = blogArticleHtml(ed, a, refs.length ? await blogProducts(refs, ed, opts.fetcher || fetch) : new Map(), versions);
      else { text = notFoundHtml(ed, route.path); status = 404; }
    }
  } catch (err) {
    console.error("blog read failed", err && err.message);
    return html(shell(ed, { title: ed.busy, description: ed.busy, path: route.path, robots: "noindex,follow", crumb: `<a href="${baseOf(ed)}">${escHtml(ed.crumb)}</a>`, body: `<h1>${escHtml(ed.busy)}</h1>` }), 503, "no-store");
  }
  if (cache) {
    const put = cache.put(key, new Response(text, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=${BLOG_CACHE_SECONDS}`, "X-GW-Blog-Status": String(status) } })).catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put);
  }
  return html(text, status, `public, max-age=${BLOG_CACHE_SECONDS}`);
}
