// Linkwise programme 11742 (Greece and Cyprus, lessons L199; massive import of 22 Nov 2026): tools/import-rules/lib/linkwise.mjs and
// tools/import-rules/lib/linkwise-programmes.mjs.
// Closed from 23 Nov 2026 (L225: Linkwise removed The Body Shop) and OPEN AGAIN from 17 Dec 2026 (Linkwise «The Body Shop:
// Live ξανά το πρόγραμμα», chat 3, 18 Dec 2026, wave K2, L288): the feed of 18 Dec 2026 has 427 products, and its cards on
// WGW come back with the next import (it is no longer in tools/cleanup-rules/closed.mjs).
import { linkwiseRules } from './lib/linkwise.mjs';

export const { RULES, classify, displayName, productKey } = await linkwiseRules(11742);
