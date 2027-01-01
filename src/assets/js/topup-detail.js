/* AceBase — game top-up detail page: choose a package, enter required details, pay with USDT TRC20. */
(function () {
  "use strict";

  var root = document.querySelector("[data-topup]");
  if (!root) return;

  var config = {};
  try {
    var cfgEl = document.getElementById("usdt-direct-config");
    config = cfgEl ? JSON.parse(cfgEl.textContent) : {};
  } catch (e) {
    config = {};
  }

  function apiBase() {
    var base = String((config && config.apiBase) || "").replace(/\/+$/, "");
    if (base) return base;
    var host = window.location.hostname || "";
    var isLocal = host === "localhost" || host === "127.0.0.1" || /^192\.168\./.test(host) || /^10\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (isLocal && window.location.port !== "8787") {
      return window.location.protocol + "//" + host + ":8787";
    }
    return "";
  }

  var productId = root.getAttribute("data-product-id") || "";
  var packages = Array.prototype.slice.call(root.querySelectorAll("[data-topup-spec]"));
  var fields = Array.prototype.slice.call(root.querySelectorAll("[data-fulfill-field]"));
  var buyBtn = document.getElementById("topupBuyBtn");
  var totalEl = document.getElementById("topupTotal");
  var lockEl = document.getElementById("topupLock");
  var selected = packages.find(function (btn) { return btn.classList.contains("is-selected"); }) || packages[0] || null;
  var busy = false;

  function fieldLabel(el) {
    return el.getAttribute("data-field-label") || el.getAttribute("data-fulfill-field") || "required details";
  }

  function fieldValue(el) {
    return String(el.value == null ? "" : el.value).trim();
  }

  function fieldValid(el) {
    var value = fieldValue(el);
    var required = el.required || el.getAttribute("data-required") === "1";
    if (!value) return !required;
    var type = String(el.getAttribute("type") || "").toLowerCase();
    if (type === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    var pattern = el.getAttribute("data-pattern");
    if (pattern) {
      try {
        if (!new RegExp(pattern).test(value)) return false;
      } catch (e) {}
    }
    var min = Number(el.getAttribute("data-min-length") || 0);
    if (Number.isFinite(min) && min > 0 && value.length < min) return false;
    var max = Number(el.getAttribute("maxlength") || el.getAttribute("data-max-length") || 0);
    if (Number.isFinite(max) && max > 0 && value.length > max) return false;
    return value.length >= 1;
  }

  function allValid() {
    return fields.length > 0 && fields.every(fieldValid);
  }

  function collectFields() {
    var out = {};
    fields.forEach(function (el) {
      var value = fieldValue(el);
      if (value) out[el.getAttribute("data-fulfill-field")] = value;
    });
    return out;
  }

  function requiredLabels() {
    var labels = fields
      .filter(function (el) { return el.required || el.getAttribute("data-required") === "1"; })
      .map(fieldLabel);
    return labels.length ? labels.join(", ") : "required details";
  }

  function setLock(message, isError) {
    if (!lockEl) return;
    lockEl.textContent = message;
    lockEl.classList.toggle("is-error", !!isError);
    lockEl.classList.toggle("is-ready", !isError && /unlocked/i.test(message));
  }

  function sync() {
    var ready = allValid();
    if (buyBtn) buyBtn.disabled = !!busy || !ready;
    if (!busy) {
      setLock(
        ready ? "Details ready — payment unlocked." : "Enter " + requiredLabels() + " to unlock payment.",
        false
      );
    }
  }

  function selectPackage(btn, silent) {
    if (!btn) return;
    packages.forEach(function (item) {
      var on = item === btn;
      item.classList.toggle("is-selected", on);
      item.setAttribute("aria-checked", on ? "true" : "false");
    });
    selected = btn;
    if (totalEl) {
      totalEl.textContent = btn.getAttribute("data-topup-price-text") ||
        ("$" + Number(btn.getAttribute("data-topup-price") || 0).toFixed(2));
    }
    if (!silent) sync();
  }

  packages.forEach(function (btn) {
    btn.addEventListener("click", function () {
      selectPackage(btn, false);
    });
  });

  if (selected) selectPackage(selected, true);

  fields.forEach(function (el) {
    el.addEventListener("input", sync);
    el.addEventListener("change", sync);
  });

  if (buyBtn) {
    buyBtn.addEventListener("click", async function () {
      if (busy || !selected) return;
      var firstInvalid = fields.find(function (el) { return !fieldValid(el); });
      if (!firstInvalid && !allValid()) firstInvalid = fields[0];
      if (firstInvalid) {
        setLock("Enter a valid " + fieldLabel(firstInvalid) + " to continue.", true);
        firstInvalid.focus();
        return;
      }
      busy = true;
      var oldText = buyBtn.textContent;
      buyBtn.disabled = true;
      buyBtn.textContent = "Creating order…";
      setLock("Creating your USDT order…", false);
      try {
        var res = await fetch(apiBase() + "/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: productId,
            specLabel: selected.getAttribute("data-topup-spec") || "",
            fulfillment: collectFields()
          })
        });
        var data = {};
        try { data = await res.json(); } catch (e) {}
        if (!res.ok || !data.order || !data.order.id) {
          throw new Error((data && data.error) || "Could not create the order.");
        }
        window.location.href = "/pay/?order=" + encodeURIComponent(data.order.id);
      } catch (err) {
        busy = false;
        buyBtn.disabled = false;
        buyBtn.textContent = oldText;
        var msg = err && err.message ? err.message : "please try again.";
        if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
          msg = "Payment server is not reachable. Please try again later.";
        }
        setLock("USDT checkout unavailable: " + msg, true);
      }
    });
  }

  sync();
})();
