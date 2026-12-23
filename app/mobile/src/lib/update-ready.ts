// «Νέα έκδοση έτοιμη» (owner 23/12/2026: «γιατί όχι με το πρώτο άνοιγμα, δεν ζητάει update;»). On Android, an update we
// send (EAS Update) downloads in the background and normally shows only from the next start. Now, as soon as it has
// downloaded, Home shows a bar «Νέα έκδοση έτοιμη · Πατήστε για άνοιγμα», and one tap restarts the app on the new code.
// The app never restarts by itself while someone uses it. The iPhone never gets updates this way (Apple 5.6), so the bar
// never shows there. No React or native code here, so it can be tested with plain Node.

/** After this long in the background, coming back to the app asks once more for a newer update (quietly). */
export const RESUME_CHECK_MS = 30 * 60 * 1000;

/** The bar shows only on Android, in a store build with updates on, when a downloaded update waits. */
export function updateBarWanted(o: { os: string; dev: boolean; isEnabled: boolean; isUpdatePending: boolean }): boolean {
  return o.os === 'android' && !o.dev && o.isEnabled && o.isUpdatePending;
}

/** True when the last quiet check was long enough ago (or never). */
export function shouldCheckOnResume(lastCheckMs: number, nowMs: number): boolean {
  return !lastCheckMs || nowMs - lastCheckMs >= RESUME_CHECK_MS;
}

/** What this needs from expo-updates (the real module is passed in by the bar). */
export type FetchLike = {
  checkForUpdateAsync: () => Promise<{ isAvailable: boolean }>;
  fetchUpdateAsync: () => Promise<{ isNew: boolean }>;
};

/** Asks for a newer update and downloads it, never restarts; false on no update, no internet or any error. */
export async function fetchQuietly(updates: FetchLike): Promise<boolean> {
  try {
    const check = await updates.checkForUpdateAsync();
    if (!check.isAvailable) return false;
    return (await updates.fetchUpdateAsync()).isNew;
  } catch {
    return false;
  }
}
