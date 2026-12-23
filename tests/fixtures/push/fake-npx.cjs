#!/usr/bin/env node
'use strict';
// FAKE "npx --yes eas-cli@latest ..." (tests only). Nothing is sent anywhere; state in GW_FAKE_STATE.
const fs = require('fs');
const path = require('path');
const st = require('./firebase-tools/lib/fake-state.js');

let args = process.argv.slice(2);
st.log('NPX ' + args.join(' ') + ' | cwd=' + process.cwd() + ' | novcs=' + (process.env.EAS_NO_VCS || ''));
if (args[0] === '--yes') args = args.slice(1);
if (args[0] !== 'eas-cli@latest') {
  console.error('fake npx: unknown package');
  process.exit(1);
}
args = args.slice(1);
const all = (n) => args.filter((a, i) => i > 0 && args[i - 1] === n);

switch (args[0]) {
  case 'whoami':
    if (process.env.GW_FAKE_NOLOGIN) {
      console.error('Not logged in');
      process.exit(1);
    }
    console.log('gearworld');
    break;
  case 'env:list': {
    const set = st.read('envset.txt').split(',').filter(Boolean);
    for (const e of all('--environment')) {
      console.log('Environment: ' + e);
      console.log('OTHER_PLAIN_VAR=plain-value-never-shown');
      if (set.includes(e)) console.log('GOOGLE_SERVICES_JSON=***** (This is a secret env variable that can only be accessed on EAS builder.)');
    }
    break;
  }
  case 'env:set': {
    if (process.env.GW_FAKE_ENVSET_FAIL) {
      console.error('fake env:set failed');
      process.exit(1);
    }
    const file = all('--value')[0];
    let ok = false;
    try {
      ok = JSON.parse(fs.readFileSync(file, 'utf8')).client[0].client_info.android_client_info.package_name === 'com.gearworldhub.app';
    } catch (e) {
      ok = false;
    }
    st.log('ENVSET_FILE ' + (ok ? 'ok' : 'bad'));
    st.write('envset-path.txt', file);
    st.write('envset.txt', all('--environment').join(','));
    console.log('Created a new variable GOOGLE_SERVICES_JSON');
    break;
  }
  case 'credentials': {
    let seen = false;
    try {
      seen = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'gw-fcm-v1-key.json'), 'utf8')).type === 'service_account';
    } catch (e) {
      seen = false;
    }
    st.log(seen ? 'KEY_SEEN' : 'KEY_NOT_SEEN');
    if (process.env.GW_FAKE_CRED_FAIL) process.exit(1);
    break;
  }
  default:
    console.error('fake eas: unknown command ' + args[0]);
    process.exit(1);
}
