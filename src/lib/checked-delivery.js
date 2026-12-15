// Where a retailer delivers, checked on its own delivery page (chat 4, 15 Dec 2026, lessons L322; the owner: "the
// Netherlands surely ship to Belgium and Germany to Austria and back ... it needs an exhaustive and careful check"). The
// countries of most shops came from the Awin programme's region (one country), not from the shop. Each entry ADDS the
// countries its delivery page names to the countries the site configs give it (src/lib/delivery.js deliveryCountries),
// on every site that lists the shop. Only a written sentence counts; the full table (shop, products, answer, the
// sentence, the page, the shops that do NOT deliver and the unknown ones) is the Project file
// sites/ELEGXOS-APOSTOLIS-IE-NL-BE-DE-AT-2026-12-15.md.
// Only the countries that open on 15 Dec 2026 (the Netherlands, Belgium, Germany, Austria, Spain; 'EU' on a page counts
// as those five): the other countries a page names (Luxembourg, Denmark ...) are in the Project file and wait, as a
// shop may be shown in fewer countries than it delivers to, never in more (a new view of a closed country is one more
// page group, L280).
// Not here: Ireland for UK shops (the owner, 15 Dec 2026: only once chat 3 confirms that the Awin programme pays for
// orders from Ireland), and anything unknown. A feed in another language is still shown only where it is spoken (L165).
export const CHECKED_DELIVERY = Object.freeze({
  'Acculaders.nl NL': Object.freeze(['BE', 'DE']), // https://www.acculaders.nl/service/shipping-returns/
  'Alternate BE': Object.freeze(['NL']), // https://www.alternate.be/info/verzenden-en-afhalen
  'AsVIVA DE': Object.freeze(['AT', 'BE', 'NL']), // https://www.asviva.de/lieferarten-bedingungen
  'Avocadostore DE': Object.freeze(['AT']), // https://www.avocadostore.de/
  'Bamboo Basics BE': Object.freeze(['DE', 'NL']), // https://bamboobasics.com/pages/veelgestelde-vragen
  'BlazeVideo DE': Object.freeze(['AT']), // https://www.blazevideos.de/
  'Decoprof NL': Object.freeze(['BE']), // https://www.decoprof.nl/service/shipping-returns/
  'Dekotopia DE': Object.freeze(['AT']), // https://www.dekotopia.de/agb-und-hinweise
  'Donnay.nl NL': Object.freeze(['BE', 'DE']), // https://www.donnay.nl/service/shipping-returns/
  'DSBO24 DE': Object.freeze(['AT', 'NL']), // https://www.dsbo24.de/policies/shipping-policy
  'ESR DE': Object.freeze(['AT', 'BE', 'DE', 'ES', 'NL']), // https://www.esrtech.com/de/pages/shipping-policy
  'Fietsparadijs.com NL': Object.freeze(['BE', 'DE']), // https://www.fietsparadijs.com/service/shipping-returns/
  'Fietstas.com NL': Object.freeze(['BE', 'DE']), // https://www.fietstas.com/service/shipping-returns/
  'Furnidirect NL': Object.freeze(['BE']), // https://www.furnidirect.nl/klantenservice/bezorgen-afhalen/
  'Gereedschapspecialist NL': Object.freeze(['BE']), // https://www.gereedschapspecialist.nl/klantenservice/
  'Go Puzzle DE': Object.freeze(['AT', 'BE']), // https://www.go-puzzle.de/versand-und-lieferung/
  'GSMnet DE': Object.freeze(['AT', 'BE', 'DE', 'ES', 'NL']), // https://gsmnet.de/policies/shipping-policy
  'Guzzini EU': Object.freeze(['AT', 'BE', 'DE', 'ES', 'NL']), // https://guzzini.com/de/policies/shipping-policy
  'Hanako Koi DE': Object.freeze(['AT']), // https://www.hanako-koi.de/rechtliches/zahlung-versand/
  'HIFI-REGLER DE': Object.freeze(['AT', 'BE', 'NL']), // https://www.hifi-regler.de/faq/lieferservice_eu.php
  'hm-sat.de DE': Object.freeze(['AT', 'BE', 'NL']), // https://www.hm-sat-shop.de/versand
  'HoukemaTools NL': Object.freeze(['BE']), // https://www.houkematools.nl/service/shipping-returns/
  'Janine DE': Object.freeze(['AT', 'BE', 'NL']), // https://www.janine.de/lieferung-versand
  'Kerstland': Object.freeze(['BE']), // https://www.kerstland.nl/pages/shipping-policy/
  'Kochblume DE': Object.freeze(['AT']), // https://www.kochblume.de/pages/faq
  'LampenConcurrent NL': Object.freeze(['BE', 'DE']), // https://lampenconcurrent.nl/verzenden-bezorgen/
  'LEDLager DE': Object.freeze(['AT', 'BE', 'NL']), // https://www.ledlager.de/versandkosten/
  'Leuchtmittel Verkauf DE': Object.freeze(['AT']), // https://www.leuchtmittel-verkauf.de/agb-und-hinweise
  'MaJa Koi NL': Object.freeze(['BE']), // https://www.majakoi.nl/pages/klantenservice
  'Mein kleines Baby DE': Object.freeze(['AT']), // https://mein-kleines-baby.de/policies/shipping-policy
  'Miscota DE': Object.freeze(['AT', 'BE', 'NL']), // https://www.miscota.de/versand
  'Miss Towels': Object.freeze(['BE']), // https://misstowels.com/policies/shipping-policy
  'Modellbau-Universe DE': Object.freeze(['AT']), // https://www.modellbau-universe.de/bestellung-versandkosten.htm
  'NORMA24 DE': Object.freeze(['AT']), // https://www.norma24.de/de/agb
  'Plein.be BE': Object.freeze(['NL']), // https://www.plein.be/
  'Plein.nl NL': Object.freeze(['BE']), // https://www.plein.nl/
  'Profichemie.com DE': Object.freeze(['AT', 'BE', 'NL']), // https://www.profichemie.com/Versandkosten
  'Shoes4Gentlemen DE': Object.freeze(['AT', 'BE', 'DE', 'ES', 'NL']), // https://shoes4gentlemen.de/versand/
  'Sinner NL': Object.freeze(['BE']), // https://sinner.eu/
  'Spartoo BE': Object.freeze(['NL']), // https://www.spartoo.be/
  'Spartoo NL': Object.freeze(['BE']), // https://www.spartoo.nl/avv.php
  'Sportolino DE': Object.freeze(['AT']), // https://www.sportolino.de/Lieferbedingungen.html
  'Tafeltennistafel.nl NL': Object.freeze(['BE']), // https://www.tafeltennistafel.nl/bezorgen-en-montage
  'Timeshop24 DE': Object.freeze(['AT']), // https://www.timeshop24.de/versand
  'Topoutdoorshop.nl NL': Object.freeze(['BE', 'DE']), // https://www.topoutdoorshop.nl/veel-gestelde-vragen
  'Topsnowshop.nl NL': Object.freeze(['BE']), // https://www.topsnowshop.nl/bezorging
  'Trail NL': Object.freeze(['BE', 'DE']), // https://trail.nl/blogs/nieuws/klantenservice-en-advies
  'TT Shop DE': Object.freeze(['AT', 'NL']), // https://www.tt-shop.de/de/lieferung
  'Tuinmeubelwereld': Object.freeze(['BE']), // https://www.tuinmeubelwereld.nl/service/bezorgen-en-afhalen/
  'Ugreen DE': Object.freeze(['AT']), // https://de.ugreen.com/policies/shipping-policy
  'Valhalla Board Games NL': Object.freeze(['AT', 'BE', 'DE']), // https://www.valhallaboardgames.nl/nl/service/faq/
  'Verfuitverkoop.nl NL': Object.freeze(['BE']), // https://www.verfuitverkoop.nl/klantenservice/
  'Voetbaltafel.nl NL': Object.freeze(['BE']), // https://www.voetbaltafel.nl/service/shipping-returns
  'Wanderschuhe DE': Object.freeze(['AT', 'BE', 'ES', 'NL']), // https://www.wanderschuhe.net/policies/shipping-policy
  'WoodWick NL': Object.freeze(['BE']), // https://woodwick.nl/pages/leveringen-retourbeleid
  'X-Sense DE': Object.freeze(['AT']), // https://www.x-sense.com/pages/shipping-policy
  'Zwemshop.com BE': Object.freeze(['NL']), // https://www.zwemshop.com/verzenden-en-ontvangen/t55647
});
export const CHECKED_ON = '2026-12-15';
