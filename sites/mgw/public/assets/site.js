// Gear World sites (shared by every site on the engine; TGW keeps the master copy). One small script; every page also works without it.
// Parts: language (L24, with country names for "Delivers to", L62), currency (L25), saved list (L26, L101), compare (L23),
// voice search, newsletter, the Turnstile check of "Get our weekly email" (L106), the small sign-up window and "Remind me on
// 27 Nov" (L182), discount codes (L32), the seasonal banner of the deals pages, the photo gallery of a product page (L206),
// the Google Play badge of the home page (L218).
(function () {
  'use strict';

  var root = document.documentElement;
  var STORE = root.getAttribute('data-store') || 'gw';
  var VERSION = root.getAttribute('data-v') || '';
  var BASE_LANG = 'en-GB';
  var BASE_CURRENCY = root.getAttribute('data-currency') || 'GBP';

  function read(key, fallback) {
    try { var v = window.localStorage.getItem(STORE + '-' + key); return v === null ? fallback : v; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { window.localStorage.setItem(STORE + '-' + key, value); } catch (e) { /* private mode: keep it for this page only */ }
  }

  // ---------- Language (lessons L24) ----------
  // The server writes English. A dictionary file per language maps the English text to the translation.
  // Text inside translate="no" (product names, brands, retailers) is left as it is; the legal pages are translated since L176.
  // Text with a changing part has data-i18n="View at {0}" and data-i18n-0="Joybuy".
  var lang = BASE_LANG;
  var dict = null;
  var missing = [];
  window.GW_I18N_MISSING = missing;

  function t(s) {
    if (!dict) return s;
    if (Object.prototype.hasOwnProperty.call(dict, s)) return dict[s];
    if (missing.indexOf(s) < 0) missing.push(s);
    return s;
  }
  function fill(s, args) {
    for (var i = 0; i < args.length; i++) s = s.split('{' + i + '}').join(args[i]);
    return s;
  }
  function tf(key, args) { return fill(t(key), args || []); }
  // A text with a part that is never translated (data-i18n-keep="0": a retailer name, lessons L24 and L102): that part
  // keeps its own translate="no" span, wherever the language puts it, so a browser translation leaves it alone.
  function fillKept(node, s, args, keep) {
    while (node.firstChild) node.removeChild(node.firstChild);
    var parts = s.split(/(\{\d+\})/);
    for (var p = 0; p < parts.length; p++) {
      var m = /^\{(\d+)\}$/.exec(parts[p]);
      var i = m ? Number(m[1]) : -1;
      if (i < 0 || i >= args.length) {
        if (parts[p]) node.appendChild(document.createTextNode(parts[p]));
        continue;
      }
      if (keep.indexOf(String(i)) >= 0) {
        var span = document.createElement('span');
        span.setAttribute('translate', 'no');
        span.textContent = args[i];
        node.appendChild(span);
      } else {
        node.appendChild(document.createTextNode(args[i]));
      }
    }
  }

  function formatNumberText(v) {
    return /^\d{1,3}(,\d{3})+$|^\d+$/.test(v) ? new Intl.NumberFormat(lang).format(Number(v.replace(/,/g, ''))) : v;
  }
  function formatDate(iso) {
    var d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z');
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(d);
  }
  // Country names ("Delivers to: Germany", lessons L62) come from the browser, in the visitor's language.
  // An older browser without Intl.DisplayNames keeps the English name.
  var regions = null;
  function countryName(code) {
    try {
      if (!regions || regions.lang !== lang) regions = { lang: lang, names: new Intl.DisplayNames([lang], { type: 'region' }) };
      var n = regions.names.of(String(code).toUpperCase());
      return n && n !== code ? n : '';
    } catch (e) { return ''; }
  }

  var LETTERS = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/;
  var ATTRS = ['placeholder', 'aria-label', 'title'];

  function translateTree(start) {
    var stack = [start];
    while (stack.length) {
      var node = stack.pop();
      if (node.nodeType === 3) {
        var raw = node.nodeValue;
        var text = raw.trim();
        if (text && LETTERS.test(text)) {
          var out = t(text);
          if (out !== text) node.nodeValue = raw.replace(text, out);
        }
        continue;
      }
      if (node.nodeType !== 1) continue;
      var tag = node.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'svg' || tag === 'SVG') continue;
      if (node.getAttribute('translate') === 'no') continue;
      for (var a = 0; a < ATTRS.length; a++) {
        var v = node.getAttribute(ATTRS[a]);
        if (v && LETTERS.test(v)) node.setAttribute(ATTRS[a], t(v.trim()));
      }
      if (node.hasAttribute('data-country')) {
        var cname = countryName(node.getAttribute('data-country'));
        if (cname) node.textContent = cname;
        continue;
      }
      if (node.hasAttribute('data-i18n')) {
        var args = [];
        for (var i = 0; node.hasAttribute('data-i18n-' + i); i++) {
          var date = node.getAttribute('data-i18n-' + i + '-date');
          var land = node.getAttribute('data-i18n-' + i + '-country');
          var arg = node.getAttribute('data-i18n-' + i);
          // A country ("<retailer> does not deliver to <country>", lessons L107): the browser's name of it, as for "delivers to".
          args.push(date ? (formatDate(date) || arg) : land ? (countryName(land) || arg) : formatNumberText(arg));
        }
        if (node.hasAttribute('data-i18n-keep')) fillKept(node, t(node.getAttribute('data-i18n')), args, node.getAttribute('data-i18n-keep').split(' '));
        else node.textContent = tf(node.getAttribute('data-i18n'), args);
        continue;
      }
      if (tag === 'TIME' && node.getAttribute('datetime')) {
        var f = formatDate(node.getAttribute('datetime'));
        if (f) node.textContent = f;
        continue;
      }
      for (var c = node.childNodes.length - 1; c >= 0; c--) stack.push(node.childNodes[c]);
    }
  }

  function applyLanguage() {
    root.lang = lang;
    translateTree(document.body);
    var notes = document.querySelectorAll('[data-lang-note]');
    for (var i = 0; i < notes.length; i++) notes[i].hidden = false;
  }

  function knownLang(code) {
    var select = document.querySelector('select[data-pref="lang"]');
    return select ? Array.prototype.some.call(select.options, function (o) { return o.value === code; }) : false;
  }
  // Lessons L162: a language in the address (?lang=pl-PL, the links of ads and posts) is kept like a choice in the menu.
  // Without a choice of their own, a visitor from a country with its own language on the site gets that language: the
  // Worker names it on the page (data-country-lang, every country with a language of the site, L175), never in a cached copy. Google reads English, as before.
  function wantedLanguage() {
    var asked = '';
    try { asked = new URLSearchParams(window.location.search).get('lang') || ''; } catch (e) { asked = ''; }
    if (asked && knownLang(asked)) { write('lang', asked); return asked; }
    var own = read('lang', '');
    if (own) return own;
    var byCountry = root.getAttribute('data-country-lang') || '';
    return byCountry && knownLang(byCountry) ? byCountry : BASE_LANG;
  }

  function loadLanguage() {
    var wanted = wantedLanguage();
    if (!knownLang(wanted) || wanted === BASE_LANG) return Promise.resolve();
    return fetch('/assets/i18n/' + wanted + '.json?v=' + encodeURIComponent(VERSION))
      .then(function (r) { if (!r.ok) throw new Error('i18n ' + r.status); return r.json(); })
      .then(function (d) { lang = wanted; dict = d; applyLanguage(); })
      .catch(function () { /* the page stays in English */ });
  }

  // ---------- Currency (lessons L25) ----------
  // Retailers charge in the site currency, which always stays on the page. The visitor's currency is added
  // next to it as "≈ €42.50", from rates the Worker refreshes every few hours (/api/fx).
  var currency = BASE_CURRENCY;
  var rates = null;

  function getRates() {
    try {
      var c = JSON.parse(window.sessionStorage.getItem(STORE + '-fx') || 'null');
      if (c && c.at > Date.now() - 3 * 3600 * 1000 && c.data && c.data.rates) return Promise.resolve(c.data);
    } catch (e) { /* no cache */ }
    return fetch('/api/fx').then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) { try { window.sessionStorage.setItem(STORE + '-fx', JSON.stringify({ at: Date.now(), data: d })); } catch (e) { /* ignore */ } }
      return d;
    });
  }

  function money(amount, cur) {
    try { return new Intl.NumberFormat(lang, { style: 'currency', currency: cur }).format(amount); } catch (e) { return cur + ' ' + amount.toFixed(2); }
  }

  function showConverted() {
    var old = document.querySelectorAll('.fx');
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    if (currency === BASE_CURRENCY || !rates || !rates.rates || !rates.rates[currency]) return;
    var rate = rates.rates[currency];
    var prices = document.querySelectorAll('[data-price]');
    for (var j = 0; j < prices.length; j++) {
      var el = prices[j];
      if (el.getAttribute('data-currency') !== rates.base) continue;
      var amount = Number(el.getAttribute('data-price')) * rate;
      if (!isFinite(amount) || amount <= 0) continue;
      var fx = document.createElement('span');
      fx.className = 'fx';
      fx.setAttribute('translate', 'no');
      fx.textContent = '≈ ' + money(amount, currency);
      fx.title = t('Approximate price in your currency. The retailer charges in pounds.');
      el.parentNode.insertBefore(fx, el.nextSibling);
    }
  }

  function loadCurrency() {
    var wanted = read('currency', BASE_CURRENCY);
    var select = document.querySelector('select[data-pref="currency"]');
    var known = select ? Array.prototype.some.call(select.options, function (o) { return o.value === wanted; }) : false;
    currency = known ? wanted : BASE_CURRENCY;
    if (currency === BASE_CURRENCY) return;
    getRates().then(function (d) { rates = d; showConverted(); }).catch(function () { /* show pounds only */ });
  }

  // ---------- Preferences bar ----------
  function setupPrefs() {
    var bar = document.querySelector('[data-prefs]');
    if (!bar) return;
    bar.hidden = false;
    var ls = bar.querySelector('select[data-pref="lang"]');
    if (ls) {
      ls.value = lang;
      ls.addEventListener('change', function () { write('lang', ls.value); window.location.reload(); });
    }
    var cs = bar.querySelector('select[data-pref="currency"]');
    if (cs) {
      cs.value = currency;
      cs.addEventListener('change', function () {
        write('currency', cs.value);
        currency = cs.value;
        if (currency === BASE_CURRENCY || rates) { showConverted(); return; }
        getRates().then(function (d) { rates = d; showConverted(); }).catch(function () { /* pounds only */ });
      });
    }
  }

  // ---------- Saved list (lessons L26, L101) ----------
  // The list stays in this browser: product ids only (no quantities: nothing is bought here). The page is
  // /saved/?items=12,34, built by the server, and every retailer button there goes through /out/<id>.
  // The browser key has not changed, so a list saved before keeps its products.
  var CART_MAX = 30;
  function loadCart() {
    try {
      var v = JSON.parse(read('cart', '[]'));
      if (!Array.isArray(v)) return [];
      var out = [];
      for (var i = 0; i < v.length && out.length < CART_MAX; i++) {
        var id = String(v[i] && v[i].id);
        if (/^\d{1,12}$/.test(id) && !out.some(function (x) { return x.id === id; })) out.push({ id: id });
      }
      return out;
    } catch (e) { return []; }
  }
  function saveCart(list) { write('cart', JSON.stringify(list)); }
  function cartHref(list) {
    return list.length ? '/saved/?items=' + list.map(function (x) { return x.id; }).join(',') : '/saved/';
  }

  function setupCart() {
    var cart = loadCart();
    var onCartPage = document.querySelector('[data-cart-items]');
    if (onCartPage) {
      var serverList = onCartPage.getAttribute('data-cart-items');
      cart = serverList ? serverList.split(',').map(function (p) { return { id: p.split(':')[0] }; }) : [];
      saveCart(cart);
    }
    var links = document.querySelectorAll('[data-cart-link]');
    var buttons = document.querySelectorAll('[data-cart]');
    var status = document.createElement('p');
    status.className = 'visually-hidden';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    document.body.appendChild(status);

    function render() {
      var units = cart.length;
      for (var i = 0; i < links.length; i++) {
        links[i].href = cartHref(cart);
        var c = links[i].querySelector('[data-cart-count]');
        if (c) { c.textContent = String(units); c.hidden = units === 0; }
      }
      for (var j = 0; j < buttons.length; j++) {
        var on = cart.some(function (x) { return x.id === buttons[j].getAttribute('data-cart'); });
        buttons[j].hidden = false;
        buttons[j].setAttribute('aria-pressed', on ? 'true' : 'false');
        buttons[j].textContent = on ? t('✓ Saved') : t('+ Save');
      }
    }
    document.addEventListener('click', function (ev) {
      var el = ev.target && ev.target.closest ? ev.target : null;
      if (!el) return;
      var b = el.closest('[data-cart]');
      if (b) {
        var id = b.getAttribute('data-cart');
        if (cart.some(function (x) { return x.id === id; })) { window.location.href = cartHref(cart); return; }
        if (cart.length >= CART_MAX) { status.textContent = tf('Your saved list is full ({0} products).', [String(CART_MAX)]); return; }
        cart.push({ id: id });
        saveCart(cart);
        render();
        status.textContent = t('Saved to your list.');
        return;
      }
      if (el.closest('[data-cart-clear]')) { cart = []; saveCart(cart); }
    });
    render();
  }

  // ---------- Compare up to 4 products (lessons L23) ----------
  function setupCompare() {
    var MAX = 4;
    function load() {
      try {
        var v = JSON.parse(read('compare', '[]'));
        return Array.isArray(v) ? v.map(String).filter(function (x) { return /^\d{1,12}$/.test(x); }).slice(0, MAX) : [];
      } catch (e) { return []; }
    }
    function save(l) { write('compare', JSON.stringify(l)); }
    var list = load();
    var onComparePage = document.querySelector('[data-compare-ids]');
    if (onComparePage) {
      list = onComparePage.getAttribute('data-compare-ids').split(',').filter(function (x) { return /^\d{1,12}$/.test(x); });
      save(list);
    }
    var buttons = document.querySelectorAll('[data-compare]');
    if (!buttons.length && !list.length) return;
    var bar = document.createElement('div');
    bar.className = 'compare-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', t('Compare products'));
    var count = document.createElement('p');
    count.className = 'compare-count';
    count.setAttribute('aria-live', 'polite');
    var go = document.createElement('a');
    go.className = 'btn btn-gold compare-go';
    go.href = '/compare/';
    var clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'btn compare-clear';
    clear.textContent = t('Clear');
    bar.appendChild(count); bar.appendChild(go); bar.appendChild(clear);
    document.body.appendChild(bar);
    function render(message) {
      for (var i = 0; i < buttons.length; i++) {
        var on = list.indexOf(buttons[i].getAttribute('data-compare')) >= 0;
        buttons[i].hidden = false;
        buttons[i].setAttribute('aria-pressed', on ? 'true' : 'false');
        buttons[i].textContent = on ? t('✓ In compare') : t('+ Compare');
      }
      var n = list.length;
      bar.hidden = (n === 0 && !message) || !!onComparePage;
      document.body.classList.toggle('has-compare-bar', !bar.hidden);
      count.textContent = message || tf('{0} of {1} products', [String(n), String(MAX)]);
      go.textContent = n < 2 ? t('Pick one more') : tf('Compare {0} →', [String(n)]);
      go.href = '/compare/?ids=' + list.join(',');
      if (n < 2) go.setAttribute('aria-disabled', 'true'); else go.removeAttribute('aria-disabled');
    }
    document.addEventListener('click', function (ev) {
      var tEl = ev.target;
      var b = tEl && tEl.closest ? tEl.closest('[data-compare]') : null;
      if (b) {
        var id = b.getAttribute('data-compare');
        var at = list.indexOf(id);
        if (at >= 0) list.splice(at, 1);
        else if (list.length >= MAX) { render(tf('You can compare up to {0} products. Remove one first.', [String(MAX)])); return; }
        else list.push(id);
        save(list);
        render();
        return;
      }
      if (tEl && tEl.closest && tEl.closest('.compare-clear')) { list = []; save(list); render(); return; }
      if (tEl && tEl.closest && tEl.closest('.compare-go[aria-disabled]')) ev.preventDefault();
    });
    render();
  }

  // ---------- Voice search ----------
  // The browser turns speech into text (Chrome: Google's service, Safari: Apple's). We only receive the text.
  function setupVoice() {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    var mics = document.querySelectorAll('[data-voice]');
    if (!Recognition || !mics.length) return;
    Array.prototype.forEach.call(mics, function (button) {
      var form = button.form || button.closest('form');
      var input = form ? form.querySelector('input[name="q"]') : null;
      var status = form ? form.querySelector('.voice-status') : null;
      if (!input) return;
      button.hidden = false;
      var recognition = null;
      var active = false;
      function show(text) { if (status) { status.textContent = text; status.hidden = !text; } }
      function setActive(v) { active = v; button.setAttribute('aria-pressed', v ? 'true' : 'false'); }
      button.addEventListener('click', function () {
        if (active && recognition) { try { recognition.stop(); } catch (e) { /* ignore */ } return; }
        try {
          recognition = new Recognition();
          recognition.lang = lang;
          recognition.interimResults = false;
          recognition.maxAlternatives = 1;
          recognition.continuous = false;
          var done = false;
          recognition.onstart = function () { setActive(true); show(t('Listening…')); };
          recognition.onresult = function (event) {
            var said = '';
            for (var i = event.resultIndex || 0; i < event.results.length; i++) {
              if (event.results[i].isFinal && event.results[i][0]) said += ' ' + event.results[i][0].transcript;
            }
            said = said.trim().slice(0, 80);
            if (said.length < 2 || done) return;
            done = true;
            input.value = said;
            show('');
            if (typeof form.requestSubmit === 'function') form.requestSubmit(); else form.submit();
          };
          recognition.onerror = function (e) {
            show(e.error === 'not-allowed' || e.error === 'service-not-allowed'
              ? t('Allow the microphone in your browser to search by voice.')
              : t('Voice search did not work. Try again or type your search.'));
            setActive(false);
          };
          recognition.onend = function () { setActive(false); if (!done && status && status.textContent === t('Listening…')) show(''); };
          recognition.start();
        } catch (e) {
          setActive(false);
          show(t('Voice search did not work. Try again or type your search.'));
        }
      });
    });
  }

  // ---------- Filters ----------
  document.querySelectorAll('select[data-autosubmit]').forEach(function (sel) {
    sel.addEventListener('change', function () { if (sel.form) sel.form.submit(); });
  });
  if (window.matchMedia && window.matchMedia('(max-width: 959px)').matches) {
    document.querySelectorAll('.filters-box[open]').forEach(function (d) { d.open = false; });
  }

  // ---------- Newsletter: load Turnstile only when the form exists, then send JSON ----------
  function setupNewsletter() {
    var form = document.querySelector('form[data-newsletter]');
    if (!form) return;
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    s.async = true;
    s.defer = true;
    document.head.appendChild(s);
    var status = form.querySelector('.form-status');
    function show(text, ok) {
      status.textContent = text;
      status.className = 'form-status ' + (ok ? 'is-ok' : 'is-error');
    }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var tokenField = form.querySelector('[name="cf-turnstile-response"]');
      var body = { email: form.email.value, consent: form.consent.checked, turnstile_token: tokenField ? tokenField.value : '', page: location.pathname };
      if (!body.turnstile_token) { show(t('Wait for the security check to finish, then try again.'), false); return; }
      var button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      fetch('/api/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          show(t(res.d.message || res.d.error || 'Something went wrong. Try again.'), res.ok);
          if (res.ok) form.reset();
        })
        .catch(function () { show(t('No connection. Check your internet and try again.'), false); })
        .then(function () { button.disabled = false; if (window.turnstile) window.turnstile.reset(); });
    });
  }

  // ---------- "Get our weekly email": Cloudflare Turnstile (lessons L07, L106) ----------
  // The box stays a normal form post. Turnstile loads only when the visitor starts using the box (nothing loads for
  // anyone else); its token goes with the form (the hidden field cf-turnstile-response) and the Hub checks it. A form
  // sent before the check has finished waits, with a short note.
  function setupDealUpdates() {
    var form = document.querySelector('form.deal-form');
    var box = form ? form.querySelector('[data-du-turnstile]') : null;
    if (!form || !box) return;
    var status = form.querySelector('[data-du-status]');
    var state = 'idle';
    var widget = null;
    function show(text) {
      if (!status) return;
      status.textContent = text;
      status.hidden = false;
    }
    function load() {
      if (state !== 'idle') return;
      state = 'loading';
      withTurnstile(function (ok) {
        if (!ok) { state = 'failed'; return; }
        try {
          widget = window.turnstile.render(box, {
            sitekey: box.getAttribute('data-sitekey'),
            action: box.getAttribute('data-action') || 'deal-updates',
            size: form.clientWidth >= 300 ? 'flexible' : 'compact',
            callback: function () { if (status) status.hidden = true; }
          });
          state = 'ready';
        } catch (e) {
          state = 'failed';
        }
      });
    }
    form.addEventListener('focusin', load);
    form.addEventListener('pointerdown', load);
    form.addEventListener('submit', function (ev) {
      var token = window.turnstile && widget !== null ? window.turnstile.getResponse(widget) : '';
      if (token) return;
      ev.preventDefault();
      load();
      show(t(state === 'failed' ? 'The security check failed. Reload the page and try again.' : 'Wait for the security check to finish, then try again.'));
    });
  }

  // Cloudflare's Turnstile script, added once for every box that needs it ("Get our weekly email", the small sign-up window,
  // "Remind me on 27 Nov"), and only when the visitor starts using one of them. cb(true) once window.turnstile is there.
  var turnstileState = 'idle';
  var turnstileWaiting = [];
  function withTurnstile(cb) {
    if (turnstileState === 'ready' || turnstileState === 'failed') { cb(turnstileState === 'ready'); return; }
    turnstileWaiting.push(cb);
    if (turnstileState === 'loading') return;
    turnstileState = 'loading';
    function done(ok) {
      turnstileState = ok ? 'ready' : 'failed';
      var waiting = turnstileWaiting;
      turnstileWaiting = [];
      for (var i = 0; i < waiting.length; i++) waiting[i](ok);
    }
    window.gwDealTurnstileReady = function () { done(!!window.turnstile); };
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=gwDealTurnstileReady';
    s.async = true;
    s.defer = true;
    s.onerror = function () { done(false); };
    document.head.appendChild(s);
  }

  // A small form sent with JavaScript (the sign-up window, "Remind me on 27 Nov"): its own Turnstile widget, made when
  // the visitor first touches the form. token() is '' until the check has finished; failed() after a load error.
  function lazyTurnstile(form, box, opts) {
    var state = 'idle';
    var widget = null;
    function load() {
      if (state !== 'idle') return;
      state = 'loading';
      withTurnstile(function (ok) {
        if (!ok) { state = 'failed'; return; }
        try {
          widget = window.turnstile.render(box, {
            sitekey: opts.sitekey,
            action: 'deal-updates',
            size: 'flexible',
            appearance: opts.appearance || 'always',
            callback: opts.ready || function () {}
          });
          state = 'ready';
        } catch (e) {
          state = 'failed';
        }
      });
    }
    form.addEventListener('focusin', load);
    form.addEventListener('pointerdown', load);
    return {
      load: load,
      failed: function () { return state === 'failed'; },
      token: function () { try { return window.turnstile && widget !== null ? window.turnstile.getResponse(widget) || '' : ''; } catch (e) { return ''; } },
      reset: function () { try { if (window.turnstile && widget !== null) window.turnstile.reset(widget); } catch (e) { /* a new token comes with the next check */ } }
    };
  }

  // Sends a small form as JSON and shows the answer (in the visitor's language when the dictionary has it).
  function sendJson(url, body, done) {
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok && !!d && d.ok === true, d: d || {} }; }); })
      .then(function (res) { done(res.ok, t(res.d.message || res.d.error || 'Sign-up is not working right now. Please try again later.')); })
      .catch(function () { done(false, t('No connection. Check your internet and try again.')); });
  }

  // ---------- The small sign-up window (lessons L182) ----------
  // The weekly email of the "Get our weekly email" box (same /api/newsletter, same consent text, same Turnstile widget), offered once
  // in a small box at the bottom of the screen. Made only by this script after the page has loaded, so search engines
  // never see it. It appears only: after the visitor has answered the cookie banner; after 30 seconds on the page or
  // half-way down it, whichever comes first; at most once a month (only the date is kept, <store>-popup-date); never
  // after a sign-up (<store>-popup-done); never while the "Get our weekly email" box or the compare bar is on the screen;
  // never on the legal pages. No dark backdrop and no focus trap: the × button (44 px) and Esc close it. Above the compare
// bar when that opens later (body.has-compare-bar).
  var POPUP_DAYS = 30;
  var POPUP_SECONDS = 30;
  function today() { return new Date().toISOString().slice(0, 10); }
  function storageWorks() {
    try { window.localStorage.setItem(STORE + '-probe', '1'); window.localStorage.removeItem(STORE + '-probe'); return true; } catch (e) { return false; }
  }
  function setupPopup() {
    // The "Get our weekly email" answer page after a sign-up: no window again on this device.
    if (document.querySelector('[data-signed-up]')) write('popup-done', '1');
    var footer = document.getElementById('deal-updates');
    var keyBox = footer ? footer.querySelector('[data-du-turnstile]') : null;
    var sitekey = keyBox ? keyBox.getAttribute('data-sitekey') : '';
    if (!footer || !sitekey || !window.fetch || !storageWorks()) return;
    if (document.querySelector('[data-lang-note]') || /^\/api\//.test(window.location.pathname)) return;
    if (read('popup-done', '') === '1') return;
    var last = read('popup-date', '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(last) && Date.now() - Date.parse(last + 'T00:00:00Z') < POPUP_DAYS * 86400000) return;
    var footerSeen = false;
    var due = false;
    var shown = false;
    var retry = null;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) footerSeen = entries[i].isIntersecting;
        if (due && !footerSeen) tryShow();
      }).observe(footer);
    }
    function cookiesAnswered() {
      if (!document.querySelector('meta[name="gw-ads"]')) return true; // a site without the banner
      var banner = document.querySelector('[data-consent]');
      if (banner && !banner.hidden) return false;
      var choice = '';
      try { choice = window.localStorage.getItem(STORE + '-cookie-consent') || ''; } catch (e) { choice = ''; }
      return choice === 'granted' || choice === 'denied';
    }
    function compareOpen() {
      var bar = document.querySelector('.compare-bar');
      return !!bar && !bar.hidden;
    }
    function tryShow() {
      if (shown || !due) return;
      if (!cookiesAnswered() || footerSeen || compareOpen()) {
        if (!retry) retry = setTimeout(function () { retry = null; tryShow(); }, 2000);
        return;
      }
      show();
    }
    function start() { if (!due) { due = true; tryShow(); } }
    setTimeout(start, POPUP_SECONDS * 1000);
    function onScroll() {
      var doc = document.documentElement;
      var y = window.pageYOffset || doc.scrollTop || 0;
      if (y > 0 && (y + window.innerHeight) >= doc.scrollHeight / 2) { window.removeEventListener('scroll', onScroll); start(); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });

    function el(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text) n.textContent = text;
      return n;
    }
    function show() {
      shown = true;
      write('popup-date', today());
      var box = el('section', 'pop');
      // A labelled region (a landmark), not a dialog: it never takes the focus.
      box.setAttribute('role', 'region');
      box.setAttribute('aria-labelledby', 'pop-text');
      var close = el('button', 'pop-close');
      close.type = 'button';
      close.setAttribute('aria-label', t('Close'));
      var x = el('span', '', '×');
      x.setAttribute('aria-hidden', 'true');
      close.appendChild(x);
      var text = el('p', 'pop-text', t('Get our weekly email: product picks and the retailers\' codes.'));
      text.id = 'pop-text';
      var form = el('form', 'pop-form');
      var label = el('label', 'visually-hidden', t('Email address'));
      label.setAttribute('for', 'pop-email');
      var email = el('input');
      email.id = 'pop-email';
      email.type = 'email';
      email.name = 'email';
      email.required = true;
      email.maxLength = 254;
      email.autocomplete = 'email';
      email.placeholder = t('Your email address');
      var button = el('button', 'pop-send', t('Sign up'));
      button.type = 'submit';
      var consent = el('label', 'pop-consent');
      var tick = el('input');
      tick.type = 'checkbox';
      tick.name = 'consent';
      tick.required = true;
      var privacy = el('a', '', t('Privacy policy'));
      privacy.href = '/privacy/';
      var words = el('span', '', t('Send me the weekly Gear World email.') + ' ');
      words.appendChild(privacy);
      consent.appendChild(tick);
      consent.appendChild(words);
      var check = el('div', 'pop-turnstile');
      var status = el('p', 'pop-status');
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      status.hidden = true;
      form.appendChild(label);
      form.appendChild(email);
      form.appendChild(button);
      form.appendChild(consent);
      form.appendChild(check);
      box.appendChild(close);
      box.appendChild(text);
      box.appendChild(form);
      box.appendChild(status);
      document.body.appendChild(box);
      // Above the compare bar while it is open (its height changes with the screen and the number of products).
      var card = window.matchMedia ? window.matchMedia('(min-width: 700px) and (min-height: 600px)') : null;
      var sized = null;
      var resize = 'ResizeObserver' in window ? new ResizeObserver(function () { place(); }) : null;
      function place() {
        var bar = document.querySelector('.compare-bar');
        if (bar && resize && sized !== bar) { sized = bar; resize.observe(bar); }
        var open = !!bar && !bar.hidden;
        box.style.bottom = open ? (bar.offsetHeight + (card && card.matches ? 16 : 0)) + 'px' : '';
      }
      place();
      var watch = 'MutationObserver' in window ? new MutationObserver(place) : null;
      if (watch) watch.observe(document.body, { attributes: true, attributeFilter: ['class'], childList: true, subtree: false });
      window.addEventListener('resize', place);
      function say(s) {
        status.textContent = s;
        status.hidden = false;
        try { status.scrollIntoView({ block: 'nearest' }); } catch (e) { /* old browser */ }
      }
      var check2 = lazyTurnstile(form, check, { sitekey: sitekey, appearance: 'interaction-only', ready: function () { status.hidden = true; } });
      function hide() {
        document.removeEventListener('keydown', onKey);
        window.removeEventListener('resize', place);
        if (watch) watch.disconnect();
        if (resize) resize.disconnect();
        if (box.parentNode) box.parentNode.removeChild(box);
      }
      function onKey(ev) { if (ev.key === 'Escape' || ev.key === 'Esc') hide(); }
      close.addEventListener('click', hide);
      document.addEventListener('keydown', onKey);
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var token = check2.token();
        if (!token) {
          check2.load();
          say(t(check2.failed() ? 'The security check failed. Reload the page and try again.' : 'Wait for the security check to finish, then try again.'));
          return;
        }
        button.disabled = true;
        sendJson('/api/newsletter', { email: email.value, consent: tick.checked, page: window.location.pathname, website: '', turnstile_token: token, form: 'popup' }, function (ok, message) {
          say(message);
          button.disabled = false;
          if (ok) { write('popup-done', '1'); form.hidden = true; } else check2.reset();
        });
      });
    }
  }

  // ---------- "Remind me on 27 Nov" on a product page (lessons L182) ----------
  // One email on 27 Nov with a link to the products the visitor chose (Gear World Hub keeps the list, MailerLite sends
  // it). The box stays a normal form post; with JavaScript it is sent as JSON and the answer shows in place. It goes
  // away by itself at the end of 27 Nov (London), even in a copy of the page kept from before.
  function setupRemind() {
    var box = document.querySelector('[data-remind]');
    if (!box) return;
    var until = Date.parse(box.getAttribute('data-remind') || '');
    if (!isFinite(until) || Date.now() > until) { box.parentNode.removeChild(box); return; }
    var form = box.querySelector('form');
    var check = box.querySelector('[data-remind-turnstile]');
    var status = box.querySelector('[data-remind-status]');
    if (!form || !check || !status) return;
    function say(s) { status.textContent = s; status.hidden = false; }
    var ts = lazyTurnstile(form, check, { sitekey: check.getAttribute('data-sitekey'), ready: function () { status.hidden = true; } });
    if (box.open) ts.load();
    box.addEventListener('toggle', function () { if (box.open) ts.load(); });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var token = ts.token();
      if (!token) {
        ts.load();
        say(t(ts.failed() ? 'The security check failed. Reload the page and try again.' : 'Wait for the security check to finish, then try again.'));
        return;
      }
      var button = form.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      sendJson('/api/remind', { email: form.email.value, consent: form.consent.checked, product: form.product.value, page: window.location.pathname, website: '', turnstile_token: token }, function (ok, message) {
        say(message);
        if (button) button.disabled = false;
        if (ok) form.hidden = true; else ts.reset();
      });
    });
  }

  // ---------- Discount codes: "Copy code" (lessons L32) ----------
  function setupCopy() {
    var buttons = document.querySelectorAll('[data-copy]');
    if (!buttons.length || !navigator.clipboard) return;
    for (var i = 0; i < buttons.length; i++) buttons[i].hidden = false;
    document.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-copy]') : null;
      if (!b) return;
      navigator.clipboard.writeText(b.getAttribute('data-copy')).then(function () {
        b.textContent = t('Copied');
        b.classList.add('is-copied');
        setTimeout(function () { b.textContent = t('Copy code'); b.classList.remove('is-copied'); }, 2500);
      }).catch(function () { /* the code stays visible on the page */ });
    });
  }

  // ---------- Seasonal banner on the deals pages (src/pages/season.js) ----------
  // The muted video loop starts only after the page has loaded, plays while the banner is on the screen, and never
  // with "reduce motion", Save-Data or a slow connection (then the still picture stays). Pause is remembered.
  // The countdown changes once a minute (it shows minutes).
  function stillOnly() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
      var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (c && (c.saveData || /^(slow-2g|2g|3g)$/.test(String(c.effectiveType || '')))) return true;
    } catch (e) { /* keep the video */ }
    return false;
  }
  function setupSeason() {
    var box = document.querySelector('[data-season]');
    if (!box) return;
    var count = box.querySelector('[data-season-count]');
    var end = Date.parse(box.getAttribute('data-season-countdown') || '');
    function tick() {
      if (!count || isNaN(end)) return;
      var left = end - Date.now();
      if (!(left > 0)) { count.hidden = true; return; }
      var mins = Math.floor(left / 60000), d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
      count.textContent = d > 0 ? tf('Ends in {0} d {1} h {2} min', [d, h, m]) : tf('Ends in {0} h {1} min', [h, m]);
      count.hidden = false;
      setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
    }
    tick();
    var btn = box.querySelector('[data-season-pause]');
    var still = box.querySelector('.season-media');
    var video = null;
    function label() {
      if (!btn) return;
      var paused = !video || video.paused;
      btn.hidden = !video;
      btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      var span = btn.querySelector('span');
      if (span) span.textContent = paused ? t('Play') : t('Pause');
      var path = btn.querySelector('path');
      if (path) path.setAttribute('d', paused ? 'M8 5v14l11-7z' : 'M8 5v14M16 5v14');
    }
    function start() {
      if (stillOnly() || !box.getAttribute('data-season-video')) return;
      video = document.createElement('video');
      video.className = 'season-media';
      video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true;
      video.setAttribute('muted', ''); video.setAttribute('loop', ''); video.setAttribute('playsinline', '');
      if (read('season-paused', '') !== '1') video.setAttribute('autoplay', '');
      video.setAttribute('preload', 'none');
      video.setAttribute('poster', box.getAttribute('data-season-poster') || '');
      video.setAttribute('aria-hidden', 'true');
      var src = document.createElement('source');
      src.src = box.getAttribute('data-season-video');
      src.type = 'video/mp4';
      video.appendChild(src);
      function fail() { if (video && video.parentNode) video.parentNode.removeChild(video); video = null; if (still) still.hidden = false; label(); }
      src.addEventListener('error', fail);
      video.addEventListener('error', fail);
      video.addEventListener('playing', function () { if (still) still.hidden = true; label(); });
      video.addEventListener('pause', label);
      box.insertBefore(video, box.firstChild);
      label();
      function play() { var p = video && video.play(); if (p && p.catch) p.catch(label); }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          var seen = entries.some(function (e) { return e.isIntersecting; });
          if (!video) return;
          if (seen && read('season-paused', '') !== '1') play();
          else if (!seen && !video.paused) video.pause();
        }, { rootMargin: '200px 0px' }).observe(box);
      } else if (read('season-paused', '') !== '1') play();
    }
    if (btn) btn.addEventListener('click', function () {
      if (!video) return;
      if (video.paused) { write('season-paused', ''); var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      else { write('season-paused', '1'); video.pause(); }
      label();
    });
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
  }

  // ---------- Gear World app (lessons L218, L332) ----------
  // The engine adds the badges under the hero buttons of the home page for a visitor from a country of the app: the
  // App Store one (data-app-store) and/or the Google Play one (data-app-badge). Here, at once (before the dictionary loads,
  // so a closed row never shows and moves the page): no Google Play badge on an iPad that asks for desktop pages (it says
  // "Macintosh", and a Mac has no touch screen), and no row there when the App Store badge is not in it; no row after a
  // close (remembered in this browser); each store's own badge file in the visitor's language (data-langs; the language
  // they will get, wantedLanguage); and the close button.
  function setupAppBar() {
    var bar = document.querySelector('[data-app-bar]');
    if (!bar) return;
    var ipad = /Macintosh/.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1;
    var apple = bar.querySelector('[data-app-store]');
    var img = bar.querySelector('[data-app-badge]');
    if (read('app-bar', '') === 'closed' || (ipad && !apple)) {
      if (bar.parentNode) bar.parentNode.removeChild(bar);
      return;
    }
    if (ipad && img && img.parentNode && img.parentNode.parentNode) img.parentNode.parentNode.removeChild(img.parentNode);
    var base = String(wantedLanguage()).split('-')[0];
    var swap = function (el, re, name) {
      if (el && (el.getAttribute('data-langs') || '').split(' ').indexOf(base) >= 0) el.src = el.getAttribute('src').replace(re, name);
    };
    if (!ipad) swap(img, /google-play-[a-z]+\.png/, 'google-play-' + base + '.png');
    swap(apple, /app-store-[a-z]+\.svg/, 'app-store-' + base + '.svg');
    var close = bar.querySelector('[data-app-close]');
    if (!close) return;
    close.hidden = false;
    close.addEventListener('click', function () {
      write('app-bar', 'closed');
      if (bar.parentNode) bar.parentNode.removeChild(bar);
    });
  }

  // ---------- Christmas strip (owner, 7 Dec 2026, lessons L284) ----------
  // The engine puts it at the top of every page until 24 Dec (src/lib/xmas-strip.js). Here, at once (before the
  // dictionary loads): gone after a close in this browser (remembered with the site's other settings, try/catch),
  // otherwise its × shows. It never moves or blinks.
  function setupXmasStrip() {
    var strip = document.querySelector('[data-xmas-strip]');
    if (!strip) return;
    if (read('xmas-2026', '') === 'closed') {
      if (strip.parentNode) strip.parentNode.removeChild(strip);
      return;
    }
    var close = strip.querySelector('[data-xmas-close]');
    if (!close) return;
    close.hidden = false;
    close.addEventListener('click', function () {
      write('xmas-2026', 'closed');
      if (strip.parentNode) strip.parentNode.removeChild(strip);
    });
  }

  // ---------- Photo gallery of a product page (lessons L206, src/pages/product.js) ----------
  // The server writes the main photo; the others carry only data-src (and a 1x1 image), so nothing of them is fetched until
  // the visitor swipes, clicks or moves the focus into the gallery. Swiping is the browser's own (CSS scroll-snap); the
  // arrows and the dots move the track. A photo that does not load is taken out and the others are numbered again; with one
  // photo left, the arrows and dots go. Only the retailer's own photos: no 360-degree spin, no AI pictures.
  // The texts of the galleries written again in the visitor's language once the dictionary is there (the alt texts are
  // not translated by translateTree, which leaves every other alt, the product names, as it is).
  var galleryLabels = [];
  function relabelGalleries() { galleryLabels.forEach(function (f) { f(); }); }
  function setupGallery() {
    var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    Array.prototype.forEach.call(document.querySelectorAll('[data-gallery]'), function (box) {
      var track = box.querySelector('[data-gallery-track]');
      if (!track) return;
      var prev = box.querySelector('[data-gallery-prev]');
      var next = box.querySelector('[data-gallery-next]');
      var dotsBox = box.querySelector('[data-gallery-dots]');
      var firstImg = track.querySelector('img');
      var name = firstImg ? (firstImg.getAttribute('alt') || '') : '';
      var woken = false;
      var ticking = false;
      function slides() { return Array.prototype.slice.call(track.querySelectorAll('.gallery-slide')); }
      function dots() { return dotsBox ? Array.prototype.slice.call(dotsBox.querySelectorAll('a')) : []; }
      function current() { return Math.round(track.scrollLeft / (track.clientWidth || 1)); }
      function wake() {
        if (woken) return;
        woken = true;
        Array.prototype.forEach.call(track.querySelectorAll('img[data-src]'), function (img) {
          img.removeAttribute('loading');
          img.src = img.getAttribute('data-src');
          img.removeAttribute('data-src');
        });
      }
      function mark() {
        var c = current();
        dots().forEach(function (a, i) { if (i === c) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      }
      function renumber() {
        var list = slides();
        var n = list.length;
        list.forEach(function (slide, i) {
          slide.id = 'photo-' + (i + 1);
          var img = slide.querySelector('img');
          if (img && i > 0) img.setAttribute('alt', name + ' \u2013 ' + tf('Photo {0} of {1}', [formatNumberText(String(i + 1)), formatNumberText(String(n))]));
        });
        dots().forEach(function (a, i) {
          a.setAttribute('href', '#photo-' + (i + 1));
          a.setAttribute('data-gallery-dot', String(i));
          var label = a.querySelector('[data-i18n]');
          if (label) {
            label.setAttribute('data-i18n-0', String(i + 1));
            label.setAttribute('data-i18n-1', String(n));
            label.textContent = tf('Photo {0} of {1}', [formatNumberText(String(i + 1)), formatNumberText(String(n))]);
          }
        });
        var many = n > 1;
        if (prev) prev.hidden = !many;
        if (next) next.hidden = !many;
        if (dotsBox) dotsBox.hidden = !many;
        mark();
      }
      function go(i) {
        var n = slides().length;
        if (!n) return;
        var left = (((i % n) + n) % n) * track.clientWidth;
        wake();
        if (track.scrollTo) track.scrollTo({ left: left, behavior: reduced ? 'auto' : 'smooth' }); else track.scrollLeft = left;
      }
      function drop(slide) {
        var list = slides();
        var i = list.indexOf(slide);
        // The last photo stays: an empty box would say less than a broken one.
        if (i < 0 || list.length < 2) return;
        var dot = dots()[i];
        if (dot && dot.parentNode) dot.parentNode.removeChild(dot);
        slide.parentNode.removeChild(slide);
        // The main photo failed: the next one is shown now, so it is fetched now.
        if (i === 0) wake();
        renumber();
      }
      Array.prototype.forEach.call(track.querySelectorAll('img'), function (img) {
        var slide = img.closest ? img.closest('.gallery-slide') : img.parentNode;
        img.addEventListener('error', function () { drop(slide); });
        // The main photo may have failed before this script ran.
        if (!img.hasAttribute('data-src') && img.complete && img.naturalWidth === 0) drop(slide);
      });
      if (prev) prev.addEventListener('click', function () { go(current() - 1); });
      if (next) next.addEventListener('click', function () { go(current() + 1); });
      if (dotsBox) dotsBox.addEventListener('click', function (ev) {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[data-gallery-dot]') : null;
        if (!a) return;
        ev.preventDefault();
        go(dots().indexOf(a));
      });
      box.addEventListener('keydown', function (ev) {
        if (ev.key === 'ArrowLeft') { go(current() - 1); ev.preventDefault(); }
        else if (ev.key === 'ArrowRight') { go(current() + 1); ev.preventDefault(); }
      });
      // The visitor's first touch, click or focus in the gallery fetches the other photos (they load while the track moves).
      ['pointerdown', 'touchstart', 'focusin'].forEach(function (type) { box.addEventListener(type, wake, { passive: true }); });
      track.addEventListener('scroll', function () {
        wake();
        if (ticking) return;
        ticking = true;
        var later = function () { ticking = false; mark(); };
        if (window.requestAnimationFrame) window.requestAnimationFrame(later); else setTimeout(later, 16);
      }, { passive: true });
      renumber();
      galleryLabels.push(renumber);
      box.setAttribute('data-ready', '');
    });
  }
  setupXmasStrip();
  setupAppBar();
  setupGallery();

  // Language first, so every text the other parts write is already in the visitor's language.
  loadLanguage().then(function () {
    relabelGalleries();
    loadCurrency();
    setupPrefs();
    setupCart();
    setupCompare();
    setupVoice();
    setupNewsletter();
    setupDealUpdates();
    setupRemind();
    setupPopup();
    setupCopy();
    setupSeason();
    root.setAttribute('data-ready', lang);
  });
})();
