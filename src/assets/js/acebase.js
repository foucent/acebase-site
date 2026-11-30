/* AceBase — shelf search/filter and product quick view.
 *
 * Card quote buttons are handled by sourcing.js (class .ab-request). This file
 * covers the interactions the lookbook frame adds: the masonry filter, the
 * search field, and the quick-view modal.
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
    window.$crisp.push(["set", "message:text", message]);
    window.$crisp.push(["do", "chat:open"]);
  }

  function money(price) {
    var n = parseFloat(price);
    if (isNaN(n)) return "";
    return "$" + (Math.round(n * 100) / 100).toFixed(n % 1 ? 2 : 0);
  }

  function quoteMessage(item, spec) {
    var line = spec
      ? spec.name + " — " + spec.priceText + " each"
      : item.quoteName + (item.quotePrice ? " — " + money(item.quotePrice) + " each" : "");
    if (item.category === "itx") {
      return "Hello, I'd like to ask about this build:\n\n" + line +
        "\n\nPlease tell me the parts, the price and how I can order it.";
    }
    if (item.category === "mousepad") {
      return "Hello, I'd like to ask about this mousepad line:\n\n" + line +
        "\n\nPlease tell me the price and how I can order it.";
    }
    if (item.category === "topup") {
      return "Hello, I'd like the channel coupons for:\n\n" + line +
        "\n\nPlease reply in the chat with which channel it is bought on, and any coupons that apply.";
    }
    return "Hello, I'd like a quote to buy this for me — from the brand supplier first, otherwise Pinduoduo, JD or Taobao:\n\n" +
      line + "\n\nPlease reply with the price and how I get it.";
  }

  /* ---------- shelf: search + category filter ---------- */

  var grid = document.getElementById("gear-grid");
  var pills = document.getElementById("gear-pills");
  var searchForm = document.getElementById("gear-search-form");
  var searchInput = document.getElementById("gear-search");
  var countEl = document.getElementById("gear-count");
  var emptyEl = document.getElementById("gear-empty");

  if (grid && pills) {
    var cards = Array.prototype.slice.call(grid.querySelectorAll("[data-gear-id]"));
    var buttons = Array.prototype.slice.call(pills.querySelectorAll(".filter-btn[data-category]"));
    var category = "all";
    var terms = [];

    function apply() {
      var shown = 0;
      cards.forEach(function (card) {
        var inCategory = category === "all" || card.getAttribute("data-category") === category;
        var hay = (card.getAttribute("data-search") || "").toLowerCase();
        var matches = terms.every(function (term) { return hay.indexOf(term) !== -1; });
        var show = inCategory && matches;
        card.hidden = !show;
        if (show) shown += 1;
      });
      if (countEl) countEl.textContent = String(shown);
      if (emptyEl) emptyEl.hidden = shown !== 0;
      buttons.forEach(function (button) {
        var on = button.getAttribute("data-category") === category;
        button.classList.toggle("is-active", on);
        button.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        category = button.getAttribute("data-category") || "all";
        apply();
      });
    });

    if (searchForm) {
      searchForm.addEventListener("submit", function (event) {
        event.preventDefault();
        terms = (searchInput && searchInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean)) || [];
        apply();
      });
    }
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        terms = searchInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        apply();
      });
    }

    apply();
  }

  /* A spec row on a card chooses the line the quote button sends. */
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

      var button = card.querySelector(".ab-request");
      if (button) {
        button.setAttribute("data-name", row.getAttribute("data-spec-name") || "");
        button.setAttribute("data-price", row.getAttribute("data-spec-price") || "");
        var visible = button.querySelector("span");
        button.setAttribute("aria-label", (visible ? visible.textContent : "Order") + " — " + row.getAttribute("data-spec-name"));
      }
      card.setAttribute("data-selected-spec", row.getAttribute("data-spec-index") || "0");
    });
  }

  /* ---------- quick view ---------- */

  var modal = document.getElementById("gearModal");
  if (modal) {
    var el = {
      image: document.getElementById("gmImage"),
      category: document.getElementById("gmCategory"),
      title: document.getElementById("gmTitle"),
      quote: document.getElementById("gmQuote"),
      note: document.getElementById("gmNote"),
      detail: document.getElementById("gmDetail"),
      priceRow: document.getElementById("gmPriceRow"),
      price: document.getElementById("gmPrice"),
      buy: document.getElementById("gmBuy"),
      specsWrap: document.getElementById("gmSpecsWrap"),
      specs: document.getElementById("gmSpecs"),
      prev: document.getElementById("gmPrev"),
      next: document.getElementById("gmNext"),
      counter: document.getElementById("gmCounter")
    };
    var active = null;
    var labels = {
      mouse: "Mice", keyboard: "Keyboards", mousepad: "Mousepads",
      monitor: "Monitors", headset: "Headsets", chair: "Chairs",
      topup: "Top-ups", cdkeys: "CDKeys", giftcards: "Gift-cards",
      wallpapers: "Wallpapers", itx: "ITX"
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

      item.specs.forEach(function (spec, i) {
        var row = document.createElement("button");
        row.type = "button";
        row.className = "spec-row w-full flex items-baseline justify-between gap-2 px-3 py-2 text-left text-xs text-zinc-600 hover:bg-zinc-50";
        row.innerHTML = '<span>' + spec.label + '</span><span class="font-semibold text-zinc-900">' + spec.priceText + "</span>";
        row.addEventListener("click", function () { selectSpec(spec, row); });
        el.specs.appendChild(row);
        if (i === start) selectSpec(spec, row);
      });
    }

    function openGear(id) {
      var item = byId.get(id);
      if (!item) return;
      active = item;
      startGallery(item);
      el.image.alt = item.alt;
      el.category.textContent = labels[item.category] || item.category;
      el.title.textContent = item.name;
      /* priceCents marks an item that is sold directly, so it shows a price and
         a "Buy now" button; everything else keeps the chat-quote flow. */
      var purchasable = typeof item.priceCents === "number";
      if (el.priceRow) {
        el.priceRow.classList.toggle("hidden", !purchasable);
        el.priceRow.classList.toggle("flex", purchasable);
      }
      if (el.price) el.price.textContent = item.price || "Price on request";
      if (el.buy) el.buy.classList.toggle("hidden", !purchasable);
      if (el.buy) el.buy.classList.toggle("inline-flex", purchasable);
      if (el.quote) el.quote.classList.toggle("is-quiet", purchasable);
      buildSpecs(item);
      if (item.downloadUrl) {
        el.note.textContent = "A free pack of Delta Force fan-art wallpapers. Download the ZIP and use it on any screen.";
        el.quote.innerHTML = '<span>Download the pack</span><span aria-hidden="true">&darr;</span>';
      } else if (item.category === "itx" && item.desc) {
        el.note.textContent = item.desc;
        el.quote.innerHTML = '<span>Ask about this build</span><span aria-hidden="true">&rarr;</span>';
      } else if (item.category === "mousepad" && item.desc) {
        if (item.paragraphs && item.paragraphs.length) {
          el.note.innerHTML = item.paragraphs.map(function (p) {
            return '<span class="block mt-2">' + p + "</span>";
          }).join("");
        } else {
          el.note.textContent = item.desc;
        }
        el.quote.innerHTML = '<span>Ask about this line</span><span aria-hidden="true">&rarr;</span>';
      } else {
        el.note.textContent = "We check the channel and the price, then confirm the total in chat before you pay.";
        el.quote.innerHTML = '<span>Get this price in chat</span><span aria-hidden="true">&rarr;</span>';
      }
      if (item.detailUrl) {
        el.detail.href = item.detailUrl;
        el.detail.classList.remove("hidden");
      } else {
        el.detail.classList.add("hidden");
      }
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
        openGear(opener.getAttribute("data-open-gear"));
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
        openGear(opener.getAttribute("data-open-gear"));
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

    /* "Buy now" hands the item to paypal-checkout.js, which owns the checkout
       modal. The quick view closes first so the two dialogs never stack. */
    if (el.buy) {
      el.buy.addEventListener("click", function () {
        if (!active || typeof active.priceCents !== "number") return;
        var id = active.id;
        closeGear();
        document.dispatchEvent(new CustomEvent("ab:buy", { detail: { id: id } }));
      });
    }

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

    var initial = new URLSearchParams(window.location.search).get("item");
    if (initial && byId.has(initial)) openGear(initial);
  }
})();
