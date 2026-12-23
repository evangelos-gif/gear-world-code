// Gear World app config (owner 23/12/2026, version 1.0.9: Gear World push). app.json stays the base: the tools read it
// directly (version, extra.eas.projectId, updates.url) and everything in it comes through here unchanged.
// The only addition: on the EAS build servers, Android gets the Firebase file google-services.json from the secret
// file variable GOOGLE_SERVICES_JSON of the build's EAS environment (eas.json "environment"). It is never in the repo.
// On a PC (expo start, expo export, eas update) nothing is added and nothing throws; an Android build on EAS without the
// file stops at once, so a store build without push can never be made by mistake.
// The version and runtimeVersion come only from app.json, never from an environment variable (OTA updates match them).
module.exports = ({ config }) => {
  const gs = process.env.GOOGLE_SERVICES_JSON; // path on EAS servers only
  if (process.env.EAS_BUILD === 'true' && process.env.EAS_BUILD_PLATFORM === 'android' && !gs)
    throw new Error('GOOGLE_SERVICES_JSON missing in this EAS environment');
  return gs ? { ...config, android: { ...config.android, googleServicesFile: gs } } : config;
};
