// The newest app code on the very first start (owner, 3/12/2026: a new customer saw the Mega Stores card only after
// closing and opening the app again). No React or native code here, so it can be tested with plain Node.

/** What this needs from expo-updates (the real module is passed in by the app's root layout). */
export type UpdatesLike = {
  isEnabled: boolean;
  isEmbeddedLaunch: boolean;
  checkForUpdateAsync: () => Promise<{ isAvailable: boolean }>;
  fetchUpdateAsync: () => Promise<{ isNew: boolean }>;
  reloadAsync: () => Promise<void>;
};

/** How long the splash screen may wait for the newest code on the first start, at most. */
export const FIRST_START_WAIT_MS = 6000;

/**
 * The first time the app starts after it is installed (or updated from the store), the phone runs the code inside the
 * store file, which can be older than the newest update we sent (EAS Update): normally that update is only downloaded
 * in the background and shown from the next start. So on that first start only, while the splash screen is still up,
 * the app asks once for a newer update and, if it arrives within FIRST_START_WAIT_MS, starts it at once. Every other
 * start is not slowed down at all. Without internet, or if the update is slow, the app opens as usual and the update
 * shows from the next start. Returns true when it started the newer code.
 */
export async function newestCodeOnFirstStart(updates: UpdatesLike, dev: boolean, waitMs = FIRST_START_WAIT_MS): Promise<boolean> {
  if (dev || !updates.isEnabled || !updates.isEmbeddedLaunch) return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), waitMs); });
  const fresh = (async () => {
    const check = await updates.checkForUpdateAsync();
    if (!check.isAvailable) return false;
    return (await updates.fetchUpdateAsync()).isNew;
  })().catch(() => false);
  const ready = await Promise.race([fresh, late]);
  clearTimeout(timer);
  if (!ready) return false;
  try {
    await updates.reloadAsync();
    return true;
  } catch {
    return false;
  }
}
