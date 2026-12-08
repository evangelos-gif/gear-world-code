/* Gear World Hub - the Christmas strip (chat 1, 7 Dec 2026, lessons L286; the sites' strip is L284). The Worker writes it
   in English at the top of <body> (sites/gwh/worker.js withXmasStrip), only for a visitor whose country still has a
   Royal Mail date of /christmas-delivery/, 9-24 Dec 2026. This script puts it in the visitor's language (their own choice,
   then the language of their country on <html data-country-lang>, then English, as legal.js and translations.js) and
   shows the ×, which hides it in this browser (localStorage, with try/catch). Still: no movement, no blinking. The
   texts are the sites' (sites/<site>/public/assets/i18n), word for word. */
(function () {
  var LOCALES = ["en-GB", "el-GR", "de-DE", "fr-FR", "it-IT", "es-ES", "pt-PT", "nl-NL", "sq-AL", "ro-RO", "ru-RU", "pl-PL"];
  var T = {
    one: ["Christmas delivery to {0}: Royal Mail's last posting date is {1}. Check the retailer's own dates.", "Παράδοση για τα Χριστούγεννα ({0}): η τελευταία ημερομηνία αποστολής της Royal Mail είναι {1}. Ελέγξτε και τις ημερομηνίες του καταστήματος.", "Lieferung bis Weihnachten ({0}): Der letzte Versandtag von Royal Mail ist der {1}. Prüfen Sie auch die Daten des Händlers.", "Livraison pour Noël ({0}) : la dernière date d'envoi de Royal Mail est le {1}. Vérifiez aussi les dates du marchand.", "Consegna per Natale ({0}): l'ultima data di spedizione di Royal Mail è {1}. Controlla anche le date del negozio.", "Entrega por Navidad ({0}): la última fecha de envío de Royal Mail es {1}. Consulta también las fechas de la tienda.", "Entrega para o Natal ({0}): a última data de envio da Royal Mail é {1}. Confirme também as datas da loja.", "Bezorging voor Kerstmis ({0}): de laatste verzenddatum van Royal Mail is {1}. Controleer ook de data van de winkel.", "Dërgesa për Krishtlindje ({0}): data e fundit e dërgimit nga Royal Mail është {1}. Kontrolloni edhe datat e dyqanit.", "Livrare de Crăciun ({0}): ultima dată de expediere Royal Mail este {1}. Verificați și datele magazinului.", "Доставка к Рождеству ({0}): последняя дата отправки Royal Mail — {1}. Проверьте также сроки магазина.", "Dostawa na święta ({0}): ostatni termin nadania Royal Mail to {1}. Sprawdź też terminy sprzedawcy."],
    uk: ["Christmas delivery in the UK: Royal Mail's last posting date is {0}. Check the retailer's own dates.", "Παράδοση για τα Χριστούγεννα στο Ηνωμένο Βασίλειο: η τελευταία ημερομηνία αποστολής της Royal Mail είναι {0}. Ελέγξτε και τις ημερομηνίες του καταστήματος.", "Lieferung bis Weihnachten im Vereinigten Königreich: Der letzte Versandtag von Royal Mail ist der {0}. Prüfen Sie auch die Daten des Händlers.", "Livraison pour Noël au Royaume-Uni : la dernière date d'envoi de Royal Mail est le {0}. Vérifiez aussi les dates du marchand.", "Consegna per Natale nel Regno Unito: l'ultima data di spedizione di Royal Mail è {0}. Controlla anche le date del negozio.", "Entrega por Navidad en el Reino Unido: la última fecha de envío de Royal Mail es {0}. Consulta también las fechas de la tienda.", "Entrega para o Natal no Reino Unido: a última data de envio da Royal Mail é {0}. Confirme também as datas da loja.", "Bezorging voor Kerstmis in het Verenigd Koninkrijk: de laatste verzenddatum van Royal Mail is {0}. Controleer ook de data van de winkel.", "Dërgesa për Krishtlindje në Mbretërinë e Bashkuar: data e fundit e dërgimit nga Royal Mail është {0}. Kontrolloni edhe datat e dyqanit.", "Livrare de Crăciun în Regatul Unit: ultima dată de expediere Royal Mail este {0}. Verificați și datele magazinului.", "Доставка к Рождеству по Великобритании: последняя дата отправки Royal Mail — {0}. Проверьте также сроки магазина.", "Dostawa na święta w Wielkiej Brytanii: ostatni termin nadania Royal Mail to {0}. Sprawdź też terminy sprzedawcy."],
    range: ["Christmas delivery in the UK: Royal Mail's last posting dates are {0} to {1}. Check the retailer's own dates.", "Παράδοση για τα Χριστούγεννα στο Ηνωμένο Βασίλειο: οι τελευταίες ημερομηνίες αποστολής της Royal Mail είναι {0} έως {1}. Ελέγξτε και τις ημερομηνίες του καταστήματος.", "Lieferung bis Weihnachten im Vereinigten Königreich: Die letzten Versandtage von Royal Mail sind {0} bis {1}. Prüfen Sie auch die Daten des Händlers.", "Livraison pour Noël au Royaume-Uni : les dernières dates d'envoi de Royal Mail vont du {0} au {1}. Vérifiez aussi les dates du marchand.", "Consegna per Natale nel Regno Unito: le ultime date di spedizione di Royal Mail vanno dal {0} al {1}. Controlla anche le date del negozio.", "Entrega por Navidad en el Reino Unido: las últimas fechas de envío de Royal Mail van del {0} al {1}. Consulta también las fechas de la tienda.", "Entrega para o Natal no Reino Unido: as últimas datas de envio da Royal Mail vão de {0} a {1}. Confirme também as datas da loja.", "Bezorging voor Kerstmis in het Verenigd Koninkrijk: de laatste verzenddata van Royal Mail zijn {0} tot {1}. Controleer ook de data van de winkel.", "Dërgesa për Krishtlindje në Mbretërinë e Bashkuar: datat e fundit të dërgimit nga Royal Mail janë {0} deri më {1}. Kontrolloni edhe datat e dyqanit.", "Livrare de Crăciun în Regatul Unit: ultimele date de expediere Royal Mail sunt între {0} și {1}. Verificați și datele magazinului.", "Доставка к Рождеству по Великобритании: последние даты отправки Royal Mail — с {0} по {1}. Проверьте также сроки магазина.", "Dostawa na święta w Wielkiej Brytanii: ostatnie terminy nadania Royal Mail to od {0} do {1}. Sprawdź też terminy sprzedawcy."],
    close: ["Close", "Κλείσιμο", "Schließen", "Fermer", "Chiudi", "Cerrar", "Fechar", "Sluiten", "Mbyll", "Închide", "Закрыть", "Zamknij"]
  };
  var KEY = "gwh-xmas-2026";
  var strip = document.querySelector("[data-gwh-xmas]");
  if (!strip) return;
  var closed = false;
  try { closed = localStorage.getItem(KEY) === "closed"; } catch (e) { closed = false; }
  if (closed) { strip.parentNode.removeChild(strip); return; }

  function wanted() {
    var lang = "";
    var chosen = false;
    if (typeof window.GWH_getLocale === "function") {
      try { lang = window.GWH_getLocale() || ""; } catch (e) { lang = ""; }
      if (LOCALES.indexOf(lang) >= 0) return lang;
    }
    try { lang = localStorage.getItem("gwh-language") || ""; chosen = localStorage.getItem("gwh-language-chosen") === "1"; } catch (e) { lang = ""; }
    if (LOCALES.indexOf(lang) < 0 || (lang === "en-GB" && !chosen)) {
      var byCountry = document.documentElement.getAttribute("data-country-lang") || "";
      lang = LOCALES.indexOf(byCountry) >= 0 ? byCountry : "en-GB";
    }
    return lang;
  }
  function day(d, lang) {
    try { return new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d + "T12:00:00Z")); } catch (e) { return d; }
  }
  function land(cc, lang) {
    try { return new Intl.DisplayNames([lang], { type: "region" }).of(cc) || cc; } catch (e) { return cc; }
  }
  function fill(text, a, b) { return text.replace("{0}", a).replace("{1}", b === undefined ? "" : b); }
  var textEl = strip.querySelector("[data-gwh-xmas-text]");
  var close = strip.querySelector("[data-gwh-xmas-close]");
  function render(lang) {
    var i = LOCALES.indexOf(lang);
    if (i < 0) { i = 0; lang = "en-GB"; }
    var cc = strip.getAttribute("data-cc") || "";
    var d0 = strip.getAttribute("data-d0") || "";
    var d1 = strip.getAttribute("data-d1") || "";
    if (!textEl || !/^[A-Z]{2}$/.test(cc) || !/^\d{4}-\d\d-\d\d$/.test(d0)) return;
    var text;
    if (cc === "GB" && d1) text = fill(T.range[i], day(d0, lang), day(d1, lang));
    else if (cc === "GB") text = fill(T.uk[i], day(d0, lang));
    else text = fill(T.one[i], land(cc, lang), day(d0, lang));
    textEl.textContent = text;
    strip.setAttribute("lang", lang);
    if (close) close.setAttribute("aria-label", T.close[i]);
  }
  render(wanted());
  window.addEventListener("gwh-language-change", function (ev) {
    var lang = ev && ev.detail && ev.detail.locale;
    render(LOCALES.indexOf(lang) >= 0 ? lang : wanted());
  });
  if (close) {
    close.hidden = false;
    close.addEventListener("click", function () {
      try { localStorage.setItem(KEY, "closed"); } catch (e) { /* private mode: hidden for this page only */ }
      if (strip.parentNode) strip.parentNode.removeChild(strip);
    });
  }
})();
