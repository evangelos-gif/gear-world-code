// Linkwise programme 13990 (Greece and Cyprus, lessons L199; massive import of 22 Nov 2026): tools/import-rules/lib/linkwise.mjs and
// tools/import-rules/lib/linkwise-programmes.mjs.
// CLOSED (lessons L225, L297): Linkwise paused the EMC Skin Care programme at once on 9 Dec 2026 (messages in the owner's Linkwise, seen by chat 4). Every product is
// rejected from now on, so neither an import nor a refresh shows its cards again; the cards already on the site are
// hidden by tools/cleanup-rules/closed.mjs. When Linkwise says it is back: delete CLOSED and the classify below, and take
// the shop out of closed.mjs.
import { linkwiseRules } from './lib/linkwise.mjs';

const base = await linkwiseRules(13990);
export const { RULES, displayName, productKey } = base;
export const CLOSED = '9 Dec 2026: programme paused';
export function classify() { return { reject: `programme closed (${CLOSED})` }; }
