/* Gear World Hub: the new look of 7 Dec 2026 (owner, 4-5 Dec 2026: proposals 3 "home", 3b "search" and 4 "My list";
   lessons L282). This script only adds to the page; search, gift finder, voice, camera, sign-up and consent keep their
   own scripts.
   - One product card for the search, the gift finder, the photo search, the picks and My list (window.GWH_card). Every
     link of a card opens the product's own page on its Gear World site, never a retailer: the Hub itself has no
     affiliate links (affiliate disclosure, L22, L222). "View product", never "View at <retailer>" or "Buy" (L101).
   - "+ Save" keeps a product in "My list" (/my-list/): only in this browser (localStorage "gwh-my-list", at most 100
     products), never a cookie, never sent anywhere. No quantity, no total (L101: a list, not a basket).
   - "Settings" in the header: page colours Light (first, owner 6 Dec 2026) or Dark, kept in this browser (localStorage
     "gwh-theme", applied before the page shows by theme.js).
   - «Picked from N Gear Worlds» (/api/picks): one search per Gear World chosen by us, answered by the site for the
     visitor's country; next to the search, 4 at a time with arrows (owner 6/12/2026, idea A), tabs by Gear World, no
     timer, nothing moves by itself (L35).
   Texts of the 12 languages are here, one line per text in the order of LOCALES. No red or green (L35). */
(() => {
  "use strict";

  const LOCALES = ["en-GB", "el-GR", "de-DE", "fr-FR", "it-IT", "es-ES", "pt-PT", "nl-NL", "sq-AL", "ro-RO", "ru-RU", "pl-PL"];

  const T = {
    myList: ["My list", "Η λίστα μου", "Meine Liste", "Ma liste", "La mia lista", "Mi lista", "A minha lista", "Mijn lijst", "Lista ime", "Lista mea", "Мой список", "Moja lista"],
    listCount: ["My list: {count} products", "Η λίστα μου: {count} προϊόντα", "Meine Liste: {count} Produkte", "Ma liste : {count} produits", "La mia lista: {count} prodotti", "Mi lista: {count} productos", "A minha lista: {count} produtos", "Mijn lijst: {count} producten", "Lista ime: {count} produkte", "Lista mea: {count} produse", "Мой список: товаров {count}", "Moja lista: produkty {count}"],
    settings: ["Settings", "Ρυθμίσεις", "Einstellungen", "Paramètres", "Impostazioni", "Ajustes", "Definições", "Instellingen", "Cilësimet", "Setări", "Настройки", "Ustawienia"],
    colours: ["Page colours", "Χρώματα σελίδας", "Seitenfarben", "Couleurs de la page", "Colori della pagina", "Colores de la página", "Cores da página", "Paginakleuren", "Ngjyrat e faqes", "Culorile paginii", "Цвета страницы", "Kolory strony"],
    dark: ["Dark", "Σκούρο", "Dunkel", "Sombre", "Scuro", "Oscuro", "Escuro", "Donker", "E errët", "Întunecat", "Тёмная", "Ciemny"],
    light: ["Light", "Λευκό", "Hell", "Clair", "Chiaro", "Claro", "Claro", "Licht", "E çelët", "Luminos", "Светлая", "Jasny"],
    deviceOnly: ["Saved in this browser only, never in a cookie.", "Αποθηκεύεται μόνο σε αυτό το πρόγραμμα περιήγησης, ποτέ σε cookie.", "Nur in diesem Browser gespeichert, nie in einem Cookie.", "Enregistré uniquement dans ce navigateur, jamais dans un cookie.", "Salvato solo in questo browser, mai in un cookie.", "Se guarda solo en este navegador, nunca en una cookie.", "Guardado apenas neste navegador, nunca num cookie.", "Alleen in deze browser bewaard, nooit in een cookie.", "Ruhet vetëm në këtë shfletues, kurrë në një cookie.", "Salvat doar în acest browser, niciodată într-un cookie.", "Сохраняется только в этом браузере, никогда в cookie.", "Zapisane tylko w tej przeglądarce, nigdy w pliku cookie."],
    // L384 (owner, 27 Dec 2026): «Stop notifications» moved from the home card to Settings.
    notifications: ["Notifications", "Ειδοποιήσεις", "Benachrichtigungen", "Notifications", "Notifiche", "Notificaciones", "Notificações", "Meldingen", "Njoftimet", "Notificări", "Уведомления", "Powiadomienia"],
    stopNotify: ["Stop notifications", "Σταμάτησέ τες", "Benachrichtigungen beenden", "Arrêter les notifications", "Interrompi le notifiche", "Detener las notificaciones", "Parar as notificações", "Meldingen stoppen", "Ndalo njoftimet", "Oprește notificările", "Отключить уведомления", "Wyłącz powiadomienia"],
    notifyStopped: ["Stopped. No more notifications.", "Σταμάτησαν. Δεν θα έρθει άλλη ειδοποίηση.", "Beendet. Sie bekommen keine Benachrichtigungen mehr.", "C'est arrêté. Plus aucune notification.", "Fatto. Nessun'altra notifica.", "Hecho. No recibirá más notificaciones.", "Feito. Não receberá mais notificações.", "Gestopt. Geen meldingen meer.", "U ndal. Nuk do të vijnë më njoftime.", "Gata. Nu mai primiți notificări.", "Готово. Уведомлений больше не будет.", "Gotowe. Nie będzie więcej powiadomień."],
    notifyError: ["That did not work. Please try again later.", "Δεν έγινε. Δοκίμασε ξανά αργότερα.", "Das hat nicht geklappt. Bitte später erneut versuchen.", "Cela n'a pas fonctionné. Réessayez plus tard.", "Non ha funzionato. Riprova più tardi.", "No ha funcionado. Inténtelo más tarde.", "Não funcionou. Tente mais tarde.", "Dat lukte niet. Probeer het later opnieuw.", "Nuk funksionoi. Provoni përsëri më vonë.", "Nu a funcționat. Încercați mai târziu.", "Не получилось. Попробуйте позже.", "Nie udało się. Spróbuj ponownie później."],
    save: ["+ Save", "+ Αποθήκευση", "+ Merken", "+ Enregistrer", "+ Salva", "+ Guardar", "+ Guardar", "+ Bewaren", "+ Ruaj", "+ Salvează", "+ Сохранить", "+ Zapisz"],
    saved: ["✓ Saved", "✓ Αποθηκεύτηκε", "✓ Gemerkt", "✓ Enregistré", "✓ Salvato", "✓ Guardado", "✓ Guardado", "✓ Bewaard", "✓ U ruajt", "✓ Salvat", "✓ Сохранено", "✓ Zapisano"],
    remove: ["Remove", "Αφαίρεση", "Entfernen", "Retirer", "Rimuovi", "Quitar", "Remover", "Verwijderen", "Hiq", "Elimină", "Убрать", "Usuń"],
    view: ["View product", "Δείτε το προϊόν", "Produkt ansehen", "Voir le produit", "Vedi il prodotto", "Ver el producto", "Ver o produto", "Bekijk product", "Shiko produktin", "Vezi produsul", "Смотреть товар", "Zobacz produkt"],
    checked: ["Price checked {date}", "Έλεγχος τιμής {date}", "Preis geprüft am {date}", "Prix vérifié le {date}", "Prezzo verificato il {date}", "Precio comprobado el {date}", "Preço verificado a {date}", "Prijs gecontroleerd op {date}", "Çmimi u kontrollua më {date}", "Preț verificat pe {date}", "Цена проверена {date}", "Cena sprawdzona {date}"],
    picksTitle: ["Picked from {count} of our sites", "Επιλογές από {count} ιστοσελίδες μας", "Ausgewählt aus {count} unserer Websites", "Sélectionnés sur {count} de nos sites", "Scelti da {count} dei nostri siti", "Elegidos de {count} de nuestros sitios", "Escolhidos de {count} dos nossos sites", "Gekozen uit {count} van onze websites", "Të zgjedhura nga {count} faqe tona", "Alese de pe {count} dintre site-urile noastre", "Подборка с {count} наших сайтов", "Wybrane z {count} naszych stron"],
    picksSub: ["From the Gear World sites, for your country. You buy at the retailer, at its price.", "Από τις ιστοσελίδες του Gear World, για τη χώρα σας. Αγοράζετε από το κατάστημα, στη δική του τιμή.", "Von den Gear-World-Seiten, für Ihr Land. Sie kaufen beim Händler, zu dessen Preis.", "Depuis les sites Gear World, pour votre pays. Vous achetez chez le marchand, à son prix.", "Dai siti Gear World, per il tuo paese. Acquisti dal venditore, al suo prezzo.", "De los sitios Gear World, para tu país. Compras al vendedor, a su precio.", "Dos sites Gear World, para o seu país. Compra ao vendedor, ao preço dele.", "Van de Gear World-sites, voor uw land. U koopt bij de verkoper, tegen diens prijs.", "Nga faqet Gear World, për vendin tuaj. Blini te shitësi, me çmimin e tij.", "De pe site-urile Gear World, pentru țara dumneavoastră. Cumpărați de la comerciant, la prețul lui.", "С сайтов Gear World, для вашей страны. Вы покупаете у продавца по его цене.", "Ze stron Gear World, dla Twojego kraju. Kupujesz u sprzedawcy, po jego cenie."],
    picksPrev: ["Previous products", "Προηγούμενα προϊόντα", "Vorherige Produkte", "Produits précédents", "Prodotti precedenti", "Productos anteriores", "Produtos anteriores", "Vorige producten", "Produktet e mëparshme", "Produsele anterioare", "Предыдущие товары", "Poprzednie produkty"],
    picksNext: ["Next products", "Επόμενα προϊόντα", "Nächste Produkte", "Produits suivants", "Prodotti successivi", "Productos siguientes", "Produtos seguintes", "Volgende producten", "Produktet e radhës", "Produsele următoare", "Следующие товары", "Następne produkty"],
    tabAll: ["All", "Όλα", "Alle", "Tout", "Tutti", "Todo", "Tudo", "Alles", "Të gjitha", "Toate", "Все", "Wszystkie"],
    listSummary: ["Products: {products} · Retailers: {stores} · Sites: {worlds}", "Προϊόντα: {products} · Καταστήματα: {stores} · Ιστοσελίδες: {worlds}", "Produkte: {products} · Händler: {stores} · Websites: {worlds}", "Produits : {products} · Marchands : {stores} · Sites : {worlds}", "Prodotti: {products} · Venditori: {stores} · Siti: {worlds}", "Productos: {products} · Vendedores: {stores} · Sitios: {worlds}", "Produtos: {products} · Vendedores: {stores} · Sites: {worlds}", "Producten: {products} · Verkopers: {stores} · Websites: {worlds}", "Produkte: {products} · Shitës: {stores} · Faqe: {worlds}", "Produse: {products} · Comercianți: {stores} · Site-uri: {worlds}", "Товары: {products} · Продавцы: {stores} · Сайты: {worlds}", "Produkty: {products} · Sprzedawcy: {stores} · Strony: {worlds}"],
    listNote: ["You buy at each retailer, at its price. We may earn a commission.", "Αγοράζετε από κάθε κατάστημα, στη δική του τιμή. Μπορεί να κερδίσουμε προμήθεια.", "Sie kaufen bei jedem Händler zu dessen Preis. Wir erhalten eventuell eine Provision.", "Vous achetez chez chaque marchand, à son prix. Nous pouvons percevoir une commission.", "Acquisti da ogni venditore, al suo prezzo. Potremmo ricevere una commissione.", "Compras a cada vendedor, a su precio. Podemos recibir una comisión.", "Compra a cada vendedor, ao preço dele. Podemos receber uma comissão.", "U koopt bij elke verkoper, tegen diens prijs. Wij kunnen een commissie ontvangen.", "Blini te çdo shitës, me çmimin e tij. Mund të fitojmë një komision.", "Cumpărați de la fiecare comerciant, la prețul lui. Putem primi un comision.", "Вы покупаете у каждого продавца по его цене. Мы можем получить комиссию.", "Kupujesz u każdego sprzedawcy, po jego cenie. Możemy otrzymać prowizję."],
    howItWorks: ["How this works", "Πώς λειτουργεί", "So funktioniert es", "Comment ça marche", "Come funziona", "Cómo funciona", "Como funciona", "Hoe het werkt", "Si funksionon", "Cum funcționează", "Как это работает", "Jak to działa"],
    listEmpty: ["Your list is empty. Press “+ Save” on any product to keep it here.", "Η λίστα σας είναι άδεια. Πατήστε «+ Αποθήκευση» σε ένα προϊόν για να το κρατήσετε εδώ.", "Ihre Liste ist leer. Tippen Sie bei einem Produkt auf „+ Merken“, um es hier zu behalten.", "Votre liste est vide. Appuyez sur « + Enregistrer » sur un produit pour le garder ici.", "La tua lista è vuota. Premi «+ Salva» su un prodotto per tenerlo qui.", "Tu lista está vacía. Pulsa «+ Guardar» en un producto para tenerlo aquí.", "A sua lista está vazia. Toque em «+ Guardar» num produto para o manter aqui.", "Uw lijst is leeg. Tik bij een product op ‘+ Bewaren’ om het hier te houden.", "Lista juaj është bosh. Shtypni «+ Ruaj» te një produkt për ta mbajtur këtu.", "Lista dumneavoastră este goală. Apăsați „+ Salvează” la un produs pentru a-l păstra aici.", "Ваш список пуст. Нажмите «+ Сохранить» у товара, чтобы он остался здесь.", "Twoja lista jest pusta. Naciśnij „+ Zapisz” przy produkcie, aby go tu zachować."],
    atStore: ["At {name}", "Κατάστημα: {name}", "Bei {name}", "Chez {name}", "Da {name}", "En {name}", "Em {name}", "Bij {name}", "Shitësi: {name}", "La {name}", "Продавец: {name}", "Sprzedawca: {name}"],
    savedOn: ["Saved on {name}", "Αποθηκεύτηκε από το {name}", "Gemerkt auf {name}", "Enregistré sur {name}", "Salvato da {name}", "Guardado desde {name}", "Guardado a partir de {name}", "Bewaard van {name}", "Ruajtur nga {name}", "Salvat de pe {name}", "Сохранено с {name}", "Zapisano z {name}"],
    viewedToday: ["Viewed today", "Το είδατε σήμερα", "Heute angesehen", "Vu aujourd'hui", "Visto oggi", "Visto hoy", "Visto hoje", "Vandaag bekeken", "Parë sot", "Văzut azi", "Просмотрено сегодня", "Obejrzane dziś"],
    viewedOn: ["Viewed {date}", "Το είδατε {date}", "Angesehen am {date}", "Vu le {date}", "Visto il {date}", "Visto el {date}", "Visto a {date}", "Bekeken op {date}", "Parë më {date}", "Văzut pe {date}", "Просмотрено {date}", "Obejrzane {date}"],
    listDevice: ["Your list stays in this browser only. Nothing is sent to Gear World.", "Η λίστα σας μένει μόνο σε αυτό το πρόγραμμα περιήγησης. Τίποτα δεν στέλνεται στο Gear World.", "Ihre Liste bleibt nur in diesem Browser. Nichts wird an Gear World gesendet.", "Votre liste reste uniquement dans ce navigateur. Rien n'est envoyé à Gear World.", "La tua lista resta solo in questo browser. Nulla viene inviato a Gear World.", "Tu lista se queda solo en este navegador. No se envía nada a Gear World.", "A sua lista fica apenas neste navegador. Nada é enviado à Gear World.", "Uw lijst blijft alleen in deze browser. Er wordt niets naar Gear World gestuurd.", "Lista juaj mbetet vetëm në këtë shfletues. Asgjë nuk dërgohet te Gear World.", "Lista dumneavoastră rămâne doar în acest browser. Nu se trimite nimic către Gear World.", "Ваш список хранится только в этом браузере. Ничего не отправляется в Gear World.", "Twoja lista zostaje tylko w tej przeglądarce. Nic nie jest wysyłane do Gear World."],
    backHub: ["← Search all our sites", "← Αναζήτηση σε όλες τις ιστοσελίδες μας", "← Alle unsere Websites durchsuchen", "← Chercher sur tous nos sites", "← Cerca in tutti i nostri siti", "← Buscar en todos nuestros sitios", "← Pesquisar em todos os nossos sites", "← Zoek op al onze websites", "← Kërko në të gjitha faqet tona", "← Caută pe toate site-urile noastre", "← Искать на всех наших сайтах", "← Szukaj na wszystkich naszych stronach"],
    noImage: ["No image", "Χωρίς εικόνα", "Kein Bild", "Pas d'image", "Nessuna immagine", "Sin imagen", "Sem imagem", "Geen afbeelding", "Pa imazh", "Fără imagine", "Нет изображения", "Brak zdjęcia"]
  };
  // Texts that are the same as in English on purpose (none yet; the tests read this list).
  const SAME_AS_ENGLISH = ["notifications"]; // L384: French «Notifications» is the same word

  // The 13 Gear World sites: a card's link must be an https page of one of them (never a retailer, never /out/ or /go/).
  const SITES = {
    cgw: ["constructiongearworld.com", "Construction Gear World"], mgw: ["mensgearworld.com", "Men's Gear World"],
    wgw: ["womensgearworld.com", "Women's Gear World"], kgw: ["kidsgearworld.com", "Kids' Gear World"],
    hgw: ["homegearworld.com", "Home Gear World"], ggw: ["gardengearworld.com", "Garden Gear World"],
    tgw: ["technologygearworld.com", "Technology Gear World"], agw: ["cargearworld.com", "Car Gear World"],
    vgw: ["travelgearworld.com", "Travel Gear World"], sgw: ["sportygearworld.com", "Sporty Gear World"],
    bgw: ["bikergearworld.com", "Biker Gear World"], pgw: ["gaminggearworld.com", "Gaming Gear World"],
    zgw: ["petsgearworld.com", "Pets Gear World"]
  };
  const LIST_KEY = "gwh-my-list";
  const THEME_KEY = "gwh-theme";
  const MAX_ITEMS = 100;

  // ---------- language: the Hub's own choice (translations.js), else the visitor's saved choice, else their country's
  function locale() {
    if (typeof window.GWH_getLocale === "function") {
      const l = window.GWH_getLocale();
      if (LOCALES.includes(l)) return l;
    }
    let lang = "";
    let chosen = false;
    try { lang = localStorage.getItem("gwh-language") || ""; chosen = localStorage.getItem("gwh-language-chosen") === "1"; } catch (_) { lang = ""; }
    if (!LOCALES.includes(lang) || (lang === "en-GB" && !chosen)) {
      const byCountry = typeof document !== "undefined" && document.documentElement ? document.documentElement.getAttribute("data-country-lang") || "" : "";
      lang = LOCALES.includes(byCountry) ? byCountry : "en-GB";
    }
    return lang;
  }
  function tx(key, vars) {
    const list = T[key];
    const i = LOCALES.indexOf(locale());
    let value = list ? (list[i >= 0 ? i : 0] || list[0]) : key;
    for (const [k, v] of Object.entries(vars || {})) value = value.split(`{${k}}`).join(String(v));
    return value;
  }
  function esc(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  // A text with {name}: the name (a retailer or a Gear World) goes in its own <span translate="no">.
  function withName(key, name) {
    return esc(tx(key, { name: "\u0000" })).split("\u0000").join(`<span translate="no">${esc(name)}</span>`);
  }
  function money(amount, currency) {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return "";
    const code = /^[A-Z]{3}$/.test(String(currency || "").toUpperCase()) ? String(currency).toUpperCase() : "GBP";
    try { return new Intl.NumberFormat(locale(), { style: "currency", currency: code }).format(n); } catch (_) { return `${n.toFixed(2)} ${code}`; }
  }
  function isDay(day) { return /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(String(day || "")); }
  function dayText(day) {
    if (!isDay(day)) return "";
    try { return new Date(`${day}T12:00:00Z`).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); } catch (_) { return day; }
  }
  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  // A link of a card: an https page of the product's own Gear World site, never /out/ or /go/ (the Hub has no affiliate links).
  function siteLink(url, site) {
    const entry = SITES[String(site || "").toLowerCase()];
    if (!entry) return "";
    let u;
    try { u = new URL(String(url || "")); } catch (_) { return ""; }
    if (u.protocol !== "https:" || u.hostname.replace(/^www\./, "") !== entry[0] || /^\/(out|go)\//i.test(u.pathname) || u.username || u.password) return "";
    return u.toString();
  }
  function httpsImage(url) {
    return /^https:\/\/[^\s"'<>]+$/.test(String(url || "")) ? String(url) : "";
  }

  // ---------- My list: products the visitor saved, in this browser only
  function cleanItem(x) {
    if (!x || typeof x !== "object") return null;
    const site = String(x.site || "").toLowerCase();
    const id = String(x.id === undefined || x.id === null ? "" : x.id);
    const url = siteLink(x.url, site);
    const name = String(x.name || "").trim().slice(0, 300);
    if (!SITES[site] || !/^\d{1,12}$/.test(id) || !url || !name) return null;
    const price = Number(x.price);
    return {
      site, id, url, name,
      brand: String(x.brand || "").slice(0, 120),
      retailer: String(x.retailer || "").slice(0, 120),
      price: Number.isFinite(price) && price > 0 ? price : null,
      currency: /^[A-Z]{3}$/.test(String(x.currency || "")) ? String(x.currency) : "",
      image: httpsImage(x.image),
      checked: isDay(x.checked) ? x.checked : "",
      delivers: Array.isArray(x.delivers) ? x.delivers.filter(c => /^([A-Z]{2}|WORLD)$/.test(String(c))).slice(0, 40) : [],
      saved: isDay(x.saved) ? x.saved : today(),
      opened: isDay(x.opened) ? x.opened : ""
    };
  }
  function readList() {
    try {
      const raw = JSON.parse(localStorage.getItem(LIST_KEY) || "[]");
      return Array.isArray(raw) ? raw.map(cleanItem).filter(Boolean).slice(0, MAX_ITEMS) : [];
    } catch (_) { return []; }
  }
  function writeList(list) {
    try { localStorage.setItem(LIST_KEY, JSON.stringify(list.slice(0, MAX_ITEMS))); } catch (_) { /* private mode: nothing kept */ }
    updateCount();
    try { window.dispatchEvent(new CustomEvent("gwh-list-change")); } catch (_) { /* old browser */ }
  }
  const keyOf = (site, id) => `${String(site).toLowerCase()}:${String(id)}`;
  function inList(key) { return readList().some(x => keyOf(x.site, x.id) === key); }
  function itemFrom(p) {
    if (!p || typeof p !== "object") return null;
    const site = String(p.site || "").toLowerCase();
    return cleanItem({
      site, id: p.id, url: siteLink(p.page_url, site) || siteLink(p.product_url, site),
      name: p.product_name, brand: p.brand, retailer: p.retailer, price: p.price, currency: p.currency,
      image: p.image_url, checked: p.checked_at, delivers: p.delivers_to, saved: today()
    });
  }

  // ---------- the product card
  const cardData = new Map();
  function worldTitle(site) {
    const code = String(site || "").toUpperCase();
    const el = typeof document !== "undefined" ? document.querySelector(`[data-world="${code}"] .gwh-image-world-title`) : null;
    const title = el ? el.textContent.trim() : "";
    return title || (SITES[code.toLowerCase()] ? SITES[code.toLowerCase()][1] : code);
  }
  function saveButton(key) {
    const on = inList(key);
    return `<button type="button" class="gwh3-save" data-gwh3-save="${esc(key)}" aria-pressed="${on ? "true" : "false"}">${esc(tx(on ? "saved" : "save"))}</button>`;
  }
  // opts.tile: the small card of the picks (2 per row on the phone); otherwise a row (search, gift finder, photo search).
  function card(p, opts) {
    const item = itemFrom(p);
    if (!item) return "";
    const key = keyOf(item.site, item.id);
    cardData.set(key, item);
    const tile = Boolean(opts && opts.tile);
    const img = item.image
      ? `<img src="${esc(item.image)}" alt="" loading="lazy" decoding="async">`
      : `<span class="gwh3-noimg">${esc(tx("noImage"))}</span>`;
    const meta = [item.brand && !tile ? `<span>${esc(item.brand)}</span>` : "", item.retailer ? `<span translate="no">${esc(item.retailer)}</span>` : ""].filter(Boolean).join(" · ");
    const ship = typeof window.GWH_deliveryHtml === "function" ? window.GWH_deliveryHtml(p) : "";
    const price = money(item.price, item.currency);
    const checked = item.checked ? `<span class="gwh3-checked">${esc(tx("checked", { date: dayText(item.checked) }))}</span>` : "";
    return `
      <div class="gwh3-card${tile ? " gwh3-tile" : ""}" data-gwh3-key="${esc(key)}">
        <a class="gwh3-card-img" href="${esc(item.url)}" tabindex="-1" aria-hidden="true">${img}</a>
        <div class="gwh3-card-body">
          <span class="gwh3-badge"><span translate="no">${esc(item.site.toUpperCase())}</span> · ${esc(worldTitle(item.site))}</span>
          <a class="gwh3-card-name" href="${esc(item.url)}">${esc(item.name)}</a>
          ${meta ? `<div class="gwh3-card-meta">${meta}</div>` : ""}
          ${ship}
          <div class="gwh3-card-price">${price ? `<strong>${esc(price)}</strong>` : ""}${checked}</div>
          <div class="gwh3-card-actions">
            <a class="gwh3-view" href="${esc(item.url)}">${esc(tx("view"))} <span aria-hidden="true">→</span></a>
            ${saveButton(key)}
          </div>
        </div>
      </div>`;
  }

  function refreshSaveButtons(root) {
    const list = readList();
    const keys = new Set(list.map(x => keyOf(x.site, x.id)));
    (root || document).querySelectorAll("[data-gwh3-save]").forEach(b => {
      const on = keys.has(b.getAttribute("data-gwh3-save"));
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.textContent = tx(on ? "saved" : "save");
    });
  }
  function toggleSave(key) {
    const list = readList();
    const at = list.findIndex(x => keyOf(x.site, x.id) === key);
    if (at >= 0) list.splice(at, 1);
    else {
      const item = cardData.get(key);
      if (!item) return;
      list.unshift({ ...item, saved: today() });
    }
    writeList(list);
    refreshSaveButtons();
  }
  // "Viewed today" in My list, when the visitor opens a saved product's page.
  function markOpened(key) {
    const list = readList();
    const item = list.find(x => keyOf(x.site, x.id) === key);
    if (!item) return;
    item.opened = today();
    writeList(list);
  }

  function updateCount() {
    const n = readList().length;
    document.querySelectorAll("[data-gwh3-count]").forEach(el => { el.textContent = String(n); el.hidden = n === 0; });
    document.querySelectorAll("[data-gwh3-list-link]").forEach(a => a.setAttribute("aria-label", tx("listCount", { count: n })));
  }

  // ---------- page colours
  function currentTheme() { return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark"; }
  // Saved only when the visitor picks one in Settings (the cookies page: "whether you chose"); light is shown without it.
  function setTheme(theme, chosen) {
    const light = theme === "light";
    if (light) document.documentElement.setAttribute("data-theme", "light");
    else document.documentElement.removeAttribute("data-theme");
    if (chosen) { try { localStorage.setItem(THEME_KEY, light ? "light" : "dark"); } catch (_) { /* private mode: this page only */ } }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", light ? "#f4f6fa" : "#08111f");
    document.querySelectorAll("[data-gwh3-theme]").forEach(b => b.setAttribute("aria-checked", b.getAttribute("data-gwh3-theme") === (light ? "light" : "dark") ? "true" : "false"));
  }
  function setupSettings() {
    const btn = document.getElementById("gwh3SettingsBtn");
    const panel = document.getElementById("gwh3SettingsPanel");
    if (!btn || !panel) return;
    const close = () => { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); };
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = panel.hidden;
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    panel.addEventListener("click", (e) => {
      e.stopPropagation();
      const choice = e.target && e.target.closest ? e.target.closest("[data-gwh3-theme]") : null;
      if (choice) setTheme(choice.getAttribute("data-gwh3-theme"), true);
    });
    document.addEventListener("click", () => { if (!panel.hidden) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { close(); btn.focus(); } });
    setTheme(currentTheme());
  }

  // ---------- texts of the page (data-gwh3="key")
  function fillTexts() {
    // The My list page has no translations.js: its language and title come from here.
    if (document.body && document.body.classList.contains("gwh3-list-body")) {
      document.documentElement.setAttribute("lang", locale());
      // L293: only «Gear World» on gearworld.gr.
      document.title = `${tx("myList")} \u2013 ${document.documentElement.getAttribute("data-gw-edition") === "gr" ? "Gear World" : "Gear World Hub"}`;
    }
    document.querySelectorAll("[data-gwh3]").forEach(el => { el.textContent = tx(el.getAttribute("data-gwh3")); });
    document.querySelectorAll("[data-gwh3-aria]").forEach(el => el.setAttribute("aria-label", tx(el.getAttribute("data-gwh3-aria"))));
    updateCount();
  }

  // ---------- «Picked from N Gear Worlds» (home page): next to the search, 4 products at a time (owner, 6/12/2026, idea A:
  // the first screen shows products with their prices); the arrows show the next 4, nothing turns by itself (L35).
  const PICKS_PER_PAGE = 4;
  const picks = { results: [], tab: "all", page: 0, loaded: false, badImages: new Set() };
  function renderPicks() {
    const section = document.getElementById("gwh3Picks");
    const tabs = document.getElementById("gwh3PickTabs");
    const grid = document.getElementById("gwh3PickGrid");
    const title = document.getElementById("gwh3PicksTitle");
    if (!section || !tabs || !grid || !title) return;
    // A product whose picture the retailer does not let other sites show (it fails in the browser) makes room for the next one.
    const usable = picks.results.filter(p => !picks.badImages.has(keyOf(p.site, p.id)));
    const sites = [];
    for (const p of usable) if (!sites.includes(p.site)) sites.push(p.site);
    if (!picks.loaded || sites.length < 2) { section.hidden = true; return; }
    section.hidden = false;
    title.textContent = tx("picksTitle", { count: sites.length });
    if (picks.tab !== "all" && !sites.includes(picks.tab)) picks.tab = "all";
    tabs.innerHTML = ["all", ...sites].map(s => {
      const label = s === "all" ? esc(tx("tabAll")) : esc(worldTitle(s));
      return `<button type="button" class="gwh2-chip" data-gwh3-tab="${esc(s)}" aria-pressed="${picks.tab === s ? "true" : "false"}">${label}</button>`;
    }).join("");
    // "All": one product of each Gear World in turn (the first of each, then the second...); a Gear World's tab: its products.
    // Country first (7/12/2026): the products that deliver to the visitor's country (delivers_here) come before the rest.
    const inTurn = (lists) => { const out = []; for (let i = 0; lists.some(l => l[i]); i++) for (const l of lists) if (l[i]) out.push(l[i]); return out; };
    let shown = [];
    if (picks.tab === "all") {
      const bySite = sites.map(s => usable.filter(p => p.site === s));
      shown = [...inTurn(bySite.map(l => l.filter(p => p.delivers_here === true))), ...inTurn(bySite.map(l => l.filter(p => p.delivers_here !== true)))];
    } else {
      const mine = usable.filter(p => p.site === picks.tab);
      shown = [...mine.filter(p => p.delivers_here === true), ...mine.filter(p => p.delivers_here !== true)];
    }
    const pages = Math.max(1, Math.ceil(shown.length / PICKS_PER_PAGE));
    picks.page = ((picks.page % pages) + pages) % pages;
    const from = picks.page * PICKS_PER_PAGE;
    grid.innerHTML = shown.slice(from, from + PICKS_PER_PAGE).map(p => card(p, { tile: true })).join("");
    const pager = document.getElementById("gwh3PickPager");
    if (pager) {
      pager.hidden = pages < 2;
      pager.innerHTML = pages < 2 ? "" : `
        <button type="button" class="gwh2-round" data-gwh3-page="-1" aria-label="${esc(tx("picksPrev"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <span class="gwh2-slide-count">${picks.page + 1} / ${pages}</span>
        <button type="button" class="gwh2-round" data-gwh3-page="1" aria-label="${esc(tx("picksNext"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
    }
  }
  async function loadPicks() {
    if (!document.getElementById("gwh3Picks") || typeof fetch !== "function") return;
    try {
      const r = await fetch("/api/picks", { headers: { Accept: "application/json" } });
      const data = r.ok ? await r.json() : null;
      picks.results = data && data.ok && Array.isArray(data.results) ? data.results.filter(p => itemFrom(p)) : [];
    } catch (_) {
      picks.results = [];
    }
    picks.loaded = true;
    renderPicks();
  }

  // ---------- the "My list" page (/my-list/)
  const listView = { store: "" };
  function renderListPage() {
    const box = document.getElementById("gwh3List");
    if (!box) return;
    const summary = document.getElementById("gwh3ListSummary");
    const chips = document.getElementById("gwh3ListStores");
    const list = readList();
    const stores = [];
    for (const x of list) { const s = x.retailer || x.site.toUpperCase(); if (!stores.includes(s)) stores.push(s); }
    const worlds = new Set(list.map(x => x.site));
    if (summary) summary.textContent = list.length ? tx("listSummary", { products: list.length, stores: stores.length, worlds: worlds.size }) : "";
    if (listView.store && !stores.includes(listView.store)) listView.store = "";
    if (chips) {
      chips.hidden = stores.length < 2;
      chips.innerHTML = stores.length < 2 ? "" : [["", tx("tabAll"), list.length]].concat(stores.map(s => [s, s, list.filter(x => (x.retailer || x.site.toUpperCase()) === s).length]))
        .map(([value, label, n]) => `<button type="button" class="gwh2-chip" data-gwh3-store="${esc(value)}" aria-pressed="${listView.store === value ? "true" : "false"}"${value ? ' translate="no"' : ""}>${esc(label)} (${n})</button>`).join("");
    }
    if (!list.length) { box.innerHTML = `<p class="gwh3-list-empty">${esc(tx("listEmpty"))}</p>`; return; }
    const groups = stores.filter(s => !listView.store || s === listView.store);
    box.innerHTML = groups.map(s => {
      const items = list.filter(x => (x.retailer || x.site.toUpperCase()) === s);
      return `<section class="gwh3-group"><h2>${withName("atStore", s)} <span class="gwh3-group-n">(${items.length})</span></h2>${items.map(listRow).join("")}</section>`;
    }).join("");
  }
  function listRow(x) {
    const key = keyOf(x.site, x.id);
    const price = money(x.price, x.currency);
    const viewed = x.opened ? (x.opened === today() ? tx("viewedToday") : tx("viewedOn", { date: dayText(x.opened) })) : "";
    const img = x.image ? `<img src="${esc(x.image)}" alt="" loading="lazy" decoding="async">` : `<span class="gwh3-noimg">${esc(tx("noImage"))}</span>`;
    return `
      <div class="gwh3-card" data-gwh3-key="${esc(key)}">
        <a class="gwh3-card-img" href="${esc(x.url)}" tabindex="-1" aria-hidden="true">${img}</a>
        <div class="gwh3-card-body">
          <a class="gwh3-card-name" href="${esc(x.url)}">${esc(x.name)}</a>
          <div class="gwh3-card-meta">${withName("savedOn", SITES[x.site][1])}</div>
          <div class="gwh3-card-price">${price ? `<strong>${esc(price)}</strong>` : ""}${x.checked ? `<span class="gwh3-checked">${esc(tx("checked", { date: dayText(x.checked) }))}</span>` : ""}</div>
          ${viewed ? `<div class="gwh3-viewed">${esc(viewed)}</div>` : ""}
          <div class="gwh3-card-actions">
            <a class="gwh3-view" href="${esc(x.url)}">${esc(tx("view"))} <span aria-hidden="true">→</span></a>
            <button type="button" class="gwh3-remove" data-gwh3-remove="${esc(key)}">${esc(tx("remove"))}</button>
          </div>
        </div>
      </div>`;
  }

  // A picture that does not load (some retailers block their pictures on other sites): the card says "No image" instead
  // of a broken picture, and a pick makes room for the next product of its Gear World.
  let picksRedraw = null;
  function onImageError(e) {
    const img = e.target;
    if (!img || img.tagName !== "IMG") return;
    const box = img.closest ? img.closest(".gwh3-card-img") : null;
    if (!box) return;
    const holder = box.closest("[data-gwh3-key]");
    if (holder && holder.closest("#gwh3PickGrid")) {
      picks.badImages.add(holder.getAttribute("data-gwh3-key"));
      if (!picksRedraw) picksRedraw = setTimeout(() => { picksRedraw = null; renderPicks(); }, 50);
      return;
    }
    box.innerHTML = `<span class="gwh3-noimg">${esc(tx("noImage"))}</span>`;
  }

  // ---------- one listener for every card on the page
  function onClick(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const save = t.closest("[data-gwh3-save]");
    if (save) { e.preventDefault(); e.stopPropagation(); toggleSave(save.getAttribute("data-gwh3-save")); return; }
    const remove = t.closest("[data-gwh3-remove]");
    if (remove) {
      e.preventDefault();
      writeList(readList().filter(x => keyOf(x.site, x.id) !== remove.getAttribute("data-gwh3-remove")));
      renderListPage();
      return;
    }
    const tab = t.closest("[data-gwh3-tab]");
    if (tab) { picks.tab = tab.getAttribute("data-gwh3-tab"); picks.page = 0; renderPicks(); return; }
    const turn = t.closest("[data-gwh3-page]");
    if (turn) {
      const step = turn.getAttribute("data-gwh3-page");
      picks.page += Number(step);
      renderPicks();
      const again = document.querySelector(`#gwh3PickPager [data-gwh3-page="${step}"]`);
      if (again) again.focus();
      return;
    }
    const store = t.closest("[data-gwh3-store]");
    if (store) { listView.store = store.getAttribute("data-gwh3-store"); renderListPage(); return; }
    const link = t.closest(".gwh3-card a[href]");
    if (link) {
      const holder = link.closest("[data-gwh3-key]");
      if (holder) markOpened(holder.getAttribute("data-gwh3-key"));
    }
  }

  window.GWH_card = card;
  window.GearWorldHubLook = { locales: LOCALES, strings: T, sameAsEnglish: SAME_AS_ENGLISH, sites: SITES, siteLink, cleanItem, itemFrom, card, readList, writeList, listKey: LIST_KEY, themeKey: THEME_KEY, maxItems: MAX_ITEMS };

  function init() {
    fillTexts();
    setupSettings();
    document.addEventListener("click", onClick);
    document.addEventListener("error", onImageError, true);
    document.addEventListener("auxclick", onClick);
    window.addEventListener("storage", (e) => { if (e.key === LIST_KEY) { updateCount(); refreshSaveButtons(); renderListPage(); } });
    window.addEventListener("gwh-language-change", () => setTimeout(() => { fillTexts(); renderPicks(); refreshSaveButtons(); renderListPage(); }, 0));
    renderListPage();
    loadPicks();
  }
  if (typeof document === "undefined") return;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
