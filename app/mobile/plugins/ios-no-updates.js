// Version 1.0.4 (owner 8/12/2026, after Apple's guideline 5.6 review of 7/12/2026): the iPhone build never takes an
// over-the-air update. app.config.js already turns updates off when EAS builds for iOS; this plugin also writes it into
// the iOS project itself (Expo.plist), so it holds however the build is made. Android is not touched.
const { withExpoPlist } = require('expo/config-plugins');

module.exports = function withIosNoUpdates(config) {
  return withExpoPlist(config, cfg => {
    cfg.modResults.EXUpdatesEnabled = false;
    cfg.modResults.EXUpdatesCheckOnLaunch = 'NEVER';
    return cfg;
  });
};
