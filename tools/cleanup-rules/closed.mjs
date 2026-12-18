// Clean-up rule: the products of shops whose affiliate programme was closed or removed (lessons L225). A click on them
// would not pay and may land on a shop that no longer takes our visitors, so the cards are hidden the day we hear of it.
// 24 Nov 2026 (chat 7's Gmail check, the Linkwise email of 23 Nov to Julia): The Body Shop GR (Linkwise 11742, removed by
// Linkwise at the end of 23 Nov, on WGW) and Camping World UK (Awin 124426, closed 24 Nov, on KGW; its 2,317 cards on
// Travel Gear World are hidden by the VGW import, sites/vgw/sources.json "closed"). Their import rules reject every
// product from now on (tools/import-rules/lw-11742.mjs, campingworld-kids.mjs), so no refresh shows them again.
// 2 Dec 2026 (chat 7's checks in the owner's Chrome, plan blocks «1/12 ~15:00» and «Τετ 2/12 ~19:30»; chat 3, lessons L267):
// TEMU (Daisycon 18371 "TEMU (INT)": Gear World is "Disapproved" since the removal of inactive media of 1 Dec, so its
// clicks no longer pay; on WGW, MGW, KGW, HGW and GGW, and through them on Mega Stores /us/stores/temu/) and Rasendoktor
// DE (Awin 26999: suspension about Thu 3 Dec 2026 08:40, "no longer interested", Awin asks for the links to go; 54 cards
// on GGW). Their import rules reject every product from now on (tools/import-rules/temu-us.mjs, we-rasendoktor-de.mjs).
// Hidden: an active product whose retailer is one of CLOSED below. Nothing is deleted (is_active = 0, ids kept for a
// rollback). A shop that reopens: take it out of CLOSED and out of its rules' closed note, then import it again.
// The SQL avoids the characters % < > & | ^ because the PowerShell tools pass it on a cmd line (wrangler --command).
import { pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';

export const CLOSED = [
  // The Body Shop GR (Linkwise 11742, closed 23 Nov 2026) is live again from 17 Dec 2026 (chat 3, 18 Dec, wave K2): not here.
  { retailer: 'Camping World UK', network: 'Awin 124426', since: '2026-11-24', sites: ['kgw'] },
  { retailer: 'TEMU', network: 'Daisycon 18371', since: '2026-12-02', sites: ['wgw', 'mgw', 'kgw', 'hgw', 'ggw'], why: 'Gear World disapproved by the programme' },
  { retailer: 'Rasendoktor DE', network: 'Awin 26999', since: '2026-12-03', sites: ['ggw'], why: 'programme suspended' },
  // 9-10 Dec 2026 (Linkwise messages seen by chat 4 in the owner's Linkwise, lessons L297): EMC Skin Care, Laura Ashley and
  // DesignPlus paused their programmes on 9 Dec; Aithrio's product feed is unavailable since 10 Dec and Linkwise asks every
  // affiliate who uses it to stop promoting it at once (a new message will say when it is back).
  { retailer: 'EMC Skin Care GR', network: 'Linkwise 13990', since: '2026-12-09', sites: ['wgw'], why: 'programme paused' },
  { retailer: 'Laura Ashley GR', network: 'Linkwise 12420', since: '2026-12-09', sites: ['hgw'], why: 'programme paused' },
  { retailer: 'DesignPlus GR', network: 'Linkwise 14027', since: '2026-12-09', sites: ['hgw'], why: 'programme paused' },
  { retailer: 'Aithrio GR', network: 'Linkwise 12125', since: '2026-12-10', sites: ['hgw'], why: 'product feed withdrawn, Linkwise asks to stop promoting' },
  // 11 Dec 2026 (Awin email 20:07, Auditor «ΓΙΑ ΤΗ 3» 12 Dec, chat 3): Pixie Dixie closes its programme on 23 Dec 2026 and asks for
  // every link to go. Its 29 cards on KGW are hidden on Mon 21 Dec (owner's PC, «ΕΓΚΡΙΝΩ CLOSED CLEANUP KGW»): until then clicks pay.
  { retailer: 'Pixie Dixie', network: 'Awin 120435', since: '2026-12-23', sites: ['kgw'], why: 'programme closes 23 Dec 2026' }
];

const quote = s => `'${String(s).replace(/'/g, "''")}'`;
export const REASON_SQL = `CASE ${CLOSED.map(c => `WHEN retailer = ${quote(c.retailer)} THEN ${quote(`${c.retailer}: ${c.why || 'programme closed'} (${c.network}, ${c.since})`)}`).join(' ')} ELSE '' END`;

// One row per product to hide: id, reason, site_category, product_name.
export function hideSelect() {
  return `WITH h AS (SELECT id, reason, site_category, product_name FROM
    (SELECT id, site_category, product_name, ${REASON_SQL} AS reason FROM products WHERE is_active = 1 AND retailer IN (${CLOSED.map(c => quote(c.retailer)).join(', ')})) WHERE reason != '')`;
}

export const summarySql = () => `${hideSelect()} SELECT reason, site_category, COUNT(*) AS n FROM h GROUP BY reason, site_category ORDER BY reason, n DESC`;
export const samplesSql = () => `${hideSelect()} SELECT reason, product_name FROM (SELECT reason, product_name, ROW_NUMBER() OVER (PARTITION BY reason ORDER BY random()) AS r FROM h) WHERE r BETWEEN 1 AND 15 ORDER BY reason`;
export const idsSql = () => `${hideSelect()} SELECT id FROM h ORDER BY id`;
export const keptSql = () => `${hideSelect()} SELECT site_category, COUNT(*) AS n FROM products WHERE is_active = 1 AND id NOT IN (SELECT id FROM h) GROUP BY site_category ORDER BY n DESC`;

export function updateSql(ids, active) {
  const out = [];
  for (let i = 0; i < ids.length; i += 500) {
    const part = ids.slice(i, i + 500).map(Number).filter(Number.isFinite);
    out.push(`UPDATE products SET is_active = ${active ? 1 : 0}, updated_at = datetime('now') WHERE id IN (${part.join(', ')});`);
  }
  return out.join('\n') + '\n';
}

// node tools/cleanup-rules/closed.mjs <summary|samples|ids|kept>  -> prints one SQL line
// node tools/cleanup-rules/closed.mjs update <ids.txt> <0|1> <out.sql>
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [what, a, b, c] = process.argv.slice(2);
  const one = s => s.replace(/\s+/g, ' ').trim();
  if (what === 'summary') console.log(one(summarySql()));
  else if (what === 'samples') console.log(one(samplesSql()));
  else if (what === 'ids') console.log(one(idsSql()));
  else if (what === 'kept') console.log(one(keptSql()));
  else if (what === 'update') {
    const ids = readFileSync(a, 'utf8').split(/\s+/).filter(Boolean);
    writeFileSync(c, updateSql(ids, b === '1'));
  } else { console.error('usage'); process.exit(2); }
}
