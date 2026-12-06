/* Gear World Hub: the page colours the visitor chose (owner, 5 Dec 2026, lessons L282): dark as always, or light from
   "Settings" in the header. Kept in this browser only (localStorage "gwh-theme"), never a cookie, never sent anywhere.
   Loaded in <head> before the styles, so a light page never flashes dark. hub-look.js draws the switch. */
(function () {
  "use strict";
  var theme = "";
  try { theme = localStorage.getItem("gwh-theme") || ""; } catch (e) { theme = ""; }
  if (theme !== "light") return;
  document.documentElement.setAttribute("data-theme", "light");
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", "#f4f6fa");
})();
