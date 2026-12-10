// 10 Dec 2026 (chat 4): the check report of the 6 older sites' engine tools wrote «ΧΩΡΙΣ Awin: χωρίς προμήθεια» ("no Awin:
// no commission") next to every retailer whose links are not Awin links, but all 407 such retailers have a Linkwise, CJ,
// Daisycon, Rakuten, Adtraction or bol.com link. Now the report names the network of the links (or «άλλο δίκτυο»), with
// the link shapes of src/lib/network-subids.js. These tests read the 6 tools: the same block in each, the SQL it sends
// (run here on SQLite with real link shapes, each classified as networkOfLink() does), and the PowerShell file rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { networkOfLink, CJ_CLICK_HOSTS } from '../../src/lib/network-subids.js';

const TOOLS = ['cgw', 'hgw', 'ggw', 'wgw', 'kgw', 'mgw'].map(c => `tools/${c}-engine.ps1`);
const bytes = f => readFileSync(f);
const textOf = f => bytes(f).subarray(3).toString('utf8');

// The $NetworkShapes of a tool: [column, label, SQL condition] (PowerShell '' is one quote in SQL).
function shapesOf(t) {
  const block = t.slice(t.indexOf('$NetworkShapes = @('), t.indexOf('\n)', t.indexOf('$NetworkShapes = @(')));
  return [...block.matchAll(/@\('(\w+)', '([^']+)', '((?:[^']|'')*)'\)/g)].map(m => [m[1], m[2], m[3].replace(/''/g, "'")]);
}
// The SQL Get-NetworkSql builds from them (the same text, written here in JavaScript).
const sqlOf = shapes => `SELECT retailer, COUNT(*) AS n, ${shapes.map(([c]) => `SUM(net = '${c}') AS ${c}`).join(', ')} FROM (SELECT retailer, CASE ${shapes.map(([c, , w]) => `WHEN ${w} THEN '${c}'`).join(' ')} ELSE 'other' END AS net FROM products WHERE is_active = 1) GROUP BY retailer ORDER BY n DESC`;

test('the 6 engine tools: no "no commission" line; the network of the links, from the same block in each tool', () => {
  const first = shapesOf(textOf(TOOLS[0]));
  for (const f of TOOLS) {
    const b = bytes(f);
    assert.deepEqual([...b.subarray(0, 3)], [0xef, 0xbb, 0xbf], `${f}: UTF-8 with BOM`);
    const t = textOf(f);
    assert.ok(!/χωρίς προμήθεια|ΧΩΡΙΣ Awin/.test(t), `${f}: no "no commission"`);
    assert.match(t, /\$rets = Read-Db \$[a-z]{3} \(Get-NetworkSql\)\r\n/, f);
    assert.match(t, /\$fix = (Get-NetworkLabel \$r|\$\(if \('Tooled Up', 'My Tool Shed' -contains \[string\]\$r\.retailer\) \{ 'η νέα μηχανή φτιάχνει link Awin' \} else \{ Get-NetworkLabel \$r \}\))\r\n/, f);
    assert.match(t, /if \(\$known -lt \$n\) \{ \$parts \+= ,@\('άλλο δίκτυο', \(\$n - \$known\)\) \}/, f);
    assert.deepEqual(shapesOf(t), first, `${f}: the same networks as ${TOOLS[0]}`);
    // The lines this change wrote end in CRLF, and since 11 Dec 2026 every line of the 6 tools (cgw-engine.ps1 had 14
    // LF-only lines, CLAUDE.md: UTF-8 with BOM and CRLF).
    const block = t.slice(t.indexOf('# The affiliate network of each product link'), t.indexOf('# The version of the Worker that is live now'));
    assert.ok(block.length > 1000 && !/[^\r]\n/.test(block), `${f}: CRLF`);
    assert.ok(!/(^|[^\r])\n/.test(t) && t.endsWith('\r\n'), `${f}: every line ends in CRLF`);
    // Windows PowerShell 5.1 only (CLAUDE.md).
    assert.ok(!/\?\?|\?\.|&&|\|\||-AsHashtable|-Parallel/.test(block), `${f}: PowerShell 5.1 syntax`);
  }
  assert.deepEqual(first.map(x => x[0]), ['awin', 'linkwise', 'cj', 'daisycon', 'rakuten', 'adtraction', 'bol']);
  // Invoke-Wrangler refuses & | < > ^ % (the SQL goes through a .cmd file), and Read-Db takes one SELECT only.
  const sql = sqlOf(first);
  assert.ok(!/[&|<>^%;]/.test(sql), sql);
  assert.ok(!/\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|PRAGMA)\b/i.test(sql));
  assert.match(sql, /^SELECT\s/);
  // Every CJ click domain of the engine (CJ_CLICK_HOSTS) is in the CJ condition, and nothing else.
  const cj = first.find(x => x[0] === 'cj')[2];
  const hosts = [...cj.matchAll(/instr\(affiliate_url, '([a-z.]+)\/'\)/g)].map(m => m[1]);
  assert.deepEqual(hosts.sort(), String(CJ_CLICK_HOSTS).match(/\(([a-z\\.|]+)\)\$/)[1].replace(/\\\./g, '.').split('|').sort());
});

test('the SQL of the report counts each link once, in the network networkOfLink() gives it; anything else is "other"', () => {
  const shapes = shapesOf(textOf('tools/wgw-engine.ps1'));
  const LINKS = [
    'https://www.awin1.com/cread.php?awinmid=30645&awinaffid=3057233&ued=https%3A%2F%2Fwww.coes.co.uk%2Fa',
    'https://www.awin1.com/pclick.php?p=1&a=1&m=123932',
    'https://go.linkwi.se/z/12345-0/CD123/?lnkurl=https%3A%2F%2Fwww.example.gr%2Fp',
    'https://www.anrdoezrs.net/click-100-200?url=https%3A%2F%2Fwww.example.co.uk%2Fp',
    'https://www.kqzyfj.com/click-100-200',
    'https://www.tkqlhce.com/click-100-200?url=x',
    'https://ds1.nl/c/?si=1234&li=5678&wi=91011&dl=https%3A%2F%2Fwww.example.nl%2Fp',
    'https://click.linksynergy.com/deeplink?id=AbCdEf&mid=123&murl=https%3A%2F%2Fwww.example.com%2Fp',
    'https://track.adtraction.com/t/t?a=1234&as=5678&t=2&tk=1&url=https%3A%2F%2Fwww.example.se%2Fp',
    'https://partner.bol.com/click/click?p=2&t=url&s=1234&f=TXL&url=https%3A%2F%2Fwww.bol.com%2Fp&name=x',
    'https://www.example.com/product/1'
  ];
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE products (id INTEGER PRIMARY KEY, retailer TEXT, affiliate_url TEXT, is_active INTEGER)');
  const ins = sql.prepare('INSERT INTO products (retailer, affiliate_url, is_active) VALUES (?, ?, ?)');
  LINKS.forEach((u, i) => ins.run(`R${i}`, u, 1));
  ins.run('R0', LINKS[0], 0);
  const rows = sql.prepare(sqlOf(shapes)).all();
  const net = u => { const n = /^https:\/\/www\.awin1\.com\//.test(u) ? 'awin' : networkOfLink(new URL(u)); return n || 'other'; };
  LINKS.forEach((u, i) => {
    const row = rows.find(r => r.retailer === `R${i}`);
    assert.equal(row.n, 1, `${u}: active rows only`);
    const got = shapes.map(([c]) => c).filter(c => row[c] === 1);
    assert.deepEqual(got, net(u) === 'other' ? [] : [net(u)], u);
  });
});
