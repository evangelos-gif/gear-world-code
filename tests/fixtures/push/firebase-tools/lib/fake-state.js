'use strict';
// Shared state of the fake firebase-tools, npx and npm (tests only). Everything lives in the folder GW_FAKE_STATE.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function dir() {
  const d = process.env.GW_FAKE_STATE;
  if (!d) throw new Error('GW_FAKE_STATE is not set');
  return d;
}
const file = (n) => path.join(dir(), n);
const has = (n) => fs.existsSync(file(n));
const read = (n) => (has(n) ? fs.readFileSync(file(n), 'utf8') : '');
const write = (n, t) => fs.writeFileSync(file(n), t);
const remove = (n) => fs.rmSync(file(n), { force: true });
const log = (line) => fs.appendFileSync(file('calls.log'), line + '\n');
const hex = (n) => crypto.randomBytes(Math.ceil(n / 2)).toString('hex').slice(0, n);
function digits(n) {
  let s = String(1 + (crypto.randomBytes(1)[0] % 9));
  while (s.length < n) s += String(crypto.randomBytes(1)[0] % 10);
  return s;
}

module.exports = { dir, file, has, read, write, remove, log, hex, digits };
