/* AceBase — shelf search/filter, spec selection and product quick view.
 *
 * Card proxy buttons are handled by sourcing.js (class .ab-request). This file
 * covers the interactions the lookbook frame adds: the masonry search, the
 * spec rows, and the quick-view modal. No cart and no online checkout.
 */
(function () {
  "use strict";

  var dataEl = document.getElementById("gear-data");
  var gear = [];
  try {
    gear = dataEl ? JSON.parse(dataEl.textContent) : [];
  } catch (e) {
    gear = [];
  }
  var siteMeta = {};
  try {
    var siteEl = document.getElementById("site-meta");
    siteMeta = siteEl ? JSON.parse(siteEl.textContent) : {};
  } catch (e) {
    siteMeta = {};
  }
  var usdtDirectConfig = {};
  try {
    var usdtDirectEl = document.getElementById("usdt-direct-config");
    usdtDirectConfig = usdtDirectEl ? JSON.parse(usdtDirectEl.textContent) : {};
  } catch (e) {
    usdtDirectConfig = {};
  }
  var byId = new Map(gear.map(function (item) { return [item.id, item]; }));

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  /* A pack card can carry a set of images; each visit shows a different one. */
  Array.prototype.forEach.call(
    document.querySelectorAll("[data-rotate-images]"),
    function (card) {
      try {
        var list = JSON.parse(card.getAttribute("data-rotate-images")) || [];
        if (!list.length) return;
        var img = card.querySelector("img");
        if (img) img.src = pick(list);
      } catch (e) {}
    }
  );

  function chat(message) {
    if (typeof window.abOpenCrisp === "function") {
      window.abOpenCrisp(message);
      return;
    }
    window.$crisp = window.$crisp || [];
    window.$crisp.push(["set", "message:text", [message]]);
    window.$crisp.push(["do", "chat:open"]);
    window.alert("Live chat is still loading. Your request is ready:\n\n" + message);
  }

  function amazonSearchUrl(item) {
    var raw = ((item && item.name) || (item && item.search) || "") + " " + ((item && item.tags) || []).join(" ");
    var seen = {};
    var words = [];
    String(raw)
      .replace(/[—–|/()~]+/g, " ")
      .split(/\s+/)
      .forEach(function (word) {
        var clean = word.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
        if (!clean) return;
        var key = clean.toLowerCase();
        if (seen[key]) return;
        seen[key] = true;
        words.push(clean);
      });
    return "https://www.amazon.com/s?k=" + encodeURIComponent(words.join(" "));
  }

  function isGearPage() {
    return /^\/gear\/?$/i.test(window.location.pathname);
  }

  var savedGearKey = "acebase-gear-saved-v1";

  function readSavedGear() {
    try {
      var raw = window.localStorage.getItem(savedGearKey);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter(function (id) { return typeof id === "string"; }) : [];
    } catch (e) {
      return [];
    }
  }

  function writeSavedGear(list) {
    try { window.localStorage.setItem(savedGearKey, JSON.stringify(list)); } catch (e) {}
  }

  function syncGearSaveButtons() {
    var saved = readSavedGear();
    Array.prototype.forEach.call(document.querySelectorAll("[data-gear-save]"), function (btn) {
      var id = btn.getAttribute("data-gear-save");
      if (!id) return;
      var on = saved.indexOf(id) !== -1;
      btn.classList.toggle("is-saved", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      var label = btn.querySelector("[data-save-label]");
      if (label) label.textContent = on ? "Saved" : "Save";
    });
  }

  function toggleGearSaved(id) {
    if (!id) return;
    var list = readSavedGear();
    var idx = list.indexOf(id);
    if (idx === -1) list.push(id); else list.splice(idx, 1);
    writeSavedGear(list);
    syncGearSaveButtons();
  }

  function quoteMessage(item, spec) {
    var name = spec ? spec.name : (item.quoteName || item.name);
    var price = item.category === "gear" ? "" : (spec ? spec.priceText : (item.price || ""));
    return "Hello, I'd like to inquire about: " + name +
      (price ? " (Price: " + price + ")" : "") + ".";
  }

  /* ---------- direct USDT (TRC20) orders ---------- */

  function showStoreToast(message) {
    var toast = document.createElement("div");
    toast.className = "admin-toast";
    toast.setAttribute("role", "status");
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(function () { toast.remove(); }, 5200);
  }

  function directApiBase() {
    var base = String((usdtDirectConfig && usdtDirectConfig.apiBase) || "").replace(/\/+$/, "");
    if (base) return base;
    var host = window.location.hostname || "";
    var isLocal = host === "localhost" || host === "127.0.0.1" || /^192\.168\./.test(host) || /^10\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (isLocal && window.location.port !== "8787") {
      return window.location.protocol + "//" + host + ":8787";
    }
    return "";
  }

  function fulfillmentFieldsOf(item) {
    return item && Array.isArray(item.fulfillmentFields) ? item.fulfillmentFields : [];
  }

  function fulfillmentValueValid(field, value) {
    var v = String(value == null ? "" : value).trim();
    if (!v) return field.required === false;
    if (field.type === "email" || field.name === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    if (field.name === "telegram_username") return /^[a-zA-Z][a-zA-Z0-9_]{4,31}$/.test(v.replace(/^@+/, ""));
    if (field.name === "tron_address") return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(v);
    if (field.name === "phone" || field.type === "tel") return v.replace(/\D/g, "").length >= 8;
    if (field.pattern) {
      try {
        if (!new RegExp(field.pattern).test(v)) return false;
      } catch (e) {}
    }
    var min = Number(field.minLength);
    if (Number.isFinite(min) && min > 0 && v.length < min) return false;
    return v.length >= 2;
  }

  function collectFulfillment(item, values) {
    var fields = fulfillmentFieldsOf(item);
    var details = {};
    var input = values && typeof values === "object" ? values : {};
    fields.forEach(function (field) {
      if (!field || !field.name) return;
      var label = field.label || field.name;
      var value = String(input[field.name] == null ? "" : input[field.name]).trim();
      if (!value) {
        if (field.required !== false) throw new Error(label + " is required.");
        return;
      }
      if (!fulfillmentValueValid(field, value)) throw new Error("Please enter a valid " + label + ".");
      if (Number(field.maxLength) > 0 && value.length > Number(field.maxLength)) {
        throw new Error(label + " is too long.");
      }
      details[field.name] = value;
    });
    return details;
  }

  async function createDirectOrder(item, spec, btn, fulfillmentValues) {
    if (!item || !spec) return;
    if (!usdtDirectConfig || usdtDirectConfig.enabled === false) {
      showStoreToast("Direct USDT payment is not enabled on this site.");
      return;
    }
    if (btn && btn.disabled) return;
    var fulfillment;
    try {
      fulfillment = collectFulfillment(item, fulfillmentValues);
    } catch (err) {
      showStoreToast(err && err.message ? err.message : "Please fill in the delivery details.");
      return;
    }
    var oldHtml = btn ? btn.innerHTML : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Creating order…";
    }
    try {
      var res = await fetch(directApiBase() + "/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: item.id, specLabel: spec.label || spec.name, fulfillment: fulfillment })
      });
      var data = {};
      try { data = await res.json(); } catch (e) {}
      if (!res.ok || !data.order || !data.order.id) {
        throw new Error((data && data.error) || "Could not create the order.");
      }
      window.location.href = "/pay/?order=" + encodeURIComponent(data.order.id);
    } catch (err) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = oldHtml;
      }
      var msg = err && err.message ? err.message : "please try again.";
      if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) msg = "Payment server is not reachable. Start the backend with npm run server or try again later.";
      showStoreToast("USDT checkout unavailable: " + msg);
    }
  }

  /* ---------- site-wide product search ---------- */

  var grid = document.getElementById("gear-grid");

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function searchHaystack(item) {
    var parts = [item.name, item.search, item.desc, item.summary, item.category];
    (item.specs || []).forEach(function (spec) {
      parts.push(spec.name, spec.label, spec.priceText);
    });
    return parts.join(" ").toLowerCase();
  }

  function searchPrice(item) {
    if (item.specs && item.specs.length) return item.specs[0].priceText;
    return item.price || "Price on request";
  }

  (function bindSiteSearch() {
    var forms = Array.prototype.slice.call(document.querySelectorAll(".ab-site-search-form"));
    if (!forms.length) return;

    forms.forEach(function (form) {
      var wrap = form.closest(".ab-site-search-wrap");
      var input = form.querySelector(".ab-site-search-input");
      var results = wrap ? wrap.querySelector(".ab-site-search-results") : null;
      if (!input || !results) return;

      function renderResults() {
        var query = input.value.trim().toLowerCase();
        if (!query) {
          results.hidden = true;
          results.innerHTML = "";
          return;
        }
        var terms = query.split(/\s+/).filter(Boolean);
        var matches = gear.filter(function (item) {
          var hay = searchHaystack(item);
          return terms.every(function (term) { return hay.indexOf(term) !== -1; });
        }).slice(0, 12);

        if (!matches.length) {
          results.innerHTML = '<p class="ab-site-search-empty">No matching products.</p>';
          results.hidden = false;
          return;
        }
        results.innerHTML = matches.map(function (item) {
          var category = item.category === "gear" ? "Gear" : "Services";
          var img = item.image ? '<img src="' + escapeHtml(item.image) + '" alt="" loading="lazy" decoding="async">' : "";
          return (
            '<a class="ab-site-search-item" href="/?item=' + encodeURIComponent(item.id) + '">' +
              img +
              '<span class="ab-site-search-info">' +
                '<span class="ab-site-search-name">' + escapeHtml(item.name) + '</span>' +
                '<span class="ab-site-search-meta">' + category + " · " + escapeHtml(searchPrice(item)) + '</span>' +
              '</span>' +
            '</a>'
          );
        }).join("");
        results.hidden = false;
      }

      input.addEventListener("input", renderResults);
      input.addEventListener("focus", function () {
        if (input.value.trim()) renderResults();
      });
      input.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
          input.value = "";
          results.hidden = true;
          input.blur();
        }
      });
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var first = results.querySelector("a.ab-site-search-item");
        if (first) window.location.href = first.getAttribute("href");
      });
    });

    document.addEventListener("click", function (event) {
      Array.prototype.forEach.call(document.querySelectorAll(".ab-site-search-results"), function (results) {
        if (!results.parentElement.contains(event.target)) results.hidden = true;
      });
    });
  })();

  /* A spec row on a card chooses the line the proxy button sends. */
  if (grid) {
    grid.addEventListener("click", function (event) {
      var row = event.target.closest ? event.target.closest(".spec-row") : null;
      if (!row) return;
      var card = row.closest("[data-gear-id]");
      if (!card) return;
      event.preventDefault();

      Array.prototype.forEach.call(card.querySelectorAll(".spec-row"), function (r) {
        r.classList.toggle("is-selected", r === row);
      });

      var priceText = row.getAttribute("data-spec-price-text") || "";
      var priceEl = card.querySelector("[data-card-price]");
      if (priceEl) priceEl.textContent = priceText;

      var button = card.querySelector(".ab-mail-inquire");
      if (button) {
        button.setAttribute("data-name", row.getAttribute("data-spec-name") || "");
        button.setAttribute("data-price", row.getAttribute("data-spec-price") || "");
        button.setAttribute("data-price-text", priceText);
        button.setAttribute("aria-label", "Inquire by email about " + (row.getAttribute("data-spec-name") || "this item"));
      }
      card.setAttribute("data-selected-spec", row.getAttribute("data-spec-index") || "0");
    });

    grid.addEventListener("click", function (event) {
      var btn = event.target.closest ? event.target.closest("[data-usdt-direct]") : null;
      if (!btn) return;
      event.preventDefault();
      event.stopPropagation();
      var item = byId.get(btn.getAttribute("data-id") || "");
      if (!item) return;
      var card = btn.closest("[data-gear-id]");
      if (item.cardOpensDetail && item.detailUrl) {
        window.location.href = item.detailUrl;
        return;
      }
      if (fulfillmentFieldsOf(item).length) {
        var opener = card ? card.querySelector("[data-open-gear]") : null;
        if (opener) {
          opener.click();
          return;
        }
      }
      var spec = null;
      if (item.specs && item.specs.length) {
        var idx = card ? parseInt(card.getAttribute("data-selected-spec") || "0", 10) : 0;
        if (isNaN(idx) || idx < 0 || idx >= item.specs.length) idx = 0;
        spec = item.specs[idx];
      }
      createDirectOrder(item, spec, btn);
    });
  }

  /* ---------- quick view ---------- */

  var modal = document.getElementById("gearModal");
  if (modal) {
    var el = {
      image: document.getElementById("gmImage"),
      author: document.getElementById("gmAuthor"),
      save: document.getElementById("gmSave"),
      category: document.getElementById("gmCategory"),
      title: document.getElementById("gmTitle"),
      tags: document.getElementById("gmTags"),
      specsLabel: document.getElementById("gmSpecsLabel"),
      quote: document.getElementById("gmQuote"),
      amazon: document.getElementById("gmAmazon"),
      usdtDirect: document.getElementById("gmUsdtDirect"),
      email: document.getElementById("gmEmail"),
      note: document.getElementById("gmNote"),
      detail: document.getElementById("gmDetail"),
      priceRow: document.getElementById("gmPriceRow"),
      price: document.getElementById("gmPrice"),
      updated: document.getElementById("gmUpdated"),
      specsWrap: document.getElementById("gmSpecsWrap"),
      specs: document.getElementById("gmSpecs"),
      fulfillWrap: document.getElementById("gmFulfillWrap"),
      fulfillHint: document.getElementById("gmFulfillHint"),
      fulfillFields: document.getElementById("gmFulfillFields"),
      fulfillNote: document.getElementById("gmFulfillNote"),
      fulfillLock: document.getElementById("gmFulfillLock"),
      prev: document.getElementById("gmPrev"),
      next: document.getElementById("gmNext"),
      counter: document.getElementById("gmCounter")
    };
    var active = null;
    var labels = {
      keyboard: "Keyboards", monitor: "Monitors", headset: "Headsets", chair: "Chairs",
      digital: "Services", gear: "Gear", giftcards: "Services",
      wallpapers: "Wallpapers"
    };
    var activeSpec = null;
    var gallery = { images: [], index: 0 };

    function renderImage() {
      if (!gallery.images.length) return;
      el.image.src = gallery.images[gallery.index];
      var multi = gallery.images.length > 1;
      if (el.prev) el.prev.classList.toggle("is-on", multi);
      if (el.next) el.next.classList.toggle("is-on", multi);
      if (el.counter) {
        el.counter.hidden = !multi;
        if (multi) el.counter.textContent = (gallery.index + 1) + " / " + gallery.images.length;
      }
    }

    function stepImage(delta) {
      if (gallery.images.length < 2) return;
      gallery.index = (gallery.index + delta + gallery.images.length) % gallery.images.length;
      renderImage();
    }

    function startGallery(item) {
      gallery.images = item.images && item.images.length ? item.images.slice() : [item.image];
      var card = document.querySelector('[data-gear-id="' + item.id + '"]');
      var shown = card ? card.querySelector("img") : null;
      var idx = shown ? gallery.images.indexOf(shown.getAttribute("src")) : -1;
      if (idx === -1) {
        idx = gallery.images.length > 1 ? Math.floor(Math.random() * gallery.images.length) : 0;
      }
      gallery.index = idx;
      renderImage();
    }

    function markSpec(rows, selected) {
      rows.forEach(function (r) { r.classList.toggle("is-selected", r === selected); });
    }

    function selectSpec(spec, row) {
      activeSpec = spec;
      if (el.price) el.price.textContent = spec.priceText;
      if (el.specs) markSpec(Array.prototype.slice.call(el.specs.querySelectorAll(".spec-row")), row);
    }

    function currentFulfillmentValues() {
      var values = {};
      if (!el.fulfillFields) return values;
      Array.prototype.forEach.call(el.fulfillFields.querySelectorAll("[data-fulfill-field]"), function (input) {
        values[input.getAttribute("data-fulfill-field")] = input.value;
      });
      return values;
    }

    function syncFulfillment() {
      if (!active) return;
      var fields = fulfillmentFieldsOf(active);
      if (!fields.length) {
        if (el.fulfillWrap) el.fulfillWrap.classList.add("hidden");
        if (el.usdtDirect) {
          el.usdtDirect.disabled = false;
          el.usdtDirect.classList.remove("opacity-50", "cursor-not-allowed");
        }
        return;
      }
      if (el.fulfillWrap) el.fulfillWrap.classList.remove("hidden");
      var values = currentFulfillmentValues();
      var ready = fields.every(function (field) {
        var value = String(values[field.name] == null ? "" : values[field.name]).trim();
        if (!value) return field.required === false;
        if (Number(field.maxLength) > 0 && value.length > Number(field.maxLength)) return false;
        return fulfillmentValueValid(field, value);
      });
      if (el.usdtDirect) {
        el.usdtDirect.disabled = !ready;
        el.usdtDirect.classList.toggle("opacity-50", !ready);
        el.usdtDirect.classList.toggle("cursor-not-allowed", !ready);
      }
      if (el.fulfillLock) {
        el.fulfillLock.textContent = ready
          ? "Details saved — payment unlocked."
          : "Fill every field above to unlock payment.";
        el.fulfillLock.classList.toggle("text-emerald-700", ready);
        el.fulfillLock.classList.toggle("text-amber-700", !ready);
      }
    }

    function renderFulfillment(item) {
      var fields = fulfillmentFieldsOf(item);
      if (!el.fulfillFields) return;
      el.fulfillFields.innerHTML = "";
      if (!fields.length) {
        if (el.fulfillWrap) el.fulfillWrap.classList.add("hidden");
        syncFulfillment();
        return;
      }
      if (el.fulfillWrap) el.fulfillWrap.classList.remove("hidden");
      if (el.fulfillHint) {
        el.fulfillHint.textContent = item.fulfillmentHint ||
          "Required before payment. We deliver to the account you enter — wrong details = failed top-up.";
      }
      if (el.fulfillNote) {
        el.fulfillNote.textContent = item.fulfillmentNote ||
          "We top up YOUR game account by ID. Never share a password, SMS code, or authenticator.";
      }
      fields.forEach(function (field) {
        if (!field || !field.name) return;
        var label = document.createElement("label");
        label.className = "block";
        var caption = document.createElement("span");
        caption.className = "block text-[11px] font-semibold text-zinc-600 mb-1";
        caption.textContent = field.label || field.name;
        if (field.required !== false) {
          var req = document.createElement("span");
          req.className = "text-red-500";
          req.textContent = " *";
          caption.appendChild(req);
        }
        var input = document.createElement("input");
        input.type = field.type || "text";
        input.name = field.name;
        input.autocomplete = "off";
        input.className = "w-full h-9 rounded-lg border border-[#e4e4e7] bg-[#fafafa] px-3 text-xs text-zinc-900 outline-none focus:border-zinc-900 focus:bg-white transition-colors";
        input.placeholder = field.placeholder || "";
        if (field.pattern) input.pattern = field.pattern;
        if (Number(field.maxLength) > 0) input.maxLength = Number(field.maxLength);
        input.setAttribute("data-fulfill-field", field.name);
        if (field.required !== false) input.required = true;
        input.addEventListener("input", syncFulfillment);
        input.addEventListener("change", syncFulfillment);
        label.appendChild(caption);
        label.appendChild(input);
        el.fulfillFields.appendChild(label);
      });
      syncFulfillment();
    }

    function buildSpecs(item) {
      activeSpec = null;
      if (!el.specs || !el.specsWrap) return;
      el.specs.innerHTML = "";
      if (!item.specs || !item.specs.length) {
        el.specsWrap.classList.add("hidden");
        return;
      }
      el.specsWrap.classList.remove("hidden");

      var card = document.querySelector('[data-gear-id="' + item.id + '"]');
      var start = card ? parseInt(card.getAttribute("data-selected-spec") || "0", 10) : 0;
      if (isNaN(start) || start < 0 || start >= item.specs.length) start = 0;

      var hidePrice = item.category === "gear";
      item.specs.forEach(function (spec, i) {
        var row = document.createElement("button");
        row.type = "button";
        row.className = "spec-row w-full flex items-baseline justify-between gap-2 px-3 py-2 text-left text-xs text-zinc-600 hover:bg-zinc-50";
        row.innerHTML = '<span>' + spec.label + '</span>' + (hidePrice ? "" : '<span class="font-semibold text-zinc-900">' + spec.priceText + "</span>");
        row.addEventListener("click", function () { selectSpec(spec, row); });
        el.specs.appendChild(row);
        if (i === start) selectSpec(spec, row);
      });
    }

    function openGear(id) {
      var item = byId.get(id);
      if (!item) return;
      active = item;
      var canUsdtDirect = item.category === "digital" && !item.downloadUrl && item.specs && item.specs.length && !!(usdtDirectConfig && usdtDirectConfig.enabled);
      var rnDetail = isGearPage() && item.category === "gear";
      var searchOnAmazon = rnDetail;
      modal.classList.toggle("ab-lightbox", item.category === "gear" && !rnDetail);
      modal.classList.toggle("ab-rn-detail", rnDetail);
      if (el.author) {
        el.author.classList.toggle("hidden", !rnDetail);
        el.author.classList.toggle("flex", rnDetail);
      }
      if (el.category) el.category.classList.toggle("hidden", rnDetail);
      if (el.save) {
        if (rnDetail) el.save.setAttribute("data-gear-save", item.id);
        else el.save.removeAttribute("data-gear-save");
      }
      if (el.tags) {
        if (rnDetail && item.tags && item.tags.length) {
          el.tags.innerHTML = item.tags.map(function (tag) {
            var clean = String(tag || "").trim().replace(/\s+/g, "");
            return clean ? '<span class="rn-detail-tag">#' + escapeHtml(clean) + "</span>" : "";
          }).join("");
          el.tags.classList.toggle("hidden", !el.tags.innerHTML);
        } else {
          el.tags.innerHTML = "";
          el.tags.classList.add("hidden");
        }
      }
      if (el.specsLabel) el.specsLabel.textContent = rnDetail ? "Options" : "Specs & prices";
      startGallery(item);
      el.image.alt = item.alt;
      el.category.textContent = labels[item.category] || item.category;
      el.title.textContent = item.name;
      el.price.textContent = item.price || "Price on request";
      if (el.priceRow) el.priceRow.style.display = item.category === "gear" ? "none" : "";
      if (el.updated) {
        el.updated.textContent = "Updated: " + (item.updated || siteMeta.pricesUpdated || "");
      }
      el.quote.innerHTML = '<span>Online Chat</span><span aria-hidden="true">&rarr;</span>';
      if (el.quote) el.quote.classList.toggle("hidden", searchOnAmazon);
      if (el.amazon) {
        if (searchOnAmazon) {
          el.amazon.href = amazonSearchUrl(item);
          el.amazon.setAttribute("aria-label", "Search Amazon for " + item.name + " (opens in a new tab)");
          el.amazon.classList.remove("hidden");
        } else {
          el.amazon.classList.add("hidden");
        }
      }
      if (el.usdtDirect) {
        el.usdtDirect.classList.toggle("hidden", !canUsdtDirect);
      }
      buildSpecs(item);
      renderFulfillment(item);
      if (el.specs) el.specs.classList.toggle("ab-specs-expanded", item.category === "digital");
      if (el.email) el.email.classList.toggle("hidden", !!item.downloadUrl);
      if (item.downloadUrl) {
        el.note.textContent = "A free pack of Delta Force fan-art wallpapers. Download the ZIP and use it on any screen.";
        el.quote.innerHTML = '<span>Download the pack</span><span aria-hidden="true">&darr;</span>';
      } else if (item.category === "gear" && item.desc) {
        if (item.paragraphs && item.paragraphs.length) {
          el.note.innerHTML = item.paragraphs.map(function (p) {
            return '<span class="block mt-2">' + p + "</span>";
          }).join("");
        } else {
          el.note.textContent = item.desc;
        }
      } else {
        el.note.textContent = "Reference price only. Contact us in chat to confirm availability and the final total.";
      }
      if (item.detailUrl) {
        el.detail.href = item.detailUrl;
        el.detail.textContent = item.detailLabel || "Open the detail page";
        el.detail.classList.remove("hidden");
      } else {
        el.detail.classList.add("hidden");
      }
      syncGearSaveButtons();
      modal.classList.remove("hidden");
      modal.classList.add("flex");
      document.body.style.overflow = "hidden";
      try {
        window.history.replaceState({}, document.title, window.location.pathname + "?item=" + encodeURIComponent(id));
      } catch (e) {}
    }

    function closeGear() {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      document.body.style.overflow = "";
      active = null;
      if (window.location.search.indexOf("item=") !== -1) {
        try {
          window.history.replaceState({}, document.title, window.location.pathname);
        } catch (e) {}
      }
    }

    document.addEventListener("click", function (event) {
      var opener = event.target.closest ? event.target.closest("[data-open-gear]") : null;
      if (opener) {
        var openerId = opener.getAttribute("data-open-gear");
        var openerItem = byId.get(openerId);
        if (openerItem && openerItem.cardOpensDetail && openerItem.detailUrl) {
          window.location.href = openerItem.detailUrl;
          return;
        }
        openGear(openerId);
        return;
      }
      if (event.target.closest && event.target.closest("#closeGearBtn")) {
        closeGear();
      }
    });

    document.addEventListener("keydown", function (event) {
      var opener = event.target.closest ? event.target.closest("[data-open-gear][role='button']") : null;
      if (opener && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        var openerId = opener.getAttribute("data-open-gear");
        var openerItem = byId.get(openerId);
        if (openerItem && openerItem.cardOpensDetail && openerItem.detailUrl) {
          window.location.href = openerItem.detailUrl;
          return;
        }
        openGear(openerId);
        return;
      }
      if (!modal.classList.contains("hidden")) {
        if (event.key === "ArrowRight") { stepImage(1); return; }
        if (event.key === "ArrowLeft") { stepImage(-1); return; }
      }
      if (event.key === "Escape" && !modal.classList.contains("hidden")) closeGear();
    });

    modal.addEventListener("click", function (event) {
      if (event.target === modal) closeGear();
    });

    if (el.prev) el.prev.addEventListener("click", function () { stepImage(-1); });
    if (el.next) el.next.addEventListener("click", function () { stepImage(1); });
    el.image.addEventListener("click", function () { stepImage(1); });

    el.quote.addEventListener("click", function () {
      if (!active) return;
      if (active.downloadUrl) {
        var link = document.createElement("a");
        link.href = active.downloadUrl;
        link.download = "";
        document.body.appendChild(link);
        link.click();
        link.remove();
        return;
      }
      chat(quoteMessage(active, activeSpec));
    });

    if (el.usdtDirect) {
      el.usdtDirect.addEventListener("click", function () {
        if (!active || active.downloadUrl || el.usdtDirect.disabled) return;
        createDirectOrder(active, activeSpec, el.usdtDirect, currentFulfillmentValues());
      });
    }

    if (el.email) {
      el.email.addEventListener("click", function () {
        if (!active) return;
        if (active.downloadUrl) return;
        var name = activeSpec ? activeSpec.name : (active.quoteName || active.name);
        var price = active.category === "gear" ? "" : (activeSpec ? activeSpec.priceText : (active.price || "Price on request"));
        var category = labels[active.category] || active.category;
        var link = window.location.origin + window.location.pathname + "?item=" + encodeURIComponent(active.id);
        closeGear();
        if (typeof window.abOpenMailInquiry === "function") {
          window.abOpenMailInquiry({ name: name, price: price, category: category, link: link }, false);
        }
      });
    }

    var initial = new URLSearchParams(window.location.search).get("item");
    if (initial && byId.has(initial)) {
      var initialItem = byId.get(initial);
      if (initialItem.cardOpensDetail && initialItem.detailUrl) {
        window.location.replace(initialItem.detailUrl);
      } else {
        openGear(initial);
      }
    }
  }

  document.addEventListener("click", function (event) {
    var saveBtn = event.target.closest ? event.target.closest("[data-gear-save]") : null;
    if (!saveBtn) return;
    var id = saveBtn.getAttribute("data-gear-save");
    if (!id) return;
    event.preventDefault();
    event.stopPropagation();
    toggleGearSaved(id);
  });

  (function bindGearNoteFilters() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-rn-filter]"));
    if (!tabs.length) return;
    var cards = Array.prototype.slice.call(document.querySelectorAll(".rn-card"));
    function applyFilter(filter) {
      tabs.forEach(function (tab) {
        var on = tab.getAttribute("data-rn-filter") === filter;
        tab.classList.toggle("is-active", on);
        tab.setAttribute("aria-pressed", on ? "true" : "false");
      });
      cards.forEach(function (card) {
        var kind = card.getAttribute("data-rn-kind");
        card.hidden = !(filter === "all" || kind === filter);
      });
    }
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        applyFilter(tab.getAttribute("data-rn-filter") || "all");
      });
    });
  })();

  syncGearSaveButtons();
})();
