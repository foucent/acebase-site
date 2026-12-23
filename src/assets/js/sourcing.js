/* Inquire — opens live chat with the item name and the
   currently selected reference price prefilled. No cart and no online
   checkout: availability and the final total are confirmed by a person in
   chat, then settled offline by bank transfer. crisp.js loads before this
   file and owns window.abOpenCrisp (including its safe fallback panel). */
(function () {
  function priceText(btn) {
    var display = (btn.getAttribute("data-price-text") || "").trim();
    if (display) return display;
    var raw = (btn.getAttribute("data-price") || "").trim();
    if (!raw) return "";
    var n = parseFloat(raw.replace(/[^0-9.]/g, ""));
    if (isNaN(n)) return raw;
    return "$" + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0);
  }

  function buildMessage(btn) {
    var name = (btn.getAttribute("data-name") || "").trim();
    if (!name) return "";
    var price = btn.getAttribute("data-hide-price") === "1" ? "" : priceText(btn);
    var action = btn.getAttribute("data-intent") === "buy" ? "buy" : "inquire about";
    return "Hello, I'd like to " + action + ": " + name +
      (price ? " (Price: " + price + ")" : "") + ".";
  }

  function openChat(msg) {
    if (typeof window.abOpenCrisp === "function") {
      window.abOpenCrisp(msg);
      return;
    }
    window.$crisp = window.$crisp || [];
    window.$crisp.push(["set", "message:text", [msg]]);
    window.$crisp.push(["do", "chat:open"]);
    window.alert("Live chat is still loading. Your request is ready:\n\n" + msg);
  }

  function flash(btn) {
    btn.classList.add("ab-request--sent");
    setTimeout(function () {
      btn.classList.remove("ab-request--sent");
    }, 650);
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest(".ab-request") : null;
    if (!btn) return;
    e.preventDefault();
    var msg = buildMessage(btn);
    if (!msg) return;
    openChat(msg);
    flash(btn);
  });
})();
