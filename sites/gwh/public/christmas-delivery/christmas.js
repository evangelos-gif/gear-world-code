/* Gear World Hub - "Will it arrive before Christmas?" (30/11/2026, lessons L254). The visitor picks a country and sees
   only that country's dates. Without JavaScript every country stays on the page (with the links at the top). The Hub
   Worker writes the visitor's own country into data-default (the UK for crawlers); #c-<code> in the address wins (no
   element has that id, so the page does not jump past the list; #xd-<code>, the links of the page without JavaScript,
   works too). Nothing is stored in the browser. */
(function () {
  var select = document.getElementById('xd-country');
  if (!select) return;
  var sections = document.querySelectorAll('.xd-country');
  var jump = document.querySelector('.xd-jump');
  function has(code) {
    for (var i = 0; i < sections.length; i++) if (sections[i].getAttribute('data-country') === code) return true;
    return false;
  }
  function show(code) {
    if (!has(code)) code = 'GB';
    for (var i = 0; i < sections.length; i++) sections[i].hidden = sections[i].getAttribute('data-country') !== code;
    select.value = code;
  }
  var fromHash = /^#(?:c|xd)-([a-z]{2})$/.exec(window.location.hash || '');
  var start = fromHash ? fromHash[1].toUpperCase() : (select.getAttribute('data-default') || 'GB');
  if (jump) jump.hidden = true;
  show(start);
  select.addEventListener('change', function () {
    show(select.value);
    try { history.replaceState(null, '', '#c-' + select.value.toLowerCase()); } catch (e) {}
  });
})();
