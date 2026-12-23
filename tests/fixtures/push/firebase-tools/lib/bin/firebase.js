#!/usr/bin/env node
'use strict';
// FAKE firebase CLI (tests only): the commands gw-app-push-setup.ps1 uses, with state in GW_FAKE_STATE.
// GW_FAKE_TOS: the Firebase Terms of Service are not accepted until tos-ok.txt exists.
// GW_FAKE_PKG: package name written into google-services.json (default: the app's).
const fs = require('fs');
const path = require('path');
const st = require('../fake-state.js');

const args = process.argv.slice(2);
const dbg = process.env.FIREBASE_DEBUG_PATH || '';
st.log('FIREBASE ' + args.join(' ') + ' | debug=' + dbg + ' | cwd=' + process.cwd());
if (dbg) {
  fs.mkdirSync(dbg, { recursive: true });
  fs.appendFileSync(path.join(dbg, 'firebase-debug.log'), '[debug] ' + args.join(' ') + '\n');
}

const flag = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const json = (o) => process.stdout.write(JSON.stringify(o, null, 2) + '\n');
function fail(msg, code) {
  if (args.includes('--json')) json({ status: 'error', error: msg });
  else process.stderr.write('Error: ' + msg + '\n');
  process.exit(code || 2);
}
const email = () => st.read('login.txt').trim();
const project = () => st.read('project.txt').trim();
const firebaseProject = () => st.read('firebase.txt').trim();
const apps = () => (st.has('apps.json') ? JSON.parse(st.read('apps.json')) : []);
const tosOk = () => !process.env.GW_FAKE_TOS || st.has('tos-ok.txt');
const tosMsg = (id) =>
  'Failed to add Firebase to Google Cloud Platform project ' + id +
  ' because your account has not accepted the Firebase Terms of Service. Please accept the Terms of Service in the Firebase console at https://console.firebase.google.com/?forceCheckTos=true and try again.';

switch (args[0]) {
  case 'login':
    if (email() && !args.includes('--reauth')) {
      console.log('Already logged in as ' + email());
      break;
    }
    st.write('login.txt', process.env.GW_FAKE_EMAIL || 'owner@example.com');
    console.log('Success! Logged in as ' + email());
    break;
  case 'login:list':
    if (!email()) console.log('No authorized accounts, run "firebase login"');
    else console.log('Logged in as ' + email());
    break;
  case 'projects:create': {
    if (!email()) fail('Failed to authenticate, have you run firebase login?', 1);
    const id = args[1];
    if (project() === id) fail('Failed to create project because there is already a project with ID ' + id + '. Please try again with a unique project ID.');
    st.write('project.txt', id);
    if (!tosOk()) {
      if (dbg) fs.appendFileSync(path.join(dbg, 'firebase-debug.log'), 'Terms of Service not accepted\n');
      fail(tosMsg(id));
    }
    st.write('firebase.txt', id);
    json({ status: 'success', result: { projectId: id, projectNumber: st.digits(12), displayName: flag('-n') } });
    break;
  }
  case 'projects:addfirebase': {
    const id = args[1];
    if (project() !== id) fail('Failed to add Firebase to Google Cloud Platform project. See firebase-debug.log for more info.');
    if (!tosOk()) fail(tosMsg(id));
    st.write('firebase.txt', id);
    json({ status: 'success', result: { projectId: id, projectNumber: st.digits(12) } });
    break;
  }
  case 'apps:list': {
    if (!email() || firebaseProject() !== flag('--project')) fail('Failed to list Firebase ANDROID apps. See firebase-debug.log for more info.');
    json({ status: 'success', result: apps() });
    break;
  }
  case 'apps:create': {
    if (firebaseProject() !== flag('--project')) fail('Failed to create Android app');
    const app = { appId: '1:' + st.digits(12) + ':android:' + st.hex(16), displayName: args[2], packageName: flag('--package-name'), platform: 'ANDROID' };
    st.write('apps.json', JSON.stringify(apps().concat([app])));
    json({ status: 'success', result: app });
    break;
  }
  case 'apps:sdkconfig': {
    if (args.includes('--json')) st.log('SDKCONFIG_WITH_JSON');
    const out = flag('--out');
    const app = apps().find((a) => a.appId === args[2]);
    if (!app || !out) fail('app not found', 1);
    if (fs.existsSync(out)) fail(out + ' already exists', 1);
    const gs = {
      project_info: { project_number: '1', project_id: flag('--project') },
      client: [
        {
          client_info: { mobilesdk_app_id: app.appId, android_client_info: { package_name: process.env.GW_FAKE_PKG || app.packageName } },
          api_key: [{ current_key: 'AIza' + st.hex(35) }],
        },
      ],
    };
    fs.writeFileSync(out, JSON.stringify(gs, null, 2));
    st.write('last-api-key.txt', gs.client[0].api_key[0].current_key);
    console.log('App configuration is written in ' + out);
    break;
  }
  default:
    fail('unknown command ' + args[0], 1);
}
