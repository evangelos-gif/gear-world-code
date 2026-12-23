'use strict';
// FAKE lib/requireAuth: same contract as firebase-tools (signed-in user in options.user / options.tokens).
const apiv2 = require('./apiv2.js');

exports.requireAuth = async function requireAuth(options) {
  if (!options || !options.user || !options.tokens) throw new Error('Failed to authenticate, have you run firebase login?');
  apiv2.setRefreshToken(options.tokens.refresh_token);
  return options.user.email;
};
