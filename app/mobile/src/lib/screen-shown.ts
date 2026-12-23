// When the app's first screen is really on show: the splash screen has gone (src/app/_layout.tsx). On the first start
// after installing or updating, the splash can stay up to 6 s while the newest code downloads (first-start-update.ts),
// and the app may restart once on it; the one-time push card (components/push-card.tsx) waits for this, so it never
// appears over the splash. No React or native code here.

let shown = false;
const waiting: (() => void)[] = [];

/** Called once the splash screen is hidden. */
export function markScreenShown(): void {
  if (shown) return;
  shown = true;
  for (const go of waiting.splice(0)) go();
}

/** Resolves when the first screen is on show (at once if it already is). */
export function whenScreenShown(): Promise<void> {
  return shown ? Promise.resolve() : new Promise(resolve => { waiting.push(resolve); });
}
