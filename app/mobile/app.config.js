// Version 1.0.4 (owner 8/12/2026, after Apple's guideline 5.6 review of 7/12/2026): the iPhone build has no
// over-the-air updates at all. EAS Build sets EAS_BUILD_PLATFORM while it makes the build, so only the iOS build gets
// "updates.enabled": false (EXUpdatesEnabled = false in its Expo.plist): the iPhone runs only the code Apple reviewed.
// Android keeps its remote updates for fixes (tools/gw-app-dev.ps1 -PublishUpdate is Android only).
// Everything else stays in app.json.
module.exports = ({ config }) => {
  if (process.env.EAS_BUILD_PLATFORM !== 'ios') return config;
  return { ...config, updates: { ...(config.updates || {}), enabled: false, checkAutomatically: 'NEVER' } };
};
