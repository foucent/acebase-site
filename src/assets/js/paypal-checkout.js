/* PayPal checkout for physical items (mousepads and mice; each variant carries
   a priceCents value). No cart, no backend: the Smart Buttons create and
   capture the order in the browser through the PayPal JS SDK, which is what a
   static GitHub Pages deploy can do.

   The client id is public by design (every PayPal integration ships it to the
   browser); it lives in src/_data/paypal.json. Leave it empty and the modal
   explains what to paste instead of breaking.

   Price integrity: with no server the amount is decided in the browser, so a
   determined user can change it. That is accepted for a static demo/test store.
   If these become real listings, move createOrder to a serverless function
   (Cloudflare Worker / Netlify Function) that looks the price up itself. */

(function () {
  "use strict";

  var modal = document.getElementById("payModal");
  if (!modal) return;

  var cfg = {};
  try {
    var cfgEl = document.getElementById("paypal-config");
    cfg = cfgEl ? JSON.parse(cfgEl.textContent) : {};
  } catch (e) {
    cfg = {};
  }

  var gear = [];
  try {
    var dataEl = document.getElementById("gear-data");
    gear = dataEl ? JSON.parse(dataEl.textContent) : [];
  } catch (e) {
    gear = [];
  }
  var byId = new Map(gear.map(function (item) { return [item.id, item]; }));

  var el = {
    title: document.getElementById("payTitle"),
    price: document.getElementById("payPrice"),
    mode: document.getElementById("payMode"),
    buttons: document.getElementById("payButtons"),
    status: document.getElementById("payStatus"),
    form: document.getElementById("payShipForm"),
    formError: document.getElementById("payFormError"),
    close: document.getElementById("closePayBtn")
  };

  var sdkPromise = null;
  var rendering = false;

  function hasClientId() {
    return typeof cfg.clientId === "string" && cfg.clientId.length > 8 &&
      !/YOUR_|PASTE|PLACEHOLDER/i.test(cfg.clientId);
  }

  function money(cents) {
    return "$" + (cents / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- shipping form ---------- */

  var STATE_REQUIRED = { US: 1, CA: 1, AU: 1, MX: 1, IN: 1, BR: 1 };

  function field(name) {
    return el.form && el.form.elements[name] ? el.form.elements[name] : null;
  }

  function readShipping() {
    function val(name) {
      var f = field(name);
      return f ? String(f.value || "").trim() : "";
    }
    return {
      name: val("name"),
      phone: val("phone"),
      email: val("email"),
      line1: val("line1"),
      line2: val("line2"),
      city: val("city"),
      state: val("state"),
      postal: val("postal"),
      country: val("country") || "US"
    };
  }

  function shippingErrors(s) {
    var errs = [];
    if (s.name.length < 2) errs.push(["name", "full name"]);
    if (s.phone.replace(/\D/g, "").length < 6) errs.push(["phone", "phone"]);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) errs.push(["email", "email"]);
    if (s.line1.length < 4) errs.push(["line1", "street address"]);
    if (s.city.length < 2) errs.push(["city", "city"]);
    if (STATE_REQUIRED[s.country] && s.state.length < 2) errs.push(["state", "state / province"]);
    return errs;
  }

  function showFormError(errs) {
    if (!el.form) return;
    var bad = {};
    errs.forEach(function (e) { bad[e[0]] = true; });
    Array.prototype.forEach.call(el.form.querySelectorAll(".ab-field"), function (input) {
      input.classList.toggle("is-invalid", !!bad[input.getAttribute("name")]);
    });
    if (!el.formError) return;
    el.formError.textContent = errs.length
      ? "Please fill in: " + errs.map(function (e) { return e[1]; }).join(", ") + "."
      : "";
    el.formError.classList.toggle("hidden", !errs.length);
  }

  function addressFrom(s) {
    var address = {
      address_line_1: s.line1,
      admin_area_2: s.city,
      country_code: s.country
    };
    if (s.line2) address.address_line_2 = s.line2;
    if (s.state) address.admin_area_1 = s.state;
    if (s.postal) address.postal_code = s.postal;
    return address;
  }

  function shippingLine(ship, s) {
    var a = ship && ship.address;
    var name = (ship && ship.name && ship.name.full_name) || (s && s.name) || "";
    if (!a) return name;
    var city = [a.admin_area_2, a.admin_area_1, a.postal_code].filter(Boolean).join(" ");
    return [name, a.address_line_1, a.address_line_2, city, a.country_code]
      .filter(Boolean).join(", ");
  }

  function setStatus(text) {
    if (!el.status) return;
    el.status.textContent = text || "";
    el.status.classList.toggle("hidden", !text);
  }

  function loadSdk() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise(function (resolve, reject) {
      if (window.paypal && window.paypal.Buttons) return resolve(window.paypal);
      var script = document.createElement("script");
      script.src = "https://www.paypal.com/sdk/js?client-id=" +
        encodeURIComponent(cfg.clientId) +
        "&currency=" + encodeURIComponent(cfg.currency || "USD") +
        // The site is English; without this PayPal follows the browser locale
        // and the buttons come back in the visitor's language.
        "&locale=en_US&intent=capture&components=buttons";
      script.onload = function () {
        if (window.paypal && window.paypal.Buttons) resolve(window.paypal);
        else reject(new Error("PayPal SDK loaded without Buttons"));
      };
      script.onerror = function () { reject(new Error("PayPal SDK failed to load")); };
      document.head.appendChild(script);
    });
    return sdkPromise;
  }

  function showSetupHint() {
    el.buttons.innerHTML =
      '<div class="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">' +
      "<strong class=\"block mb-1\">PayPal is not configured yet</strong>" +
      "Paste the sandbox (or live) client id into " +
      "<code class=\"font-mono\">src/_data/paypal.json</code> and rebuild:<br>" +
      "<code class=\"font-mono\">{ \"clientId\": \"AY...your-client-id\" }</code><br>" +
      "Client ids come from developer.paypal.com &rarr; Apps &amp; Credentials." +
      "</div>";
  }

  function renderButtons(item) {
    el.buttons.innerHTML = "";
    setStatus("");

    if (!hasClientId()) {
      showSetupHint();
      return;
    }

    el.buttons.innerHTML =
      '<p class="text-xs text-zinc-400">Loading PayPal&hellip;</p>';

    loadSdk().then(function (paypal) {
      el.buttons.innerHTML = "";
      var instance = paypal.Buttons({
        style: { layout: "vertical", color: "black", shape: "rect", label: "paypal", height: 48 },
        onClick: function (data, actions) {
          var errs = shippingErrors(readShipping());
          showFormError(errs);
          return errs.length ? actions.reject() : actions.resolve();
        },
        createOrder: function (data, actions) {
          var s = readShipping();
          var unit = {
            reference_id: item.id,
            description: item.name.slice(0, 127),
            /* custom_id is the only merchant-visible field that carries the
               phone number — PayPal's address has no phone slot. */
            custom_id: ("phone=" + s.phone + " | email=" + s.email).slice(0, 127),
            amount: {
              currency_code: cfg.currency || "USD",
              value: (item.priceCents / 100).toFixed(2)
            },
            shipping: {
              name: { full_name: s.name.slice(0, 300) },
              address: addressFrom(s)
            }
          };
          var payload = {
            purchase_units: [unit],
            application_context: { shipping_preference: "SET_PROVIDED_ADDRESS" }
          };
          return actions.order.create(payload).catch(function () {
            /* A rejected address must not dead-end the sale: drop it and let
               PayPal collect one on its own checkout page instead. */
            delete unit.shipping;
            payload.application_context.shipping_preference = "GET_FROM_FILE";
            return actions.order.create(payload);
          });
        },
        onApprove: function (data, actions) {
          setStatus("Capturing payment…");
          return actions.order.capture().then(function (details) {
            var id = (details && details.id) || data.orderID || "";
            var unit = details && details.purchase_units && details.purchase_units[0];
            var s = readShipping();
            var addr = shippingLine(unit && unit.shipping, s);
            el.buttons.innerHTML =
              '<div class="rounded-xl border border-[#e4e4e7] bg-[#fafafa] p-4 text-sm text-zinc-700">' +
              '<p class="font-semibold text-zinc-900">Payment received.</p>' +
              '<p class="mt-1 text-xs">Order ' + esc(id) + ".</p>" +
              (addr ? '<p class="mt-2 text-xs"><span class="font-semibold text-zinc-900">Ships to:</span> ' + esc(addr) + "</p>" : "") +
              '<p class="mt-2 text-xs">Tracking goes to ' + esc(s.email) + ". Questions: live chat.</p></div>";
            setStatus("");
          });
        },
        onCancel: function () {
          setStatus("Checkout closed before payment. The item is still available.");
        },
        onError: function (err) {
          setStatus("PayPal could not finish the payment (" +
            ((err && err.message) || "unknown error") + "). Nothing was charged.");
        }
      });
      if (instance.isEligible && !instance.isEligible()) {
        el.buttons.innerHTML =
          '<p class="text-sm text-zinc-600">PayPal is not available in this browser right now. ' +
          "Try another browser or contact us in the chat.</p>";
        return;
      }
      return instance.render(el.buttons);
    }).catch(function () {
      el.buttons.innerHTML =
        '<div class="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-800">' +
        "PayPal could not be loaded. Check the client id in " +
        "<code class=\"font-mono\">src/_data/paypal.json</code>, or use the live-chat button below." +
        "</div>";
    });
  }

  /* Resolve what is being bought: the chosen variant of a multi-spec item, or
     the item itself when it has a single price. Returns null when that variant
     has no price (the SGM line is "Price on request"). */
  function purchaseOf(item, specIndex) {
    if (!item) return null;
    if (item.specs && item.specs.length) {
      var i = parseInt(specIndex, 10);
      if (isNaN(i) || i < 0 || i >= item.specs.length) i = 0;
      var spec = item.specs[i];
      if (!spec || typeof spec.priceCents !== "number") return null;
      return {
        id: item.id,
        name: item.name + " — " + spec.label,
        priceCents: spec.priceCents
      };
    }
    if (typeof item.priceCents !== "number") return null;
    return { id: item.id, name: item.name, priceCents: item.priceCents };
  }

  function openCheckout(id, specIndex) {
    var purchase = purchaseOf(byId.get(id), specIndex);
    if (!purchase) return;
    if (rendering) return;
    rendering = true;

    el.title.textContent = purchase.name;
    el.price.textContent = money(purchase.priceCents);
    el.mode.classList.toggle("hidden", cfg.testMode !== true);
    showFormError([]);
    renderButtons(purchase);

    modal.classList.remove("hidden");
    modal.classList.add("flex");
    document.body.style.overflow = "hidden";
    try {
      window.history.replaceState({}, document.title, window.location.pathname + "?buy=" + encodeURIComponent(id));
    } catch (e) {}
    rendering = false;
  }

  function closeCheckout() {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    document.body.style.overflow = "";
    if (window.location.search.indexOf("buy=") !== -1) {
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) {}
    }
  }

  document.addEventListener("click", function (event) {
    var trigger = event.target.closest ? event.target.closest(".ab-buy") : null;
    if (trigger) {
      event.preventDefault();
      var card = trigger.closest("[data-gear-id]");
      var specIndex = card ? parseInt(card.getAttribute("data-selected-spec") || "0", 10) : 0;
      openCheckout(trigger.getAttribute("data-buy-id"), specIndex);
      return;
    }
    if (event.target.closest && event.target.closest("#closePayBtn")) closeCheckout();
  });

  document.addEventListener("ab:buy", function (event) {
    if (event.detail && event.detail.id) openCheckout(event.detail.id, event.detail.specIndex);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !modal.classList.contains("hidden")) closeCheckout();
  });

  modal.addEventListener("click", function (event) {
    if (event.target === modal) closeCheckout();
  });

  var initial = new URLSearchParams(window.location.search).get("buy");
  if (initial && byId.has(initial)) openCheckout(initial);
})();
