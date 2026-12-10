// CSV reading shared by the PC import tools (tools/*.mjs) and the cloud Workers (lessons L265: the nightly feed refresh
// reads the same feeds the same way). No Node.js module: it reads any async iterable of text or bytes (a Node stream, a
// web ReadableStream of a fetch, an array of strings in tests). Moved here unchanged from tools/tgw-import-plan.mjs.

export function detectDelimiter(headerLine) {
  let best = ',', bestCount = -1;
  for (const d of [',', '|', '\t', ';']) {
    let count = 0, quoted = false;
    for (const ch of headerLine) {
      if (ch === '"') quoted = !quoted;
      else if (ch === d && !quoted) count++;
    }
    if (count > bestCount) { best = d; bestCount = count; }
  }
  return best;
}

// Streaming CSV reader: handles quotes, doubled quotes, delimiters and line breaks inside quotes.
export async function* readCsvRecords(stream) {
  const dec = new TextDecoder('utf-8');
  let delim = null, field = '', record = [], quoted = false, pendingQuote = false, head = '';
  if (typeof stream.setEncoding === 'function') stream.setEncoding('utf8'); // keeps multi-byte characters whole
  for await (const chunk of stream) {
    // A Node Buffer as before; bytes of a web stream through one TextDecoder, so a character split between chunks stays whole.
    let text = typeof chunk === 'string' ? chunk : (typeof chunk.toString === 'function' && chunk.constructor && chunk.constructor.name === 'Buffer' ? chunk.toString('utf8') : dec.decode(chunk, { stream: true }));
    if (delim === null) {
      head += text;
      const nl = head.search(/\r?\n/);
      if (nl < 0 && head.length < 1e6) continue;
      delim = detectDelimiter(nl < 0 ? head : head.slice(0, nl));
      text = head.replace(/^﻿/, '');
      head = '';
    }
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (pendingQuote) {
        pendingQuote = false;
        if (ch === '"') { field += '"'; continue; }
        quoted = false;
      }
      if (quoted) {
        if (ch === '"') pendingQuote = true;
        else field += ch;
        continue;
      }
      if (ch === '"' && field === '') { quoted = true; continue; }
      if (ch === delim) { record.push(field); field = ''; continue; }
      if (ch === '\n') {
        record.push(field.endsWith('\r') ? field.slice(0, -1) : field);
        yield record;
        record = []; field = '';
        continue;
      }
      field += ch;
    }
  }
  if (pendingQuote) quoted = false;
  if (field !== '' || record.length) { record.push(field.replace(/\r$/, '')); yield record; }
}

export function parsePrice(v) {
  const s = String(v || '').replace(/[^0-9.,]/g, '');
  if (!s) return NaN;
  // "1,299.99" -> 1299.99 ; "1299,99" -> 1299.99
  const norm = /,\d{1,2}$/.test(s) && !s.includes('.') ? s.replace(',', '.') : s.replace(/,/g, '');
  return Math.round(parseFloat(norm) * 100) / 100;
}
