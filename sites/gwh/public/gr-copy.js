// gearworld.gr gift pages (L302): the «Αντιγραφή» button next to each wish copies the wish. No cookies, no network.
(() => {
  "use strict";
  document.addEventListener("click", async (event) => {
    const button = event.target && event.target.closest ? event.target.closest("button.grp-copy[data-copy]") : null;
    if (!button) return;
    const text = button.getAttribute("data-copy") || "";
    let done = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); done = true; }
    } catch (_) { done = false; }
    if (!done) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try { done = document.execCommand("copy"); } catch (_) { done = false; }
      area.remove();
    }
    button.textContent = done ? "Αντιγράφηκε" : "Πατήστε παρατεταμένα για αντιγραφή";
    setTimeout(() => { button.textContent = "Αντιγραφή"; }, 2500);
  });
})();
