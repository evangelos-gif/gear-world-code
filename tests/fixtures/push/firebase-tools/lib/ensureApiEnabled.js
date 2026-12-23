'use strict';
// FAKE lib/ensureApiEnabled: records which APIs would be enabled.
const st = require('./fake-state.js');

exports.ensure = async function ensure(projectId, api) {
  st.log('ENABLE ' + api);
};
