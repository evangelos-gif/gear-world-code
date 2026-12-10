// Linkwise programme 12125 (Greece and Cyprus, lessons L199): tools/import-rules/lib/linkwise.mjs and
// tools/import-rules/lib/linkwise-programmes.mjs.
// CLOSED (lessons L225, L294): Linkwise withdrew Aithrio's product feed on 10 Dec 2026 and asks every affiliate who uses it to stop promoting it at once (messages in the owner's Linkwise, seen by chat 4). Every product is
// rejected from now on, so neither an import nor a refresh shows its cards again; the cards already on the site are
// hidden by tools/cleanup-rules/closed.mjs. When Linkwise says it is back: delete CLOSED and the classify below, and take
// the shop out of closed.mjs.
import { linkwiseRules } from './lib/linkwise.mjs';

const base = await linkwiseRules(12125);
export const { RULES, displayName, productKey } = base;
export const CLOSED = '10 Dec 2026: product feed withdrawn by Linkwise';
export function classify() { return { reject: `programme closed (${CLOSED})` }; }
