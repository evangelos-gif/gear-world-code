// L307 (GR · Manager 12 Dec 2026, «η ελληνική αρχική να φτάνει ελληνική από τον server σε όλους και στα bots»): makes
// sites/gwh/gr-home-el.js, the Greek words of the home page of gearworld.gr, exactly as the page's own scripts write
// them in a browser. It opens public/index.html as gearworld.gr in jsdom, runs the page's scripts (translations.js,
// hub-v2.js, hub-look.js ...) with the Greek of gearworld.gr, records every text and label they change, and keeps the
// pairs English -> Greek whose English is a whole text (or aria-label, placeholder, alt, title) of the page and whose
// Greek has Greek letters. The Worker (withGrEdition) puts them in the page from the server; the scripts then write the
// same words again in the browser. Run it after a change of the page or of its texts (the tests say when):
//   npm i --no-save jsdom@24 && node tools/gwh-gr-home-el.mjs
// No network: the scripts' requests get an empty answer. Read-only for everything but sites/gwh/gr-home-el.js.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUB = `${ROOT}sites/gwh/public`;
const OUT = `${ROOT}sites/gwh/gr-home-el.js`;
const GREEK = /[Ͱ-Ͽἀ-῿]/;
const ATTRS = ['aria-label', 'placeholder', 'alt', 'title'];
const norm = s => String(s || '').replace(/\s+/g, ' ').trim();
const unesc = s => String(s).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/&amp;/g, '&');

// The texts and labels of the page as the server sends it (outside scripts, styles and comments).
export function pageTexts(html) {
  const body = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  const texts = new Set([...body.matchAll(/>([^<>]+)</g)].map(m => norm(unesc(m[1]))).filter(Boolean));
  const attrs = new Set();
  for (const a of ATTRS) for (const m of body.matchAll(new RegExp(`\\s${a}="([^"]*)"`, 'g'))) if (norm(m[1])) attrs.add(norm(unesc(m[1])));
  return { texts, attrs };
}

async function main() {
  const { JSDOM, ResourceLoader, VirtualConsole } = await import('jsdom');
  const source = readFileSync(`${PUB}/index.html`, 'utf8');
  const html = source.replace(/<html\b[^>]*>/i, '<html lang="el-GR" data-country-lang="el-GR" data-gw-edition="gr">');
  class Loader extends ResourceLoader {
    fetch(url) {
      const u = new URL(url);
      const f = `${PUB}${u.pathname}`;
      if (u.hostname === 'gearworld.gr' && /\.js$/.test(u.pathname) && existsSync(f)) return Promise.resolve(readFileSync(f));
      return null;
    }
  }
  const text = new Map(), attr = new Map();
  const add = (m, a, b) => {
    a = norm(a); b = norm(b);
    if (!a || !b || a === b || !/[A-Za-z]/.test(a) || !GREEK.test(b)) return;
    if (!m.has(a)) m.set(a, new Set());
    m.get(a).add(b);
  };
  const dom = new JSDOM(html, {
    url: 'https://gearworld.gr/', runScripts: 'dangerously', resources: new Loader(), pretendToBeVisual: true, virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      Object.defineProperty(w.navigator, 'language', { value: 'el-GR' });
      Object.defineProperty(w.navigator, 'languages', { value: ['el-GR', 'el'] });
      w.fetch = async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => '' });
      w.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} });
      w.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
      w.scrollTo = () => {};
      new w.MutationObserver(list => {
        for (const r of list) {
          if (r.type === 'characterData') add(text, r.oldValue, r.target.data);
          else if (r.type === 'attributes' && ATTRS.includes(r.attributeName)) add(attr, r.oldValue, r.target.getAttribute(r.attributeName));
          else if (r.type === 'childList' && r.removedNodes.length === 1 && r.addedNodes.length === 1 && r.removedNodes[0].nodeType === 3 && r.addedNodes[0].nodeType === 3) add(text, r.removedNodes[0].data, r.addedNodes[0].data);
        }
      }).observe(w.document, { subtree: true, childList: true, characterData: true, characterDataOldValue: true, attributes: true, attributeOldValue: true });
    }
  });
  await Promise.race([new Promise(r => dom.window.addEventListener('load', r)), new Promise(r => setTimeout(r, 6000))]);
  await new Promise(r => setTimeout(r, 800));
  const { texts, attrs } = pageTexts(source);
  // Only a whole text of the page, translated one way only (a text the scripts turn into two Greek ones stays to them).
  const keep = (m, own) => [...m].filter(([en, el]) => own.has(en) && el.size === 1).map(([en, el]) => [en, [...el][0]]).sort((a, b) => b[0].length - a[0].length || (a[0] < b[0] ? -1 : 1));
  const T = keep(text, texts), A = keep(attr, attrs);
  const js = (name, list) => `export const ${name} = [\n${list.map(([a, b]) => `  [${JSON.stringify(a)}, ${JSON.stringify(b)}],`).join('\n')}\n];\n`;
  writeFileSync(OUT, `// L307: the Greek words of the home page of gearworld.gr, as the page's own scripts write them in a browser. MADE BY\n// tools/gwh-gr-home-el.mjs (do not edit by hand: run it again after a change of public/index.html or of its texts).\n// Each pair: [the English text of public/index.html, its Greek]; the longer texts first.\n${js('GR_HOME_TEXT', T)}${js('GR_HOME_ATTR', A)}`);
  console.log(`gr-home-el.js: ${T.length} texts, ${A.length} labels`);
  dom.window.close();
  process.exit(0);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
