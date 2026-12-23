#!/usr/bin/env node
/*
 * Gear World app push (Android, FCM V1) - helper of tools/gw-app-push-setup.ps1.
 *
 * Uses the sign-in that the owner made with "firebase login" in the pinned firebase-tools
 * (lib/requireAuth, lib/apiv2, lib/configstore, lib/ensureApiEnabled of that version).
 * It prints only short ASCII status lines. It never prints tokens or key material:
 * the key goes straight from Google into one new file (flag "wx", mode 0600).
 *
 * Commands (all need --lib <path to node_modules/firebase-tools/lib>):
 *   whoami                                   who is signed in (no network)
 *   policy  --project <id>                   READ-ONLY: is service account key creation blocked by an org policy?
 *   key     --project <id> --out <file>      enables iam, fcm and orgpolicy APIs, checks the policy, creates ONE key
 *           [--allow-once --marker <file>]   ...with a project-only exception while the key is made, removed again
 *           [--retry-seconds 30] [--retry-minutes 10]
 *   restore --marker <file>                  removes the project-only exceptions listed in the marker file
 *
 * Exit codes: 0 ok, 1 error, 2 bad arguments, 3 the policy blocks keys, 4 not signed in, 5 policy unknown,
 *   6 no Organization Policy Administrator role, 7 a project policy already exists, 8 no firebase-adminsdk account,
 *   9 an exception could not be removed, 10 firebase-tools modules missing, 11 key file not written.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const CONSTRAINTS = ['iam.managed.disableServiceAccountKeyCreation', 'iam.disableServiceAccountKeyCreation'];
const APIS = ['iam.googleapis.com', 'fcm.googleapis.com', 'orgpolicy.googleapis.com'];
const PROJECT_RE = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const IAM = 'https://iam.googleapis.com';
const ORGPOLICY = 'https://orgpolicy.googleapis.com';

class Stop extends Error {
  constructor(code, line) {
    super(line);
    this.code = code;
    this.line = line;
  }
}

function out(line) {
  process.stdout.write(String(line).replace(/[^\x20-\x7e]/g, '?') + '\n');
}

/** Removes anything that could be key material or a token from a text before it is printed. */
function scrub(text) {
  return String(text === undefined || text === null ? '' : text)
    .replace(/-----BEGIN[\s\S]*?(-----END[^-]*-----|$)/g, '[key removed]')
    .replace(/"?private_?[kK]ey(_?[dD]ata|_id)?"?\s*[:=]\s*"[^"]*"?/g, 'private_key=[removed]')
    .replace(/ya29\.[0-9A-Za-z_.\-]+/g, '[token removed]')
    .replace(/1\/\/[0-9A-Za-z_\-]{10,}/g, '[token removed]')
    .replace(/AIza[0-9A-Za-z_\-]{20,}/g, '[api key removed]')
    .replace(/[A-Za-z0-9+/=_\-]{40,}/g, '[long text removed]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

function parseArgs(argv) {
  const a = { cmd: argv[0] || '', allowOnce: false, retrySeconds: 30, retryMinutes: 10 };
  for (let i = 1; i < argv.length; i++) {
    const k = argv[i];
    const next = () => {
      i++;
      if (i >= argv.length) throw new Stop(2, 'ERROR bad-arguments ' + scrub(k));
      return argv[i];
    };
    if (k === '--lib') a.lib = next();
    else if (k === '--project') a.project = next();
    else if (k === '--out') a.out = next();
    else if (k === '--marker') a.marker = next();
    else if (k === '--allow-once') a.allowOnce = true;
    else if (k === '--retry-seconds') a.retrySeconds = Number(next());
    else if (k === '--retry-minutes') a.retryMinutes = Number(next());
    else throw new Stop(2, 'ERROR bad-arguments ' + scrub(k));
  }
  if (!['whoami', 'policy', 'key', 'restore'].includes(a.cmd)) throw new Stop(2, 'ERROR bad-arguments command');
  if (!a.lib) throw new Stop(2, 'ERROR bad-arguments --lib');
  if ((a.cmd === 'policy' || a.cmd === 'key') && !PROJECT_RE.test(a.project || '')) throw new Stop(2, 'ERROR bad-arguments --project');
  if (a.cmd === 'key' && !a.out) throw new Stop(2, 'ERROR bad-arguments --out');
  if ((a.allowOnce || a.cmd === 'restore') && !a.marker) throw new Stop(2, 'ERROR bad-arguments --marker');
  if (!(a.retrySeconds >= 0) || !(a.retryMinutes >= 0)) throw new Stop(2, 'ERROR bad-arguments retry');
  return a;
}

/** The firebase-tools modules this helper reuses. Stops (exit 10) if this version does not have them. */
function load(lib) {
  const m = {};
  for (const n of ['requireAuth', 'apiv2', 'configstore', 'ensureApiEnabled']) {
    const f = path.join(lib, n + '.js');
    if (!fs.existsSync(f)) throw new Stop(10, 'MISSING_MODULE lib/' + n + '.js');
    m[n] = require(f);
  }
  if (typeof m.requireAuth.requireAuth !== 'function') throw new Stop(10, 'MISSING_MODULE requireAuth.requireAuth');
  if (typeof m.apiv2.Client !== 'function') throw new Stop(10, 'MISSING_MODULE apiv2.Client');
  const store = m.configstore.configstore;
  if (!store || typeof store.get !== 'function') throw new Stop(10, 'MISSING_MODULE configstore.configstore');
  // ensureApiEnabled.ensure is used when present; otherwise the helper enables the APIs itself (see enableApi).
  return m;
}

function account(m) {
  const store = m.configstore.configstore;
  const user = store.get('user');
  const tokens = store.get('tokens');
  if (!user || !user.email || !tokens || !tokens.refresh_token) throw new Stop(4, 'NOT_LOGGED_IN');
  return { user, tokens };
}

async function signIn(m) {
  // Only the account signed in with "firebase login" is used, never a token from the environment.
  delete process.env.FIREBASE_TOKEN;
  delete process.env.GOOGLE_CLOUD_QUOTA_PROJECT;
  const acct = account(m);
  const options = { user: acct.user, tokens: acct.tokens };
  let email = '';
  try {
    email = await m.requireAuth.requireAuth(options);
  } catch (e) {
    throw new Stop(4, 'NOT_LOGGED_IN ' + scrub(e && e.message));
  }
  out('ACCOUNT ' + String(email || acct.user.email));
}

/** Status, reason and message of an apiv2 error (FirebaseError with context.body, or its .original). */
function info(e) {
  let x = e;
  for (let i = 0; i < 4 && x && !(x.context && x.context.body); i++) x = x.original;
  const body = x && x.context ? x.context.body : undefined;
  const er = body && typeof body.error === 'object' && body.error ? body.error : {};
  const status = Number(er.code || (x && x.status) || (e && e.status) || 0);
  return {
    status,
    reason: String(er.status || ''),
    text: String(er.message || (e && e.message) || e),
    details: JSON.stringify(er.details || []),
  };
}

function errLine(prefix, e) {
  const i = info(e);
  return prefix + ' ' + (i.status || '-') + ' ' + (i.reason || '-') + ' ' + scrub(i.text);
}

function isServiceDisabled(i) {
  return i.reason === 'SERVICE_DISABLED' || /SERVICE_DISABLED|has not been used in project|is disabled/i.test(i.text + i.details);
}

function makeApi(m, project) {
  const iam = new m.apiv2.Client({ urlPrefix: IAM, apiVersion: 'v1', auth: true });
  const org = new m.apiv2.Client({ urlPrefix: ORGPOLICY, apiVersion: 'v2', auth: true });
  // Quota and billing of these calls go to the Gear World project itself (not to the CLI's own project).
  const q = { headers: { 'x-goog-user-project': project }, skipLog: { body: true, resBody: true } };
  const noQ = { ignoreQuotaProject: true, skipLog: { body: true, resBody: true } };
  const opts = (quota) => JSON.parse(JSON.stringify(quota ? q : noQ));
  return { iam, org, opts };
}

async function enableApi(m, project, api) {
  if (typeof m.ensureApiEnabled.ensure === 'function') {
    await m.ensureApiEnabled.ensure(project, api, 'gear-world', true);
    return;
  }
  // Fallback for a firebase-tools without ensureApiEnabled.ensure: Service Usage API directly.
  const su = new m.apiv2.Client({ urlPrefix: 'https://serviceusage.googleapis.com', apiVersion: 'v1', auth: true });
  const h = { headers: { 'x-goog-user-project': project }, skipLog: { resBody: true } };
  await su.post('/projects/' + project + '/services/' + api + ':enable', undefined, JSON.parse(JSON.stringify(h)));
  for (let i = 0; i < 30; i++) {
    const r = await su.get('/projects/' + project + '/services/' + api, JSON.parse(JSON.stringify(h)));
    if (r.body && r.body.state === 'ENABLED') return;
    await sleep(10000);
  }
  throw new Error('API ' + api + ' not enabled after 5 minutes');
}

async function enableApis(m, project) {
  for (const api of APIS) {
    try {
      await enableApi(m, project, api);
      out('API_OK ' + api);
    } catch (e) {
      throw new Stop(1, errLine('API_FAIL ' + api, e));
    }
  }
}

function enforced(policy) {
  const rules = (policy && policy.spec && Array.isArray(policy.spec.rules)) ? policy.spec.rules : [];
  return rules.some((r) => r && (r.enforce === true || r.enforce === 'true'));
}

/** READ-ONLY. Returns { blocks: [...], unknown: [...] } for the two constraints that can block key creation. */
async function readPolicy(api, project, quotaFirst) {
  const blocks = [];
  const unknown = [];
  for (const c of CONSTRAINTS) {
    const p = '/projects/' + project + '/policies/' + c + ':getEffectivePolicy';
    let res = null;
    let last = null;
    for (const quota of quotaFirst ? [true, false] : [false, true]) {
      try {
        res = await api.org.get(p, api.opts(quota));
        break;
      } catch (e) {
        last = e;
        const i = info(e);
        // A constraint this organization does not know cannot block anything.
        if (i.status === 404 || (i.status === 400 && /constraint|not found|does not exist/i.test(i.text))) {
          res = { body: {} };
          break;
        }
      }
    }
    if (!res) {
      const i = info(last);
      unknown.push(c);
      out('POLICY_READ_FAIL ' + c + ' ' + (i.status || '-') + ' ' + (isServiceDisabled(i) ? 'SERVICE_DISABLED' : (i.reason || '-')));
      continue;
    }
    if (enforced(res.body)) blocks.push(c);
  }
  return { blocks, unknown };
}

function printPolicy(r) {
  if (r.blocks.length > 0) out('POLICY BLOCKS ' + r.blocks.join(','));
  else if (r.unknown.length > 0) out('POLICY UNKNOWN ' + r.unknown.join(','));
  else out('POLICY OK');
}

/** READ-ONLY: is a policy set on the project itself for this constraint? */
async function projectPolicyExists(api, project, c) {
  try {
    await api.org.get('/projects/' + project + '/policies/' + c, api.opts(true));
    return true;
  } catch (e) {
    if (info(e).status === 404) return false;
    throw e;
  }
}

async function findAdminSdkAccount(api, project) {
  let token = '';
  for (let page = 0; page < 20; page++) {
    const o = api.opts(true);
    o.queryParams = { pageSize: '100' };
    if (token) o.queryParams.pageToken = token;
    const r = await api.iam.get('/projects/' + project + '/serviceAccounts', o);
    const list = (r.body && r.body.accounts) || [];
    const hit = list.find((a) => a && typeof a.email === 'string' && /^firebase-adminsdk-[a-z0-9]+@/.test(a.email));
    if (hit) return hit.email;
    token = r.body && r.body.nextPageToken;
    if (!token) break;
  }
  return '';
}

function isPolicyBlock(e) {
  const i = info(e);
  return i.reason === 'FAILED_PRECONDITION' || /disableServiceAccountKeyCreation|Key creation is not allowed/i.test(i.text + i.details);
}

/** Creates one key and writes it to a new file. Throws the API error unchanged when Google refuses. */
async function createKey(api, project, email, file) {
  const o = api.opts(true);
  const r = await api.iam.post(
    '/projects/' + project + '/serviceAccounts/' + email + '/keys',
    { privateKeyType: 'TYPE_GOOGLE_CREDENTIALS_FILE', keyAlgorithm: 'KEY_ALG_RSA_2048' },
    o,
  );
  const body = r.body || {};
  const name = String(body.name || '');
  const keyId = name.split('/').pop() || '';
  let data = null;
  try {
    data = Buffer.from(String(body.privateKeyData || ''), 'base64');
    let ok = false;
    try {
      const parsed = JSON.parse(data.toString('utf8'));
      ok = parsed && parsed.type === 'service_account' && typeof parsed.private_key === 'string' && typeof parsed.client_email === 'string';
    } catch (e) {
      ok = false;
    }
    if (!ok || !keyId) throw new Error('the answer from Google is not a service account key');
    fs.writeFileSync(file, data, { mode: 0o600, flag: 'wx' });
  } catch (e) {
    // The key exists in Google Cloud but not on the PC: remove it there so nothing is left behind.
    let removed = false;
    if (name) {
      try {
        await api.iam.delete('/' + name, api.opts(true));
        removed = true;
      } catch (e2) {
        removed = false;
      }
    }
    throw new Stop(11, 'KEY_WRITE_FAILED ' + (removed ? 'removed-in-google' : 'still-in-google ' + keyId.slice(0, 6)) + ' ' + scrub(e && (e.code || e.message)));
  } finally {
    if (data) data.fill(0);
    if (body.privateKeyData) body.privateKeyData = '';
  }
  return keyId;
}

function readMarker(file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (j && PROJECT_RE.test(j.project || '') && Array.isArray(j.constraints)) {
      return { project: j.project, constraints: j.constraints.filter((c) => CONSTRAINTS.includes(c)) };
    }
  } catch (e) {
    // no marker
  }
  return null;
}

function writeMarker(file, project, constraints) {
  fs.writeFileSync(file, JSON.stringify({ project, constraints, created: new Date().toISOString() }, null, 2) + '\n');
}

/** Deletes the project-only exceptions listed in the marker; removes the marker when all are gone. */
async function restore(m, markerFile) {
  const mk = readMarker(markerFile);
  if (!mk) {
    out('POLICY_RESTORED');
    return 0;
  }
  const api = makeApi(m, mk.project);
  const left = [];
  for (const c of mk.constraints) {
    let gone = false;
    for (let attempt = 0; attempt < 3 && !gone; attempt++) {
      try {
        await api.org.delete('/projects/' + mk.project + '/policies/' + c, api.opts(true));
        gone = true;
      } catch (e) {
        if (info(e).status === 404) gone = true;
        else if (attempt < 2) await sleep(3000);
      }
    }
    if (!gone) left.push(c);
  }
  if (left.length > 0) {
    writeMarker(markerFile, mk.project, left);
    out('POLICY_RESTORE_FAILED ' + left.join(','));
    return 9;
  }
  fs.rmSync(markerFile, { force: true });
  out('POLICY_RESTORED');
  return 0;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function keyCommand(m, a) {
  const api = makeApi(m, a.project);
  if (a.allowOnce && readMarker(a.marker)) {
    // An exception left by an earlier run that was cut off: remove it first.
    const r = await restore(m, a.marker);
    if (r !== 0) return r;
  }
  await enableApis(m, a.project);
  const pol = await readPolicy(api, a.project, true);
  printPolicy(pol);
  const email = await findAdminSdkAccount(api, a.project).catch((e) => {
    throw new Stop(1, errLine('ERROR service-accounts', e));
  });
  if (!email) throw new Stop(8, 'SA_MISSING');
  out('SA_OK');

  let blocks = pol.blocks.slice();
  if (blocks.length === 0) {
    try {
      const id = await createKey(api, a.project, email, a.out);
      out('KEY_OK ' + id.slice(0, 6));
      return 0;
    } catch (e) {
      if (e instanceof Stop) throw e;
      if (!isPolicyBlock(e)) throw new Stop(1, errLine('ERROR key', e));
      // Google refused because of a policy the read above could not see: the unreadable ones (or both) block.
      blocks = pol.unknown.length > 0 ? pol.unknown.slice() : CONSTRAINTS.slice();
      out('POLICY BLOCKS ' + blocks.join(','));
    }
  }
  if (!a.allowOnce) return 3;

  // Project-only exception, only for the constraints that block, removed again in "finally".
  for (const c of blocks) {
    let exists = false;
    try {
      exists = await projectPolicyExists(api, a.project, c);
    } catch (e) {
      throw new Stop(1, errLine('ERROR policy-read', e));
    }
    if (exists) {
      out('POLICY_EXISTS ' + c);
      return 7;
    }
  }
  const made = [];
  let code = 1;
  try {
    for (const c of blocks) {
      writeMarker(a.marker, a.project, made.concat([c]));
      try {
        await api.org.post(
          '/projects/' + a.project + '/policies',
          { name: 'projects/' + a.project + '/policies/' + c, spec: { rules: [{ enforce: false }] } },
          api.opts(true),
        );
      } catch (e) {
        const i = info(e);
        writeMarker(a.marker, a.project, made);
        if (i.status === 403) {
          out('POLICY_ADMIN_MISSING');
          code = 6;
          return code;
        }
        if (i.status === 409) {
          out('POLICY_EXISTS ' + c);
          code = 7;
          return code;
        }
        throw new Stop(1, errLine('ERROR policy-exception', e));
      }
      made.push(c);
      out('OVERRIDE_SET ' + c);
    }
    // Policy changes take a few minutes to reach IAM: try again every 30 s, for up to about 10 minutes.
    const until = Date.now() + a.retryMinutes * 60000;
    for (let attempt = 1; ; attempt++) {
      try {
        const id = await createKey(api, a.project, email, a.out);
        out('KEY_OK ' + id.slice(0, 6));
        code = 0;
        return code;
      } catch (e) {
        if (e instanceof Stop) throw e;
        if (!isPolicyBlock(e)) throw new Stop(1, errLine('ERROR key', e));
        if (Date.now() + a.retrySeconds * 1000 > until) {
          out('KEY_TIMEOUT');
          code = 3;
          return code;
        }
        out('WAIT ' + attempt + ' ' + a.retrySeconds);
        await sleep(a.retrySeconds * 1000);
      }
    }
  } finally {
    const r = await restore(m, a.marker);
    if (r !== 0 && code === 0) code = r;
    if (r !== 0) process.exitCode = r;
  }
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  const m = load(path.resolve(a.lib));
  if (a.cmd === 'whoami') {
    const acct = account(m);
    out('ACCOUNT ' + acct.user.email);
    return 0;
  }
  if (a.cmd === 'restore') {
    await signIn(m);
    return restore(m, a.marker);
  }
  await signIn(m);
  if (a.cmd === 'policy') {
    const api = makeApi(m, a.project);
    const r = await readPolicy(api, a.project, false);
    printPolicy(r);
    if (a.marker && readMarker(a.marker)) out('OVERRIDE_LEFT');
    if (r.blocks.length > 0) return 3;
    if (r.unknown.length > 0) return 5;
    return 0;
  }
  return keyCommand(m, a);
}

if (require.main === module) {
  main().then(
    (code) => {
      const c = typeof process.exitCode === 'number' && process.exitCode !== 0 ? process.exitCode : code;
      process.exit(c || 0);
    },
    (e) => {
      if (e instanceof Stop) {
        out(e.line);
        process.exit(e.code);
      }
      out(errLine('ERROR', e));
      process.exit(1);
    },
  );
}

module.exports = { scrub, enforced, CONSTRAINTS, APIS };
