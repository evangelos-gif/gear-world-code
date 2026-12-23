// Version 1.0.9 (Gear World push, owner 23/12/2026): nothing touches Firebase / FCM before the person turns the
// «Ειδοποιήσεις Gear World» switch on. With google-services.json in the Android build, Firebase Messaging starts with
// the app (it is "always eager") and, with auto-init on, asks Google for a token at every start. These flags stop that:
//   firebase_messaging_auto_init_enabled = false: no token at start. An explicit getToken() still works (checked in
//     firebase-messaging 25.0.1, the version of expo-notifications 58.1: getToken -> blockingGetToken has no auto-init
//     check; auto-init only gates the start-up sync), so getDevicePushTokenAsync in src/lib/push.ts gets the token
//     after the switch is on.
//   firebase_analytics_collection_enabled = false and firebase_analytics_collection_deactivated = true: the app has no
//     Firebase Analytics today; if a package ever brings it in, it stays off (Firebase: "you must disable both").
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const META = {
  firebase_messaging_auto_init_enabled: 'false',
  firebase_analytics_collection_enabled: 'false',
  firebase_analytics_collection_deactivated: 'true'
};

/** Puts the flags on the <application> of the merged manifest (an existing entry of the same name gets our value). */
function applyMetaData(manifest) {
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  for (const [name, value] of Object.entries(META)) AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, name, value);
  return manifest;
}

module.exports = function withFirebaseNoAutoInit(config) {
  return withAndroidManifest(config, cfg => {
    cfg.modResults = applyMetaData(cfg.modResults);
    return cfg;
  });
};
module.exports.applyMetaData = applyMetaData;
module.exports.META = META;
