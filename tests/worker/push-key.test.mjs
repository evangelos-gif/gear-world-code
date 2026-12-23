// Tests of tools/gw-app-push-key.cjs (Android FCM V1 key helper) against a FAKE firebase-tools (no network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const helper = path.join(root, 'tools', 'gw-app-push-key.cjs');
const lib = path.join(root, 'tests', 'fixtures', 'push', 'firebase-tools', 'lib');
const PROJECT = 'gw-app-push-test01';
const LEGACY = 'iam.disableServiceAccountKeyCreation';
const MANAGED = 'iam.managed.disableServiceAccountKeyCreation';
const require = createRequire(import.meta.url);

function setup({ login = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-push-key-'));
  const state = path.join(dir, 'state');
  fs.mkdirSync(state);
  if (login) fs.writeFileSync(path.join(state, 'login.txt'), 'owner@example.com');
  return { dir, state, key: path.join(dir, 'app', 'gw-fcm-v1-key.json'), marker: path.join(dir, 'push-policy-override.json') };
}

function run(ctx, args, env = {}) {
  fs.mkdirSync(path.dirname(ctx.key), { recursive: true });
  const r = spawnSync(process.execPath, [helper, ...args], {
    encoding: 'utf8',
    env: { PATH: process.env.PATH, GW_FAKE_STATE: ctx.state, ...env },
  });
  const calls = fs.existsSync(path.join(ctx.state, 'calls.log')) ? fs.readFileSync(path.join(ctx.state, 'calls.log'), 'utf8') : '';
  return { code: r.status, out: r.stdout, err: r.stderr, calls };
}

const keyArgs = (ctx, extra = []) => ['key', '--lib', lib, '--project', PROJECT, '--out', ctx.key, '--retry-seconds', '0', '--retry-minutes', '0.05', ...extra];
const onceArgs = (ctx) => keyArgs(ctx, ['--allow-once', '--marker', ctx.marker]);
const secretOf = (ctx) => fs.readFileSync(path.join(ctx.state, 'last-private-key.txt'), 'utf8');
const dataOf = (ctx) => fs.readFileSync(path.join(ctx.state, 'last-key-data.txt'), 'utf8');
const count = (text, re) => (text.match(re) || []).length;

test('push helper: not signed in gives exit 4 and nothing else', () => {
  const ctx = setup({ login: false });
  const r = run(ctx, keyArgs(ctx));
  assert.equal(r.code, 4);
  assert.match(r.out, /^NOT_LOGGED_IN/m);
  assert.doesNotMatch(r.calls, /API |ENABLE/);
});

test('push helper: whoami shows the signed-in account', () => {
  const ctx = setup();
  const r = run(ctx, ['whoami', '--lib', lib]);
  assert.equal(r.code, 0);
  assert.match(r.out, /^ACCOUNT owner@example\.com$/m);
});

test('push helper: policy check is read-only and says POLICY OK', () => {
  const ctx = setup();
  const r = run(ctx, ['policy', '--lib', lib, '--project', PROJECT]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^POLICY OK$/m);
  assert.equal(count(r.calls, /:getEffectivePolicy noquota/g), 2);
  assert.doesNotMatch(r.calls, /ENABLE|API POST|API DELETE|KEY_CREATED/);
});

test('push helper: policy check reports which constraint blocks (exit 3)', () => {
  const ctx = setup();
  const r = run(ctx, ['policy', '--lib', lib, '--project', PROJECT], { GW_FAKE_POLICY: 'legacy' });
  assert.equal(r.code, 3);
  assert.match(r.out, new RegExp('^POLICY BLOCKS ' + LEGACY.replace(/\./g, '\\.') + '$', 'm'));
});

test('push helper: policy check falls back to the project quota, and says UNKNOWN when it cannot read', () => {
  const ctx = setup();
  const r = run(ctx, ['policy', '--lib', lib, '--project', PROJECT], { GW_FAKE_QUOTA_ONLY: '1' });
  assert.equal(r.code, 0, r.out);
  assert.match(r.calls, /:getEffectivePolicy quota/);
  const ctx2 = setup();
  const r2 = run(ctx2, ['policy', '--lib', lib, '--project', PROJECT], { GW_FAKE_POLICY_READ_FAIL: '1' });
  assert.equal(r2.code, 5);
  assert.match(r2.out, /^POLICY UNKNOWN /m);
});

test('push helper: creates ONE key into a new private file and prints only its first 6 characters', () => {
  const ctx = setup();
  const r = run(ctx, keyArgs(ctx));
  assert.equal(r.code, 0, r.out);
  for (const api of ['iam.googleapis.com', 'fcm.googleapis.com', 'orgpolicy.googleapis.com']) assert.match(r.calls, new RegExp('ENABLE ' + api.replace(/\./g, '\\.')));
  assert.match(r.out, /^POLICY OK$/m);
  assert.match(r.out, /^KEY_OK [0-9a-f]{6}$/m);
  assert.equal(count(r.calls, /KEY_CREATED/g), 1);
  assert.match(r.calls, /KEY_CREATED [0-9a-f]{40} \{"privateKeyType":"TYPE_GOOGLE_CREDENTIALS_FILE","keyAlgorithm":"KEY_ALG_RSA_2048"\}/);
  assert.match(r.calls, /serviceAccounts\/firebase-adminsdk-ab12c@[^/]+\/keys quota/);
  const k = JSON.parse(fs.readFileSync(ctx.key, 'utf8'));
  assert.equal(k.type, 'service_account');
  if (process.platform !== 'win32') assert.equal(fs.statSync(ctx.key).mode & 0o777, 0o600);
  assert.ok(!r.out.includes(secretOf(ctx)) && !r.out.includes(dataOf(ctx)) && !r.err.includes(secretOf(ctx)), 'key material printed');
});

test('push helper: an existing key file is never overwritten, and the new key is removed in Google', () => {
  const ctx = setup();
  fs.mkdirSync(path.dirname(ctx.key), { recursive: true });
  fs.writeFileSync(ctx.key, 'old');
  const r = run(ctx, keyArgs(ctx));
  assert.equal(r.code, 11);
  assert.match(r.out, /^KEY_WRITE_FAILED removed-in-google/m);
  assert.equal(fs.readFileSync(ctx.key, 'utf8'), 'old');
  assert.equal(count(r.calls, /KEY_DELETED/g), 1);
  const ctx2 = setup();
  const r2 = run(ctx2, keyArgs(ctx2), { GW_FAKE_BAD_KEY: '1' });
  assert.equal(r2.code, 11);
  assert.ok(!fs.existsSync(ctx2.key));
  assert.match(r2.calls, /KEY_DELETED/);
});

test('push helper: a blocking policy without --allow-once makes no key and no exception', () => {
  const ctx = setup();
  const r = run(ctx, keyArgs(ctx), { GW_FAKE_POLICY: 'both' });
  assert.equal(r.code, 3);
  assert.match(r.out, /^POLICY BLOCKS /m);
  assert.ok(!fs.existsSync(ctx.key));
  assert.doesNotMatch(r.calls, /KEY_CREATED|OVERRIDE_CREATED/);
});

test('push helper: --allow-once sets a project-only exception, retries, and always removes it', () => {
  const ctx = setup();
  const r = run(ctx, onceArgs(ctx), { GW_FAKE_POLICY: 'both', GW_FAKE_PROPAGATE: '2' });
  assert.equal(r.code, 0, r.out);
  assert.match(r.calls, new RegExp('OVERRIDE_CREATED ' + MANAGED.replace(/\./g, '\\.') + ' \\{"rules":\\[\\{"enforce":false\\}\\]\\}'));
  assert.match(r.calls, new RegExp('OVERRIDE_CREATED ' + LEGACY.replace(/\./g, '\\.') + ' \\{"rules":\\[\\{"enforce":false\\}\\]\\}'));
  assert.equal(count(r.out, /^WAIT /gm), 2);
  assert.match(r.out, /^KEY_OK [0-9a-f]{6}$/m);
  assert.equal(count(r.calls, /OVERRIDE_DELETED/g), 2);
  assert.match(r.out, /^POLICY_RESTORED$/m);
  assert.ok(!fs.existsSync(ctx.marker), 'marker left');
  assert.ok(fs.existsSync(ctx.key));
});

test('push helper: --allow-once only overrides the constraint that blocks', () => {
  const ctx = setup();
  const r = run(ctx, onceArgs(ctx), { GW_FAKE_POLICY: 'managed' });
  assert.equal(r.code, 0, r.out);
  assert.equal(count(r.calls, /OVERRIDE_CREATED/g), 1);
  assert.match(r.calls, new RegExp('OVERRIDE_CREATED ' + MANAGED.replace(/\./g, '\\.')));
});

test('push helper: no Organization Policy Administrator role stops cleanly (exit 6), nothing left', () => {
  const ctx = setup();
  const r = run(ctx, onceArgs(ctx), { GW_FAKE_POLICY: 'legacy', GW_FAKE_NO_ADMIN: '1' });
  assert.equal(r.code, 6);
  assert.match(r.out, /^POLICY_ADMIN_MISSING$/m);
  assert.match(r.out, /^POLICY_RESTORED$/m);
  assert.ok(!fs.existsSync(ctx.key) && !fs.existsSync(ctx.marker));
  assert.doesNotMatch(r.calls, /KEY_CREATED|OVERRIDE_CREATED|setIamPolicy/);
});

test('push helper: when the exception never reaches IAM, it gives up and still removes it', () => {
  const ctx = setup();
  const r = run(ctx, [...keyArgs(ctx).slice(0, -1), '0.0001', '--allow-once', '--marker', ctx.marker], { GW_FAKE_POLICY: 'legacy', GW_FAKE_PROPAGATE: '1000' });
  assert.equal(r.code, 3);
  assert.match(r.out, /^KEY_TIMEOUT$/m);
  assert.match(r.out, /^POLICY_RESTORED$/m);
  assert.match(r.calls, /OVERRIDE_DELETED/);
  assert.ok(!fs.existsSync(ctx.key));
});

test('push helper: a policy that blocks without showing it gets the exception for both constraints', () => {
  const ctx = setup();
  const r = run(ctx, onceArgs(ctx), { GW_FAKE_HIDDEN_BLOCK: '1' });
  assert.equal(r.code, 0, r.out);
  assert.equal(count(r.calls, /OVERRIDE_CREATED/g), 2);
  assert.equal(count(r.calls, /OVERRIDE_DELETED/g), 2);
});

test('push helper: an exception that cannot be removed is reported (exit 9) and kept in the marker', () => {
  const ctx = setup();
  const r = run(ctx, onceArgs(ctx), { GW_FAKE_POLICY: 'legacy', GW_FAKE_DELETE_FAIL: '1' });
  assert.equal(r.code, 9);
  assert.match(r.out, /^POLICY_RESTORE_FAILED /m);
  assert.deepEqual(JSON.parse(fs.readFileSync(ctx.marker, 'utf8')).constraints, [LEGACY]);
  const r2 = run(ctx, ['restore', '--lib', lib, '--marker', ctx.marker]);
  assert.equal(r2.code, 0, r2.out);
  assert.ok(!fs.existsSync(ctx.marker));
});

test('push helper: no firebase-adminsdk account gives exit 8; missing firebase-tools modules give exit 10', () => {
  const ctx = setup();
  assert.equal(run(ctx, keyArgs(ctx), { GW_FAKE_NO_SA: '1' }).code, 8);
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'gw-push-nolib-'));
  const r = run(ctx, ['whoami', '--lib', empty]);
  assert.equal(r.code, 10);
  assert.match(r.out, /^MISSING_MODULE lib\/requireAuth\.js$/m);
  assert.equal(run(ctx, ['key', '--lib', lib, '--project', 'Bad_Id', '--out', ctx.key]).code, 2);
});

test('push helper: scrub removes keys, tokens and long base64', () => {
  const { scrub } = require(helper);
  const b64 = Buffer.from('x'.repeat(120)).toString('base64');
  const t = scrub('a ' + b64 + ' ya29.abcdefghijk "private_key": "-----BEGIN XYZ-----\\nAAA" AIza' + 'b'.repeat(35));
  assert.ok(!t.includes(b64) && !t.includes('ya29.abc') && !t.includes('AAA') && !t.includes('AIzab'));
});
