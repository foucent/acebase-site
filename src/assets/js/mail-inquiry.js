/* Email inquiry flow for card / quick-view "Inquire" buttons.
   Opens a small confirmation panel with prefilled recipient, subject and body,
   and triggers the user's mail client via mailto:. */
(function () {
  "use strict";

  var modal = document.getElementById("abMailModal");
  if (!modal) return;

  var itemEl = document.getElementById("abMailItem");
  var toEl = document.getElementById("abMailTo");
  var subjectEl = document.getElementById("abMailSubject");
  var bodyEl = document.getElementById("abMailBody");
  var statusEl = document.getElementById("abMailStatus");
  var openBtn = modal.querySelector("[data-mail-open]");
  var state = { to: "", subject: "", body: "", mailto: "" };

  function siteEmail() {
    try {
      var metaEl = document.getElementById("site-meta");
      var meta = metaEl ? JSON.parse(metaEl.textContent) : {};
      if (meta && meta.contactEmail) return meta.contactEmail;
    } catch (err) {}
    return "support@acebase.cc";
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  function buildEmail(data) {
    var to = siteEmail();
    var name = (data.name || "this item").trim();
    var subject = "AceBase inquiry — " + name;
    var lines = [
      "Hello AceBase,",
      "",
      "I'd like to inquire about this item:",
      "",
      "Item: " + name
    ];
    if (data.category) lines.push("Category: " + data.category);
    if (data.price) lines.push("Reference price: " + data.price);
    if (data.link) lines.push("Link: " + data.link);
    lines.push(
      "",
      "Please share availability, the final total, and next steps.",
      "",
      "Thank you."
    );
    return { to: to, subject: subject, body: lines.join("\n") };
  }

  function updatePanel(data) {
    var built = buildEmail(data || {});
    state.to = built.to;
    state.subject = built.subject;
    state.body = built.body;
    state.mailto = "mailto:" + state.to + "?subject=" + encodeURIComponent(state.subject) + "&body=" + encodeURIComponent(state.body);

    itemEl.textContent = data && data.name ? data.name + (data.price ? " · " + data.price : "") : "";
    toEl.textContent = state.to;
    subjectEl.textContent = state.subject;
    bodyEl.textContent = state.body;
    if (openBtn) openBtn.setAttribute("data-mailto", state.mailto);
    if (statusEl) statusEl.textContent = "";
  }

  function triggerMailto() {
    if (!state.mailto) return;
    var link = document.createElement("a");
    link.href = state.mailto;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    if (statusEl) statusEl.textContent = "Opening your mail app… If nothing happens, copy the email details and send them manually.";
  }

  function openPanel(data, trigger) {
    updatePanel(data || {});
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    document.body.style.overflow = "hidden";
    if (statusEl) statusEl.textContent = "Review the email below, then click Open Mail App or copy it.";
    if (trigger === true) triggerMailto();
  }

  function closePanel() {
    modal.classList.add("hidden");
    modal.classList.remove("flex");
    document.body.style.overflow = "";
  }

  window.abOpenMailInquiry = openPanel;

  modal.addEventListener("click", function (event) {
    if (event.target === modal || event.target.closest("[data-mail-close]")) {
      closePanel();
      return;
    }
    var copyBtn = event.target.closest("[data-mail-copy]");
    if (copyBtn) {
      var field = copyBtn.getAttribute("data-mail-copy");
      var value = field === "to" ? state.to : field === "subject" ? state.subject : state.body;
      copyText(value).then(function () {
        statusEl.textContent = "Copied " + field + ".";
      }).catch(function () {
        statusEl.textContent = "Could not copy automatically — select the text and copy it.";
      });
      return;
    }
    if (event.target.closest("[data-mail-copy-all]")) {
      var all = "To: " + state.to + "\nSubject: " + state.subject + "\n\n" + state.body;
      copyText(all).then(function () {
        statusEl.textContent = "Copied recipient, subject and body.";
      }).catch(function () {
        statusEl.textContent = "Could not copy automatically — select the text and copy it.";
      });
      return;
    }
    if (event.target.closest("[data-mail-open]")) {
      triggerMailto();
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !modal.classList.contains("hidden")) {
      event.preventDefault();
      closePanel();
    }
  });

  document.addEventListener("click", function (event) {
    var btn = event.target.closest ? event.target.closest(".ab-mail-inquire") : null;
    if (!btn) return;
    event.preventDefault();
    event.stopPropagation();
    var anchor = btn.getAttribute("data-id");
    var base = window.location.href.split("#")[0];
    var link = btn.getAttribute("data-link") || (anchor && base.indexOf("?item=") === -1 ? base + "#" + anchor : base);
    openPanel({
      name: btn.getAttribute("data-name") || "",
      price: btn.getAttribute("data-hide-price") === "1" ? "" : (btn.getAttribute("data-price-text") || ""),
      category: btn.getAttribute("data-category") || "",
      link: link
    }, false);
  });
})();
