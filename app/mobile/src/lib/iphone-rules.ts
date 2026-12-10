import { Platform } from 'react-native';

/**
 * The iPhone build's rules (version 1.0.4, after Apple's guideline 5.6 reviews; owner 10/12/2026: "nothing hidden, as
 * simple as possible"): no file from our server that changes what the app shows, no season switch or season picture,
 * delivery country the United Kingdom or Greece only, no Mega Stores card or link. The web build made for the App Store
 * screenshots (EXPO_PUBLIC_STORE_SHOTS=ios, app/brand-src/store_shots.py) follows the same rules, so the screenshots
 * show exactly what the iPhone shows. In a store build that variable is not set.
 */
export const IPHONE_RULES = Platform.OS === 'ios' || process.env.EXPO_PUBLIC_STORE_SHOTS === 'ios';
