// Linkwise, 13 Dec 2026 (lessons L304, chat 1's finding, chat 3): 2,943 product names of Linkwise shops had "��" in place
// of a Greek letter ("AMIO Βούρτσα καθ��ρισμού", the scraper in a paid Facebook post). tools/linkwise-feed.mjs hands
// readCsvRecords the peek() generator, a stream of Buffers with no setEncoding, and each network chunk was decoded on its
// own, so a letter whose two bytes fell into two chunks broke. One decoder for the whole stream keeps them together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, createReadStream } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCsvRecords } from '../../tools/tgw-import-plan.mjs';
import { downloadProgramme, peek } from '../../tools/linkwise-feed.mjs';

const CODE = ['CD', '0007788'].join('');

// Cut a text into Buffers at EVERY byte, so every multi-byte letter is split between two chunks.
async function* everyByte(text) {
  for (const b of Buffer.from(text, 'utf8')) yield Buffer.from([b]);
}

test('L304: readCsvRecords keeps a letter whole when its bytes come in two chunks (stream without setEncoding)', async () => {
  const text = 'product_id;product_name;price\n1;AMIO Βούρτσα καθαρισμού;12,90 €\n2;Κηροπήγιο «Vavy» – 15€ 🎁;15,20\n';
  const rows = [];
  for await (const r of readCsvRecords(everyByte(text))) rows.push(r);
  assert.deepEqual(rows[1], ['1', 'AMIO Βούρτσα καθαρισμού', '12,90 €']);
  assert.deepEqual(rows[2], ['2', 'Κηροπήγιο «Vavy» – 15€ 🎁', '15,20']);
  assert.ok(!rows.flat().join('').includes('�'), 'no replacement character anywhere');
  // The same through peek(), exactly as the Linkwise download reads a feed.
  const seen = { bytes: 0, head: '' };
  const viaPeek = [];
  for await (const r of readCsvRecords(peek(everyByte(text), seen))) viaPeek.push(r);
  assert.deepEqual(viaPeek, rows);
  assert.equal(seen.bytes, Buffer.byteLength(text, 'utf8'));
});

test('L304: a whole Linkwise download writes the Greek names unbroken into LINKWISE_<programme>.csv.gz', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lw-utf8-'));
  const link = `https://go.linkwi.se/z/12134-0/${CODE}/?lnkurl=${encodeURIComponent('https://www.example.gr/p/1')}`;
  const csv = 'product_id,product_name,price,tracking_url,image_url,program_name\n'
    + `459378,"AMIO Βούρτσα καθαρισμού χιονιού",12.90,${link},https://www.example.gr/a.jpg,Παράδειγμα\n`
    + `457381,"Τιμόνι δερμάτινο ξύλινο",29.90,${link},https://www.example.gr/b.jpg,Παράδειγμα\n`;
  const bytes = Buffer.from(csv, 'utf8');
  // The network gives the answer in pieces of 7 bytes: many Greek letters fall on a cut.
  const body = new ReadableStream({
    start(c) { for (let i = 0; i < bytes.length; i += 7) c.enqueue(new Uint8Array(bytes.subarray(i, i + 7))); c.close(); }
  });
  const fetchImpl = async () => new Response(body, { status: 200, headers: { 'content-type': 'text/csv' } });
  const r = await downloadProgramme({ code: CODE, programId: 12134, archive: dir, stamp: 'A', fetchImpl });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.rows, 2);
  const file = join(dir, 'LINKWISE_12134.csv.gz');
  assert.ok(existsSync(file));
  const names = [];
  let header = null;
  for await (const rec of readCsvRecords(createReadStream(file).pipe(createGunzip()))) {
    if (!header) { header = rec; continue; }
    names.push(rec[header.indexOf('product_name')]);
  }
  assert.deepEqual(names, ['AMIO Βούρτσα καθαρισμού χιονιού', 'Τιμόνι δερμάτινο ξύλινο']);
});
