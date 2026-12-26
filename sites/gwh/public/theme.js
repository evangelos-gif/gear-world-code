/* Gear World Hub: the page colours (lessons L282). Owner, 6 Dec 2026: "first I want the white to show": Light (white)
   for every visitor, Dark only for a visitor who chose it in "Settings" in the header (5 Dec 2026 it was dark first).
   Kept in this browser only (localStorage "gwh-theme"), never a cookie, never sent anywhere. Loaded in <head> before
   the styles, so the page never flashes in the other colours. hub-look.js draws the switch. */
(function () {
  "use strict";
  var theme = "";
  try { theme = localStorage.getItem("gwh-theme") || ""; } catch (e) { theme = ""; }
  if (theme === "dark") return;
  document.documentElement.setAttribute("data-theme", "light");
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", "#f4f6fa");
})();
