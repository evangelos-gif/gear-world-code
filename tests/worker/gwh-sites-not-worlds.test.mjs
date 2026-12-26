// L336 (18 Dec 2026, owner's «ΕΓΚΡΙΝΩ ΙΣΤΟΣΕΛΙΔΕΣ ΑΝΤΙ ΓΙΑ ΚΟΣΜΟΥΣ», plan block of chat 1; the lesson is in docs/LESSONS.md
// of the sites line): on the Hub and on gearworld.gr our sites are "sites" (Greek «ιστοσελίδες», never the English
// "site(s)" in a Greek text), never "Gear Worlds", "worlds" or «κόσμοι», in any of the 12 languages. The names stay
// (Gear World, Pets Gear World, Gear World Hub, "Gear-World-Website"), and so does the globe ("Worldwide", «Παγκοσμίως»).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { GR_DESCRIPTION, GR_EYEBROW, GR_LEAD, GR_H1 } from '../../sites/gwh/worker.js';

const PUB = 'sites/gwh/public';
// "World" as a place where our sites are, in the 12 languages of the Hub (the plural above all, and the singular after
// "a", "choose" and the like). A name (Gear World, Gear-World-Website) and the globe are taken out first.
const NAMES = /Gear[ -]World(?:[ -]Hub|-Websites?|-Seiten?|-Fachwebsites|-App|-Netzwerk|-Kataloge)?(?![\p{L}])|Gear <span>World<\/span>/giu;
const GLOBE = /\b(Worldwide|around the world|Weltweit|Monde entier|Tutto il mondo|Todo el mundo|Todo o mundo|Wereldwijd|Mbarë botën|Toată lumea|Na cały świat)\b|Παγκοσμίως|παγκόσμ\p{L}*|όλο τον κόσμο|όλου του κόσμου|по всему миру|Глобально|Globalnie|Mondial/giu;
const WORLD = /\bworlds?\b|\bWelt(en)?\b|\bmondes?\b|\buniverse?s?\b|\bmond[io]\b|\bmundos?\b|\bwereld(en)?\b|\bbot[ëe](t|ve|n)?\b|\blum(e|ea|i|ile|ilor)\b|(?<!\p{L})мир(ы|ов|ам|ах)?(?!\p{L})|(?<!\p{L})świat(y|ów|ach|ami)?(?!\p{L})|(?<!\p{L})(κόσμοι|κόσμους|κόσμων|κόσμο|κόσμος)(?!\p{L})/iu;
const bad = s => WORLD.test(String(s).replace(/\{\w+\}/g, '').replace(NAMES, '').replace(GLOBE, ''));
// A Greek text names our sites «ιστοσελίδες», never the English word (a {site} placeholder is a name, not a word).
const GREEK = /[\u0370-\u03FF]/;
const greekSite = s => GREEK.test(s) && /\bsites?\b/i.test(String(s).replace(/\{site\}/g, ''));

function files(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...files(full));
    else if (/\.(js|json|html)$/.test(name)) out.push(full);
  }
  return out;
}
// The texts of a script or a dictionary: every "..." string (the Hub's scripts write their texts in double quotes).
const noComments = text => text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter(l => !l.trim().startsWith('//')).map(l => l.replace(/\s\/\/\s.*$/, '')).join('\n');
const strings = text => [...noComments(text).matchAll(/"((?:[^"\\\n]|\\.)*)"/g)].map(m => m[1]);
// Code, not text: CSS selectors, data attributes, class names and keys ("#worlds", ".gwh-image-world[data-world]").
const isText = s => /\s/.test(s) ? !/(^|[\s,])[.#][\w-]+|\[data-|\bgwh[\w-]*\b|querySelector|\$\{|=>|\w\(\w+ \?/.test(s) : !/^[.#\[]|^[\w-]+$/.test(s);
// The visible text of a page: no comments, scripts, styles or attribute names, but aria-label, alt, title and content.
function pageTexts(html) {
  const noCode = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
  const attrs = [...noCode.matchAll(/\b(?:aria-label|alt|title|content|placeholder)="([^"]*)"/g)].map(m => m[1]);
  const inline = noCode.replace(/<\/?(?:span|strong|em|b|i|a|small|abbr)\b[^>]*>/g, '');
  return [...attrs, ...inline.replace(/<[^>]+>/g, '\n').split('\n').map(s => s.trim()).filter(Boolean)];
}

test('L336: no text of the Hub (scripts, dictionaries, pages, gearworld.gr) says "Gear Worlds", "worlds" or «κόσμοι» in any language', () => {
  let n = 0;
  for (const f of files(PUB)) {
    const text = readFileSync(f, 'utf8');
    const list = f.endsWith('.html') ? pageTexts(text) : strings(text).filter(isText);
    for (const s of list) {
      assert.ok(!bad(s), `${f}: "${s.slice(0, 160)}"`);
      assert.ok(!greekSite(s), `${f}: a Greek text with "site": "${s.slice(0, 160)}"`);
      n++;
    }
  }
  assert.ok(n > 3000, `${n} texts`);
  for (const s of strings(readFileSync('sites/gwh/gr-texts.js', 'utf8'))) assert.ok(!bad(s) && !greekSite(s), `gr-texts.js: "${s.slice(0, 160)}"`);
  for (const s of strings(readFileSync('sites/gwh/worker.js', 'utf8')).filter(x => GREEK.test(x))) assert.ok(!bad(s) && !greekSite(s), `worker.js: "${s.slice(0, 160)}"`);
});

test('L336: the texts of the plan: «Τι ψάχνετε;», «13 ιστοσελίδες · μία αναζήτηση», «Οι ιστοσελίδες μας», «Διαλέξτε ιστοσελίδα», "Search all our sites"', () => {
  const v2 = readFileSync(`${PUB}/hub-v2.js`, 'utf8');
  const tr = readFileSync(`${PUB}/translations.js`, 'utf8');
  const look = readFileSync(`${PUB}/hub-look.js`, 'utf8');
  for (const t of ['"Τι ψάχνετε;"', '"13 ΙΣΤΟΣΕΛΙΔΕΣ · ΜΙΑ ΑΝΑΖΗΤΗΣΗ"', '"13 SITES · ONE SEARCH"', '"Αναζήτηση σε όλες τις ιστοσελίδες μας"', '"Search all our sites"',
    '"What are you looking for?"', '"13 ιστοσελίδες σύγκρισης τιμών, μία αναζήτηση"']) assert.ok(v2.includes(t), `hub-v2.js: ${t}`);
  for (const t of ['"Οι ιστοσελίδες μας"', '"Our sites"', 'choose: "ΤΙ ΨΑΧΝΕΤΕ;"', 'choose: "WHAT ARE YOU LOOKING FOR?"', '"Διαλέξτε ιστοσελίδα"', '"Choose a site"']) assert.ok(tr.includes(t), `translations.js: ${t}`);
  for (const t of ['"Επιλογές από {count} ιστοσελίδες μας"', '"Picked from {count} of our sites"', '"Από τις ιστοσελίδες του Gear World, για τη χώρα σας.']) assert.ok(look.includes(t), `hub-look.js: ${t}`);
  // gearworld.gr from the server: description (og:description too), eyebrow and lead in Greek, with «ιστοσελίδες».
  assert.match(GR_DESCRIPTION, /^Αναζητήστε και συγκρίνετε τιμές σε όλες τις ιστοσελίδες μας: /);
  assert.equal(GR_EYEBROW, 'ΜΙΑ ΑΝΑΖΗΤΗΣΗ. ΟΛΕΣ ΟΙ ΙΣΤΟΣΕΛΙΔΕΣ ΜΑΣ.');
  assert.equal(GR_LEAD, 'Γράψτε το, πείτε το ή φωτογραφίστε το. Ψάχνουμε σε όλες τις 13 ιστοσελίδες μας μαζί.');
  assert.equal(GR_H1, 'Τι <span>ψάχνετε;</span>');
  // The check itself: the old words fail, the names and the globe pass.
  assert.ok(bad('Search all Gear Worlds') && bad('Διαλέξτε κόσμο') && bad('13 εξειδικευμένοι κόσμοι') && bad('Kies een wereld') && bad('WYBIERZ ŚWIAT'.toLowerCase()));
  assert.ok(!bad('Pets Gear World') && !bad('Die Gear-World-App zeigt dieselben Gear-World-Websites') && !bad('Worldwide') && !bad('Παγκοσμίως'));
  assert.ok(greekSite('Από τα sites του Gear World') && !greekSite('Δείτε όλα στο {site}'));
});
