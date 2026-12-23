'use strict';
// FAKE lib/configstore: the signed-in account comes from login.txt in GW_FAKE_STATE.
const st = require('./fake-state.js');

exports.configstore = {
  get(key) {
    const email = st.read('login.txt').trim();
    if (!email) return undefined;
    if (key === 'user') return { email };
    if (key === 'tokens') return { refresh_token: 'fake-refresh', access_token: 'fake-access', expires_at: Date.now() + 3600000 };
    return undefined;
  },
  set() {},
  delete() {},
};
