// Gear World app config. app.json stays the base: the tools read it directly (version, extra.eas.projectId, updates.url)
// and everything in it comes through here unchanged, with two additions on the EAS build servers only:
//
// 1. iPhone (version 1.0.4, owner 8/12/2026, after Apple's guideline 5.6 review of 7/12/2026): the iOS build has no
//    over-the-air updates at all. EAS Build sets EAS_BUILD_PLATFORM while it makes the build, so only the iOS build gets
//    "updates.enabled": false (EXUpdatesEnabled = false in its Expo.plist): the iPhone runs only the code Apple reviewed.
//    Android keeps its remote updates for fixes (tools/gw-app-dev.ps1 -PublishUpdate is Android only).
// 2. Android push (version 1.0.9, owner 23/12/2026): Android gets the Firebase file google-services.json from the secret
//    file variable GOOGLE_SERVICES_JSON of the build's EAS environment (eas.json "environment"). It is never in the repo.
//    An Android build on EAS without the file stops at once, so an Android store build without push is never made by
//    mistake. The iPhone needs no Firebase file: its push goes through Apple (APNs), with the key EAS keeps.
//
// On a PC (expo start, expo export, eas update) nothing is added and nothing throws. The version and runtimeVersion
// come only from app.json, never from an environment variable.
module.exports = ({ config }) => {
  const platform = process.env.EAS_BUILD_PLATFORM;
  if (platform === 'ios') {
    return { ...config, updates: { ...(config.updates || {}), enabled: false, checkAutomatically: 'NEVER' } };
  }
  const gs = process.env.GOOGLE_SERVICES_JSON; // path on EAS servers only
  if (process.env.EAS_BUILD === 'true' && platform === 'android' && !gs)
    throw new Error('GOOGLE_SERVICES_JSON missing in this EAS environment');
  return gs ? { ...config, android: { ...config.android, googleServicesFile: gs } } : config;
};
