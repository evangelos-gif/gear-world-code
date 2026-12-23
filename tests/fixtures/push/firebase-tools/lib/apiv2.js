'use strict';
// FAKE lib/apiv2 (tests only): answers like Google's IAM and Org Policy APIs, with state in GW_FAKE_STATE.
// GW_FAKE_POLICY = legacy | managed | both  -> which constraint the organization enforces
// GW_FAKE_PROPAGATE = N                       -> key creation still refused N times after the exception is set
// GW_FAKE_HIDDEN_BLOCK                        -> the policy read says OK but key creation is refused
// GW_FAKE_NO_ADMIN, GW_FAKE_POLICY_READ_FAIL, GW_FAKE_QUOTA_ONLY, GW_FAKE_DELETE_FAIL, GW_FAKE_NO_SA, GW_FAKE_BAD_KEY
const st = require('./fake-state.js');

const CONSTRAINTS = ['iam.managed.disableServiceAccountKeyCreation', 'iam.disableServiceAccountKeyCreation'];
let refreshToken = '';

exports.setRefreshToken = (t) => {
  refreshToken = t || '';
};

function httpError(status, reason, message) {
  const e = new Error('HTTP Error: ' + status + ', ' + message);
  e.status = status;
  e.context = { body: { error: { code: status, status: reason, message } } };
  return e;
}

function orgBlocks(c) {
  const p = process.env.GW_FAKE_POLICY || '';
  if (p === 'both') return true;
  if (p === 'legacy') return c === 'iam.disableServiceAccountKeyCreation';
  if (p === 'managed') return c === 'iam.managed.disableServiceAccountKeyCreation';
  return false;
}
const ov = (c) => 'override-' + c + '.txt';
const effective = (c) => orgBlocks(c) && !st.has(ov(c));
const anyOverride = () => CONSTRAINTS.some((c) => st.has(ov(c)));

function keyBlocked() {
  if (CONSTRAINTS.some(effective)) return true;
  if (process.env.GW_FAKE_HIDDEN_BLOCK && !anyOverride()) return true;
  if (anyOverride()) {
    const n = Number(st.read('propagate.txt') || 0);
    if (n < Number(process.env.GW_FAKE_PROPAGATE || 0)) {
      st.write('propagate.txt', String(n + 1));
      return true;
    }
  }
  return false;
}

function route(method, url, body, quota) {
  let m = url.match(/^https:\/\/iam\.googleapis\.com\/v1\/projects\/([^/]+)\/serviceAccounts$/);
  if (m && method === 'GET') {
    if (process.env.GW_FAKE_NO_SA) return { accounts: [] };
    return {
      accounts: [
        { email: 'other-sa@' + m[1] + '.iam.gserviceaccount.com' },
        { email: 'firebase-adminsdk-ab12c@' + m[1] + '.iam.gserviceaccount.com' },
      ],
    };
  }
  m = url.match(/^https:\/\/iam\.googleapis\.com\/v1\/projects\/([^/]+)\/serviceAccounts\/([^/]+)\/keys$/);
  if (m && method === 'POST') {
    if (keyBlocked()) throw httpError(400, 'FAILED_PRECONDITION', 'Key creation is not allowed on this service account.');
    const id = st.hex(40);
    st.log('KEY_CREATED ' + id + ' ' + JSON.stringify(body));
    const key = {
      type: 'service_account',
      project_id: m[1],
      private_key_id: id,
      private_key: 'FAKE-PRIVATE-KEY-' + st.hex(64),
      client_email: m[2],
    };
    st.write('last-private-key.txt', key.private_key);
    const data = Buffer.from(process.env.GW_FAKE_BAD_KEY ? 'not a key' : JSON.stringify(key)).toString('base64');
    st.write('last-key-data.txt', data);
    return { name: 'projects/' + m[1] + '/serviceAccounts/' + m[2] + '/keys/' + id, privateKeyData: data };
  }
  m = url.match(/^https:\/\/iam\.googleapis\.com\/v1\/projects\/[^/]+\/serviceAccounts\/[^/]+\/keys\/([0-9a-f]+)$/);
  if (m && method === 'DELETE') {
    st.log('KEY_DELETED ' + m[1]);
    return {};
  }
  m = url.match(/^https:\/\/orgpolicy\.googleapis\.com\/v2\/projects\/([^/]+)\/policies\/([^/:]+):getEffectivePolicy$/);
  if (m && method === 'GET') {
    if (process.env.GW_FAKE_POLICY_READ_FAIL) throw httpError(403, 'PERMISSION_DENIED', 'Permission denied on resource');
    if (process.env.GW_FAKE_QUOTA_ONLY && quota !== 'quota') throw httpError(403, 'PERMISSION_DENIED', 'SERVICE_DISABLED: Org Policy API has not been used in project');
    return { name: 'projects/' + m[1] + '/policies/' + m[2], spec: { rules: [{ enforce: effective(m[2]) }] } };
  }
  m = url.match(/^https:\/\/orgpolicy\.googleapis\.com\/v2\/projects\/([^/]+)\/policies\/([^/:]+)$/);
  if (m && method === 'GET') {
    if (!st.has(ov(m[2]))) throw httpError(404, 'NOT_FOUND', 'Requested entity was not found.');
    return { name: 'projects/' + m[1] + '/policies/' + m[2], spec: JSON.parse(st.read(ov(m[2]))) };
  }
  if (m && method === 'DELETE') {
    if (!st.has(ov(m[2]))) throw httpError(404, 'NOT_FOUND', 'Requested entity was not found.');
    if (process.env.GW_FAKE_DELETE_FAIL) throw httpError(500, 'INTERNAL', 'backend error');
    st.remove(ov(m[2]));
    st.log('OVERRIDE_DELETED ' + m[2]);
    return {};
  }
  m = url.match(/^https:\/\/orgpolicy\.googleapis\.com\/v2\/projects\/([^/]+)\/policies$/);
  if (m && method === 'POST') {
    if (process.env.GW_FAKE_NO_ADMIN) throw httpError(403, 'PERMISSION_DENIED', "Permission 'orgpolicy.policies.create' denied on resource");
    const c = String(body && body.name).split('/').pop();
    if (st.has(ov(c))) throw httpError(409, 'ALREADY_EXISTS', 'Policy already exists');
    st.write(ov(c), JSON.stringify(body.spec));
    st.log('OVERRIDE_CREATED ' + c + ' ' + JSON.stringify(body.spec));
    return body;
  }
  throw httpError(404, 'NOT_FOUND', 'fake route not found: ' + method + ' ' + url);
}

class Client {
  constructor(opts) {
    this.opts = opts;
  }
  get(p, o) {
    return this.request('GET', p, undefined, o || {});
  }
  post(p, b, o) {
    return this.request('POST', p, b, o || {});
  }
  delete(p, o) {
    return this.request('DELETE', p, undefined, o || {});
  }
  async request(method, p, body, o) {
    const url = this.opts.urlPrefix + (this.opts.apiVersion ? '/' + this.opts.apiVersion : '') + p;
    const quota = o.headers && o.headers['x-goog-user-project'] ? 'quota' : 'noquota';
    st.log('API ' + method + ' ' + url + ' ' + quota);
    if (!refreshToken) throw httpError(401, 'UNAUTHENTICATED', 'Request had invalid authentication credentials.');
    return { status: 200, body: route(method, url, body, quota) };
  }
}

exports.Client = Client;
