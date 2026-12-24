// Lessons L358 (owner and chat 1, 23 Dec 2026): where a click on a box link (/out/y/) leads, for the tests.
// 'yadore' / 'kelkoo': on to the store through that network. 'page <path>': the page "This offer is no longer available"
// with its one button back to <path> (a person). 'redirect <path>': the old silent redirect to <path> (a bot, a HEAD, a
// click that is no click). The page is checked on the way: noindex, never kept, no /out/ address on it.
import assert from 'node:assert/strict';

export async function whereTo(res) {
  const loc = res.headers.get('Location');
  if (res.status === 302) {
    const u = new URL(loc, 'https://our-site.invalid');
    if (/(^|\.)yadore\.com$/.test(u.hostname)) return 'yadore';
    if (/kelkoogroup\.net$/.test(u.hostname)) return 'kelkoo';
    return `redirect ${u.pathname}`;
  }
  if (res.status !== 200) return `status ${res.status}`;
  assert.equal(loc, null);
  assert.equal(res.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  assert.match(res.headers.get('Cache-Control') || '', /no-store/);
  const text = res.headers.get('Content-Type') && /html/.test(res.headers.get('Content-Type')) ? await res.text() : '';
  assert.match(text, /<h1><span data-i18n="This offer is no longer available">This offer is no longer available<\/span><\/h1>/);
  assert.match(text, /<meta name="robots" content="noindex,nofollow">/);
  const body = text.slice(text.indexOf('<main'));
  assert.ok(!/href="[^"]*\/out\//.test(body), 'no button to a store on the page');
  const m = [...body.matchAll(/<a class="btn btn-deal" href="([^"]*)">/g)];
  assert.equal(m.length, 1, 'one button');
  return `page ${m[0][1]}`;
}
