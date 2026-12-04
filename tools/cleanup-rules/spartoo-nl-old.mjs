// Clean-up rule (chat 3, 4 Dec 2026, lessons L272): the Spartoo NL cards of the import of 2 Dec 2026 (feed 113551, only part
// of the shop's catalogue) that the import of 3 Dec 2026 23:05 from the full feed 19279 did not refresh. That import did
// not hide them itself: legacy-import keeps a shop's cards when more than half of them are missing, in case a download was
// cut short (MGW 4,469 of 6,055, KGW 2,518 of 3,470). Here they are hidden on purpose.
// Safe on its own: it hides the old cards ONLY when the site already has at least 3,000 Spartoo NL cards from the import of
// 3 Dec 2026 23:00 or later. Nothing is deleted (is_active = 0), and the ids are kept for a rollback.
// The SQL avoids the characters % < > & | ^ because the PowerShell tools pass it on a cmd line (wrangler --command).
import { pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';

const CUT = '2026-12-03 23:00:00';
const OLD = `retailer = 'Spartoo NL' AND updated_at BETWEEN '2000-01-01 00:00:00' AND '2026-12-03 22:59:59'`;
const NEW = `retailer = 'Spartoo NL' AND updated_at BETWEEN '${CUT}' AND '2100-01-01 00:00:00'`;

export function hideSelect() {
  return `WITH h AS (SELECT id, 'Spartoo NL card of 2 Dec 2026 not refreshed by the full feed 19279' AS reason, site_category, product_name FROM products
    WHERE is_active = 1 AND ${OLD} AND (SELECT COUNT(*) FROM products WHERE is_active = 1 AND ${NEW}) BETWEEN 3000 AND 100000000)`;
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
