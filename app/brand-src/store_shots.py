"""Store screenshots of the Gear World app (Google Play 1080x1920, App Store iPhone 1206x2622), English, Greek, Polish.

Renders the web build of the app (built with EXPO_PUBLIC_STORE_SHOTS=1, so the photo and voice buttons are drawn as on
a phone) at iPhone size, with live data read from gearworldhub.com and the Gear World sites. Every outside request is a
plain GET with the Gear World QA user agent; product /out/ and /go/ links are never requested (they count as clicks).
Then each screen is put on the navy background with its headline (white and gold, never red/green: lessons L35).

    npx expo export --platform web --output-dir <web>   (in app/mobile, with EXPO_PUBLIC_STORE_SHOTS=1)
    python store_shots.py <web> <app/brand/store> [languages, e.g. pl-PL; default: all]

iPhone screenshots (since 1.0.4, 10/12/2026): build the web app with EXPO_PUBLIC_STORE_SHOTS=ios, so it follows the
iPhone's rules (src/lib/iphone-rules.ts: UK or Greece only, one Home picture, no Mega Stores card), and add "ios":
    python store_shots.py <web> <app/brand/store> en-GB,el-GR ios
Then only the App Store files (ios-screenshots) are written; the Google Play ones stay as they are.

Needs: Playwright for Python with Chromium, Pillow, curl.
"""
import functools
import http.server
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
from datetime import date

from PIL import Image, ImageDraw, ImageFilter, ImageFont
from playwright.sync_api import sync_playwright

UA = 'GearWorldQA-bot/1.0 (+read-only check)'
FONT = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'  # Latin and Greek
VIEW = (402, 874)  # iPhone 16 Pro in points; x3 = 1206 x 2622
NAVY_TOP, NAVY_BOTTOM = (11, 31, 75), (3, 10, 31)
WHITE, GOLD = (245, 247, 251), (255, 194, 61)

HEADLINES = {
    'en-GB': [('1-home', 'One search,', 'every Gear World'), ('2-search', 'Compare prices', 'from many retailers'),
              ('3-product', 'Who sells it,', 'at a glance'), ('4-saved', 'Save products,', 'open them offline'),
              ('5-world', 'Browse each', 'Gear World'), ('6-settings', '12 languages,', 'no account needed')],
    'el-GR': [('1-home', 'Μία αναζήτηση,', 'όλα τα Gear Worlds'), ('2-search', 'Συγκρίνετε τιμές', 'από πολλά καταστήματα'),
              ('3-product', 'Ποιος το πουλά,', 'με μια ματιά'), ('4-saved', 'Αποθηκευμένα,', 'και χωρίς internet'),
              ('5-world', 'Κάθε Gear World', 'ξεχωριστά'), ('6-settings', '12 γλώσσες,', 'χωρίς λογαριασμό')],
    # Polish (29/11/2026): the 12th language. Only true claims: saved products open without internet (not "the app").
    'pl-PL': [('1-home', 'Jedno wyszukiwanie,', 'każdy Gear World'), ('2-search', 'Porównuj ceny', 'wielu sprzedawców'),
              ('3-product', 'Kto sprzedaje,', 'widać od razu'), ('4-saved', 'Zapisane produkty', 'otworzysz bez internetu'),
              ('5-world', 'Każdy Gear World', 'osobno'), ('6-settings', '12 języków,', 'bez zakładania konta')],
}
SEARCH = {'en-GB': 'cordless drill', 'el-GR': 'σακίδιο', 'pl-PL': 'wiertarka akumulatorowa'}
SHORT = {'en-GB': 'en', 'el-GR': 'el', 'pl-PL': 'pl'}
# The world on screenshot 5: Women for Greek (Greek retailers with photos; Technology's Greek products had none, 1/12/2026).
WORLD = {'el-GR': 'WGW'}
RETRY = {'en-GB': 'Try again', 'el-GR': 'Δοκιμάστε ξανά', 'pl-PL': 'Spróbuj ponownie'}
SAVED_QUERIES = ['backpack', 'headphones', 'garden hose']
# Polish: delivery country Poland, as a Polish user sees the app (products delivered to Poland, prices in PLN/EUR,
# Polish product names, so Polish words find them). Plain products only, no film or comic characters.
# Since 1.0.3 (1/12/2026) every language has its delivery country, so each screenshot shows what a user there sees
# (App Review, Guideline 5.6: what the app shows depends on the delivery country).
COUNTRY = {'en-GB': 'GB', 'el-GR': 'GR', 'pl-PL': 'PL'}
SAVED_BY_LANG = {'en-GB': ['backpack', 'garden hose', 'cordless drill'], 'el-GR': ['σακίδιο', 'παπούτσια', 'θερμός'],
                 'pl-PL': ['power bank', 'lampa', 'kurtka']}


# The sites' database gets busy (chat 1, 1/12/2026): checks call each site's /api/ at most once every 2 seconds, and
# never add extra parameters to the address (each new address goes to the database instead of the cache).
API_GAP = 2.0
_last_api = {}


def pace(url):
    if '/api/' not in url:
        return
    host = urllib.parse.urlsplit(url).netloc
    wait = _last_api.get(host, 0.0) + API_GAP - time.monotonic()
    if wait > 0:
        time.sleep(wait)
    _last_api[host] = time.monotonic()


def curl(url, binary=True):
    """GET with the QA user agent, at most one /api/ call every 2 seconds per site. Returns (status, content type, body)."""
    if '/out/' in url or '/go/' in url:
        return 403, 'text/plain', b''
    pace(url)
    with tempfile.NamedTemporaryFile(delete=False) as f:
        path = f.name
    try:
        r = subprocess.run(['curl', '-sS', '-L', '--max-time', '25', '-A', UA, '-o', path, '-w', '%{http_code} %{content_type}', url],
                           capture_output=True, text=True)
        code, _, ctype = (r.stdout.strip() + '  ').partition(' ')
        body = open(path, 'rb').read()
        return int(code or 0), ctype.strip() or 'application/octet-stream', body
    finally:
        os.unlink(path)


def saved_items(lang='en-GB'):
    """Three real products from the Hub search, stored as the app stores its Saved list."""
    items = []
    today = date.today().isoformat()
    country = COUNTRY.get(lang, '')
    for q in SAVED_BY_LANG.get(lang, SAVED_QUERIES):
        _, _, body = curl('https://gearworldhub.com/api/search?q=' + urllib.parse.quote(q) + (f'&country={country}' if country else ''))
        for r in (json.loads(body or b'{}').get('results') or []):
            if not r.get('image_url') or not r.get('price'):
                continue
            site = str(r.get('site', '')).upper()
            base = 'https://' + str(r.get('site_url', '')).replace('https://', '').strip('/')
            pid = str(r.get('id') or r.get('product_id'))
            items.append({
                'key': f'{site}:{pid}', 'id': pid, 'worldKey': site, 'worldName': r.get('site_name') or site, 'base': base,
                'name': r.get('product_name'), 'brand': r.get('brand') or '', 'retailer': r.get('retailer') or '',
                'category': r.get('category') or '', 'price': float(r['price']), 'wasPrice': None, 'currency': r.get('currency') or 'GBP',
                'inStock': r.get('stock_status') == 'in_stock', 'checkRetailer': r.get('stock_status') == 'check_retailer',
                'checked': None, 'image': r['image_url'], 'productUrl': r.get('product_url') or base, 'outUrl': f'{base}/out/{pid}',
                'savedAt': today, 'refreshedAt': '', 'notListed': False, 'imageFile': ''
            })
            break
    return items


def serve(root):
    handler = functools.partial(SpaHandler, directory=root)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


class SpaHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send_head(self):
        path = self.translate_path(self.path)
        if not os.path.exists(path) or os.path.isdir(path):
            self.path = '/index.html'
        return super().send_head()


def frame(shot, top, bottom, size):
    """The screen on the navy background, headline above it."""
    w, h = size
    canvas = Image.new('RGB', size, NAVY_BOTTOM)
    grad = ImageDraw.Draw(canvas)
    for y in range(h):
        k = y / h
        grad.line([(0, y), (w, y)], fill=tuple(int(NAVY_TOP[i] + (NAVY_BOTTOM[i] - NAVY_TOP[i]) * k) for i in range(3)))
    size_px = int(w * 0.082)
    font = ImageFont.truetype(FONT, size_px)
    for text in (top, bottom):
        while font.getlength(text) > w * 0.9 and size_px > 20:
            size_px -= 2
            font = ImageFont.truetype(FONT, size_px)
    line = int(size_px * 1.25)
    margin = int(h * 0.035)
    head = margin + 2 * line + int(h * 0.025)
    d = ImageDraw.Draw(canvas)
    for i, (text, color) in enumerate([(top, WHITE), (bottom, GOLD)]):
        d.text((w / 2, margin + line * (0.5 + i)), text, font=font, fill=color, anchor='mm')
    # the screen, scaled to fit under the headline, with rounded corners and a thin light border
    room_w, room_h = int(w * 0.84), int(h - head - h * 0.035)
    scale = min(room_w / shot.width, room_h / shot.height)
    sw, sh = int(shot.width * scale), int(shot.height * scale)
    screen = shot.resize((sw, sh), Image.LANCZOS)
    radius = int(sw * 0.07)
    mask = Image.new('L', (sw, sh), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw - 1, sh - 1], radius, fill=255)
    x, y = (w - sw) // 2, head
    shadow = Image.new('L', (sw + 60, sh + 60), 0)
    ImageDraw.Draw(shadow).rounded_rectangle([30, 30, sw + 30, sh + 30], radius, fill=120)
    canvas.paste((0, 0, 0), (x - 30, y - 20), shadow.filter(ImageFilter.GaussianBlur(18)))
    canvas.paste(screen, (x, y), mask)
    ImageDraw.Draw(canvas).rounded_rectangle([x - 2, y - 2, x + sw + 1, y + sh + 1], radius + 2, outline=(70, 90, 130), width=3)
    return canvas


def main(web, out, langs=None, only=None):
    srv = serve(web)
    base = f'http://127.0.0.1:{srv.server_address[1]}'
    raw = tempfile.mkdtemp(prefix='gw-shots-')
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for lang, heads in HEADLINES.items():
            if langs and lang not in langs:
                continue
            items = saved_items(lang)
            if len(items) < 2:
                sys.exit('Not enough products for the Saved screen')
            country = COUNTRY.get(lang, '')
            ctx = browser.new_context(viewport={'width': VIEW[0], 'height': VIEW[1]}, device_scale_factor=3, locale=lang)
            ctx.add_init_script('localStorage.setItem("gw-language", %s); localStorage.setItem("gw-saved-v1", %s);'
                                % (json.dumps(lang), json.dumps(json.dumps(items)))
                                + ('localStorage.setItem("gw-delivery-country", %s);' % json.dumps(country) if country else ''))

            def route(r):
                url = r.request.url
                if url.startswith(base):
                    return r.continue_()
                if r.request.method != 'GET':
                    return r.abort()
                code, ctype, body = curl(url)
                r.fulfill(status=code or 502, body=body, headers={'Content-Type': ctype, 'Access-Control-Allow-Origin': '*'})
            ctx.route('**/*', route)
            page = ctx.new_page()
            shots = {}

            def snap(name, url, after=None):
                page.goto(base + url, wait_until='networkidle', timeout=90000)
                page.wait_for_timeout(2500)
                if after:
                    after()
                    page.wait_for_load_state('networkidle')
                    page.wait_for_timeout(2500)
                path = os.path.join(raw, f'{lang}-{name}.png')
                page.screenshot(path=path)
                shots[name] = Image.open(path).convert('RGB')

            snap('1-home', '/')
            snap('2-search', '/search?q=' + urllib.parse.quote(SEARCH[lang]))
            # the product screen, opened from the search results like a person would
            snap('3-product', '/search?q=' + urllib.parse.quote(SEARCH[lang]),
                 lambda: page.locator('[role="button"]').filter(has=page.locator('img')).first.click())
            snap('4-saved', '/saved')
            # The world's products and photos come from the site and can take longer, and on 1/12/2026 the sites
            # sometimes answered "busy": like a person, press "Try again" (up to 3 times) until the products show.
            def world_loaded():
                page.wait_for_timeout(10000)
                for _ in range(3):
                    again = page.get_by_text(RETRY[lang], exact=True)
                    if again.count() == 0:
                        return
                    again.first.click()
                    page.wait_for_load_state('networkidle')
                    page.wait_for_timeout(12000)
            snap('5-world', '/world/' + WORLD.get(lang, 'TGW'), after=world_loaded)
            snap('6-settings', '/settings')
            ctx.close()
            short = SHORT[lang]
            for name, top, bottom in heads:
                shot = shots[name]
                if only in (None, 'ios'):
                    frame(shot, top, bottom, (1206, 2622)).save(os.path.join(out, 'ios-screenshots', f'gear-world-ios-{short}-{name}.jpg'), quality=92)
                if only != 'ios':
                    frame(shot, top, bottom, (1080, 1920)).save(os.path.join(out, 'screenshots', f'gear-world-{short}-{name}.jpg'), quality=92)
        browser.close()
    srv.shutdown()
    print('ok', out)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3].split(',') if len(sys.argv) > 3 and sys.argv[3] else None,
         sys.argv[4] if len(sys.argv) > 4 else None)
