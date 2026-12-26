// Gear World Hub: sitemap.xml, served by this small Worker on the route gearworldhub.com/sitemap.xml.
// The Hub's own code is not touched. To undo: delete the route (or this Worker), or deploy before-worker.js again.
// before-worker.js since 30/11/2026: the version that runs live since 18/11/2026 (14 pages, with /black-friday/),
// checked against gearworldhub.com/sitemap.xml on 30/11/2026 (lessons L254).
// 4/11/2026: the gift guides of the Hub (/guides/ and 5 guides, tools/gwh-guides.mjs) are in the list too.
// 7/11/2026 (owner): /about/ too, the page that says who runs Gear World (Google Ads review, lessons L101, L103).
// 18/11/2026 (owner, «ΕΓΚΡΙΝΩ SITEMAP BLACK FRIDAY»): /black-friday/, the Black Friday 2026 page of the Hub (lessons L188).
const PAGES = [
  "/", "/privacy/", "/terms/", "/cookies/", "/contact/", "/affiliate-disclosure/",
  "/about/",
  "/guides/",
  "/guides/christmas-gifts-for-him/",
  "/guides/christmas-gifts-for-her/",
  "/guides/christmas-gifts-for-kids/",
  "/guides/christmas-gifts-for-diy-lovers/",
  "/guides/christmas-gifts-for-travellers/",
  "/black-friday/"
];

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/sitemap.xml") return new Response("Not found", { status: 404 });
    const urls = PAGES.map((p) => "  <url><loc>https://gearworldhub.com" + p + "</loc></url>").join("\n");
    const body = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + "\n</urlset>\n";
    return new Response(request.method === "HEAD" ? null : body, {
      headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" }
    });
  }
};
