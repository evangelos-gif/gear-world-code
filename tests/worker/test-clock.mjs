// The unit tests run on a fixed day (lessons L107): the test data was made on 18-20 Oct 2026, and the sites hide a
// product whose price was last checked more than 30 days ago and say "Check price and stock at the retailer" after 14.
// Without a fixed day the same tests would give other pages as the weeks go by. package.json loads this file first in
// every test process (node --import); a test that needs another day calls useClock() itself. The live Worker never
// loads it (the local checks use the variable GW_TODAY on localhost instead).
import { useClock } from '../../src/lib/visibility.js';

export const TEST_DAY = '2026-10-21';
useClock(() => Date.parse(`${TEST_DAY}T12:00:00Z`));
// The Hub's Christmas strip (L286) goes by its own clock: the same fixed day, so no Hub page of a test carries it unless
// the test gives the day itself (tests/worker/gwh-xmas-strip.test.mjs).
import { useHubXmasClock } from '../../sites/gwh/worker.js';
useHubXmasClock(() => Date.parse(`${TEST_DAY}T12:00:00Z`));
// L381: the weeks of «Είδες στο βίντεο» go by their own clock (each week from its Monday): in the tests every week of the
// lists is out, whatever the real date (tests/worker/gwh-gr-lists.test.mjs gives the day itself where it tests that rule).
import { useGrVideoClock } from '../../sites/gwh/gr-pages.js';
useGrVideoClock(() => Date.parse('2099-01-05T12:00:00Z'));
