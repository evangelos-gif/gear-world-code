#!/usr/bin/env node
// Gear World Hub - the Greek texts that gearworld.gr gets FROM THE SERVER (lessons L305; owner 13 Dec 2026: "na to
// kanoume simera", GR Manager: «το gearworld.gr να δείχνει ελληνικά σε όλους»).
// The page files of the Hub are in English and their scripts put the visitor's language in the browser. Crawlers,
// link previews (Viber, Facebook) and the checks of Microsoft Ads run no scripts, so on gearworld.gr they saw English.
// This tool reads the Greek that the scripts already have (every list ["English", "Ελληνικά", ...] and every pair of
// "en-GB": {...} / "el-GR": {...} objects in sites/gwh/public/**/*.js), with the gearworld.gr texts of translations.js
// (GR_TEXTS), and writes them as one table, sites/gwh/gr-texts.js, that worker.js uses on gearworld.gr:
// a text of the page that is exactly an English text of the table gets its Greek, before the browser's scripts run.
// GR_EXTRA below: the few texts of the page that the scripts never translate (they stay English for everyone else).
//
// Usage: node tools/gwh-gr-texts.mjs            write sites/gwh/gr-texts.js
//        node tools/gwh-gr-texts.mjs --check    exit 1 when the file is not what the scripts give (used by the tests)
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const repo = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(repo, 'sites', 'gwh', 'public');
export const OUT = join(repo, 'sites', 'gwh', 'gr-texts.js');

// Texts of the Hub pages that no script translates. Natural Greek, «Gear World» only (L293).
export const GR_EXTRA = {
  'Stores:': 'Καταστήματα:',
  'Gear World app': 'Η εφαρμογή Gear World',
  'Main': 'Κύριο μενού',
  'Search products, brands or categories': 'Αναζήτηση προϊόντων, μαρκών ή κατηγοριών',
  'and similar': 'και παρόμοια',
  'To see or change your choice, turn on JavaScript, or clear this site\'s data in your browser settings.':
    'Για να δείτε ή να αλλάξετε την επιλογή σας, ενεργοποιήστε τη JavaScript ή διαγράψτε τα δεδομένα αυτής της ιστοσελίδας από τις ρυθμίσεις του προγράμματος περιήγησης.',
};

const STR = String.raw`"(?:[^"\\\n]|\\.)*"`;
const GREEK = /[Ͱ-Ͽἀ-῿]/;

function jsFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...jsFiles(full));
    else if (name.endsWith('.js')) out.push(full);
  }
  return out;
}

// The object literal that starts at the first "{" after `at` (strings and comments are skipped).
function objectAt(js, at) {
  const s = js.indexOf('{', at);
  if (s < 0) return null;
  let depth = 0;
  for (let k = s; k < js.length; k++) {
    const c = js[k];
    if (c === '"' || c === "'" || c === '`') { const q = c; k++; while (k < js.length && js[k] !== q) { if (js[k] === '\\') k++; k++; } continue; }
    if (c === '/' && js[k + 1] === '/') { k = js.indexOf('\n', k); if (k < 0) return null; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (!depth) return js.slice(s, k + 1); }
  }
  return null;
}

export function collectGrTexts() {
  const pairs = new Map();      // English -> Greek
  const keys = new Map();       // key of a ["en", "el", ...] list -> its English
  const conflicts = [];
  const add = (en, el, where) => {
    if (typeof en !== 'string' || typeof el !== 'string') return;
    en = en.trim(); el = el.trim();
    if (!en || !el || en === el || !GREEK.test(el)) return;
    if (pairs.has(en)) { if (pairs.get(en) !== el) conflicts.push({ en, kept: pairs.get(en), other: el, where }); return; }
    pairs.set(en, el);
  };
  for (const file of jsFiles(PUBLIC)) {
    const js = readFileSync(file, 'utf8');
    const where = relative(PUBLIC, file).replace(/\\/g, '/');
    // 1) key: ["English", "Ελληνικά", ...]: the second item is the Greek of every list of the Hub scripts (LOCALES order).
    const re = new RegExp(String.raw`([A-Za-z_$][\w$]*|${STR})\s*:\s*\[\s*(${STR})\s*,\s*(${STR})`, 'g');
    for (const m of js.matchAll(re)) {
      let en, el;
      try { en = JSON.parse(m[2]); el = JSON.parse(m[3]); } catch (_) { continue; }
      if (!GREEK.test(el)) continue;
      const key = m[1].replace(/^"|"$/g, '');
      if (!keys.has(key)) keys.set(key, en.trim());
      add(en, el, where);
    }
    // 2) "en-GB": {...} next to "el-GR": {...}: the same keys, English and Greek.
    const enAt = js.indexOf('"en-GB": {'), elAt = js.indexOf('"el-GR": {');
    if (enAt >= 0 && elAt >= 0) {
      try {
        const en = vm.runInNewContext('(' + objectAt(js, enAt) + ')'), el = vm.runInNewContext('(' + objectAt(js, elAt) + ')');
        const walk = (a, b) => {
          if (typeof a === 'string') return add(a, b, where);
          if (Array.isArray(a) && Array.isArray(b)) return a.forEach((x, i) => walk(x, b[i]));
          if (a && b && typeof a === 'object' && typeof b === 'object') for (const k of Object.keys(a)) walk(a[k], b[k]);
        };
        walk(en, el);
      } catch (e) { throw new Error(`${where}: the "en-GB"/"el-GR" objects could not be read (${e.message})`); }
    }
    // 3) translations.js: the texts that gearworld.gr has instead of the Hub's Greek (GR_TEXTS, L293).
    const grAt = js.indexOf('const GR_TEXTS = {');
    if (grAt >= 0) {
      const gr = vm.runInNewContext('(' + objectAt(js, grAt) + ')');
      for (const [key, el] of Object.entries(gr)) {
        const en = keys.get(key);
        if (en) pairs.set(en, el);
      }
    }
  }
  for (const [en, el] of Object.entries(GR_EXTRA)) pairs.set(en, el);
  // gearworld.gr names only «Gear World» (L293).
  const plain = new Map();
  const templates = [];
  for (const [en, el] of [...pairs.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const gr = el.replace(/Gear World Hub/g, 'Gear World');
    if (/\{[A-Za-z_]+\}/.test(en)) templates.push([en, gr]);
    else plain.set(en, gr);
  }
  return { plain, templates, conflicts };
}

// The legal pages (/privacy/, /cookies/, /terms/, /affiliate-disclosure/, /contact/, L176): public/legal/i18n/el-GR.json
// gives each block of the page (its English HTML, spaces made single) in Greek; on gearworld.gr legal.js names only
// «Gear World» and gearworld.gr too (grText of legal.js, the same 4 rules here).
export const LEGAL_NOTE = 'This is a translation. If it differs from the English text, the English text applies.';
export function legalGrText(v) {
  return String(v)
    .replace(/το gearworldhub\.com, που το λειτουργεί/g, 'το gearworld.gr και το gearworldhub.com, που τα λειτουργεί')
    .replace(/Gear World Hub \(gearworldhub\.com\)/g, 'Gear World (gearworld.gr και gearworldhub.com)')
    .replace(/Gear World Hub/g, 'Gear World')
    .replace(/\bHub\b/g, 'Gear World');
}
export function collectLegal() {
  const dict = JSON.parse(readFileSync(join(PUBLIC, 'legal', 'i18n', 'el-GR.json'), 'utf8'));
  const out = new Map();
  for (const [en, el] of Object.entries(dict).sort((a, b) => a[0].localeCompare(b[0]))) {
    const key = String(en).replace(/\s+/g, ' ').trim();
    if (key && typeof el === 'string' && el.trim() && el !== en) out.set(key, legalGrText(el));
  }
  return out;
}

export function grTextsModule() {
  const { plain, templates } = collectGrTexts();
  const legal = collectLegal();
  const lines = [
    '// GENERATED by tools/gwh-gr-texts.mjs (lessons L305) from the Greek of the Hub scripts (sites/gwh/public/**/*.js)',
    '// and its GR_EXTRA. Do not edit by hand: change the script texts or GR_EXTRA, then run node tools/gwh-gr-texts.mjs.',
    '// gearworld.gr gets these Greek texts from the server (worker.js translateGrHtml), so crawlers, link previews and',
    '// ad checks that run no scripts see Greek too.',
    'export const GR_TEXTS = {'
  ];
  for (const [en, el] of plain) lines.push(`  ${JSON.stringify(en)}: ${JSON.stringify(el)},`);
  lines.push('};');
  lines.push('// Texts with a number or a name in them: {count} and the like stand for any text.');
  lines.push('export const GR_TEXT_TEMPLATES = [');
  for (const [en, el] of templates) lines.push(`  [${JSON.stringify(en)}, ${JSON.stringify(el)}],`);
  lines.push('];');
  lines.push('// The blocks of the legal pages (public/legal/i18n/el-GR.json, as legal.js shows them on gearworld.gr).');
  lines.push('export const GR_LEGAL = {');
  for (const [en, el] of legal) lines.push(`  ${JSON.stringify(en)}: ${JSON.stringify(el)},`);
  lines.push('};');
  return lines.join('\n') + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const text = grTextsModule();
  if (process.argv.includes('--check')) {
    const now = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    if (now !== text) { console.error('sites/gwh/gr-texts.js is not what the Hub scripts give: run node tools/gwh-gr-texts.mjs'); process.exit(1); }
    console.log('sites/gwh/gr-texts.js OK');
  } else {
    writeFileSync(OUT, text, 'utf8');
    const { plain, templates, conflicts } = collectGrTexts();
    console.log(`sites/gwh/gr-texts.js: ${plain.size} texts, ${templates.length} with a number or name, ${conflicts.length} texts with two Greek versions (the first kept)`);
  }
}
