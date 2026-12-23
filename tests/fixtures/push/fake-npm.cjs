#!/usr/bin/env node
'use strict';
// FAKE "npm --prefix <dir> install firebase-tools@<version> --no-audit --no-fund" (tests only):
// copies the fake firebase-tools next to this file into <dir>/node_modules/firebase-tools.
const fs = require('fs');
const path = require('path');
const st = require('./firebase-tools/lib/fake-state.js');

const args = process.argv.slice(2);
st.log('NPM ' + args.join(' '));
if (process.env.GW_FAKE_NPM_FAIL) process.exit(1);
const prefix = args[args.indexOf('--prefix') + 1];
const spec = args.find((a) => a.startsWith('firebase-tools@'));
if (!prefix || !spec || args[args.indexOf('--prefix') + 2] !== 'install') {
  console.error('fake npm: unexpected arguments');
  process.exit(1);
}
const dst = path.join(prefix, 'node_modules', 'firebase-tools');
fs.cpSync(path.join(__dirname, 'firebase-tools'), dst, { recursive: true });
const pj = path.join(dst, 'package.json');
const p = JSON.parse(fs.readFileSync(pj, 'utf8'));
p.version = spec.split('@')[1];
fs.writeFileSync(pj, JSON.stringify(p, null, 2) + '\n');
console.log('added 1 package');
