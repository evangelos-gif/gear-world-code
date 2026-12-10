// Price history on the product pages (src/lib/price-history.js): adds the service binding PRICES -> gear-world-prices
// to the Worker configs that stay on the PC (the 7 newer sites: wrangler.jsonc). The 6 older sites make their config
// from the template at every update, so they get it from sites/<site>/wrangler.jsonc.example. No database id and no
// secret: the sites ask the private price Worker (GET /history, read-only) and never bind its database.
// Like tools/poster-config.mjs and tools/hub-binding.mjs (lessons L106): the text is changed in one place only, comments
// and layout stay, and the result is read back (everything that was there is still there, PRICES is there once).
//
//   node tools/prices-binding.mjs check <wrangler.jsonc>   read-only: prints "has" or "missing"
//   node tools/prices-binding.mjs add <wrangler.jsonc>     prints "added" or "already" (exit 1 and nothing written on any doubt)
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { blankJsonc, parseJsonc } from './poster-config.mjs';

export const BINDING = 'PRICES';
export const SERVICE = 'gear-world-prices';
const ENTRY = `{ "binding": "${BINDING}", "service": "${SERVICE}" }`;

const hasPrices = cfg => Array.isArray(cfg.services) && cfg.services.some(s => s && s.binding === BINDING);

export function addPricesJsonc(text) {
  const before = parseJsonc(text);
  if (!before || typeof before !== 'object' || Array.isArray(before) || !before.name) throw new Error('not a Worker config');
  if (before.name === SERVICE) throw new Error('the price Worker does not bind to itself');
  if (hasPrices(before)) {
    const entry = before.services.filter(s => s && s.binding === BINDING);
    if (entry.length !== 1 || entry[0].service !== SERVICE) throw new Error('PRICES points somewhere else');
    return { text, changed: false };
  }
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const blank = blankJsonc(text);
  let out;
  const m = /"services"\s*:\s*\[/.exec(blank);
  if (m) {
    const at = m.index + m[0].length;
    let j = at;
    while (j < blank.length && /\s/.test(blank[j])) j++;
    const empty = blank[j] === ']';
    out = text.slice(0, at) + ENTRY + (empty ? '' : ', ') + text.slice(at);
  } else {
    const o = /^([ \t]*)"observability"\s*:/m.exec(blank);
    if (o) out = text.slice(0, o.index) + `${o[1]}"services": [${ENTRY}],${nl}` + text.slice(o.index);
    else {
      const open = blank.indexOf('{');
      if (open < 0) throw new Error('no object');
      out = text.slice(0, open + 1) + `${nl}  "services": [${ENTRY}],` + text.slice(open + 1);
    }
  }
  const after = parseJsonc(out);
  if (!hasPrices(after)) throw new Error('PRICES not found after the change');
  const strip = cfg => { const copy = { ...cfg }; delete copy.services; return JSON.stringify(copy); };
  if (strip(before) !== strip(after)) throw new Error('other settings changed');
  if (JSON.stringify(before.services || []) !== JSON.stringify(after.services.filter(s => !(s && s.binding === BINDING)))) throw new Error('other services changed');
  return { text: out, changed: true };
}

function main(argv) {
  const [mode, file] = argv;
  if (!file || !['check', 'add'].includes(mode)) { console.log('usage: prices-binding.mjs check|add <file>'); return 2; }
  let text;
  try { text = readFileSync(file, 'utf8'); } catch { console.log('missing-file'); return 2; }
  const bom = text.charCodeAt(0) === 0xfeff;
  if (bom) text = text.slice(1);
  try {
    if (mode === 'check') { console.log(hasPrices(parseJsonc(text)) ? 'has' : 'missing'); return 0; }
    const r = addPricesJsonc(text);
    if (r.changed) writeFileSync(file, (bom ? '﻿' : '') + r.text, 'utf8');
    console.log(r.changed ? 'added' : 'already');
    return 0;
  } catch (e) {
    console.log(`error: ${e.message}`);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exitCode = main(process.argv.slice(2));
