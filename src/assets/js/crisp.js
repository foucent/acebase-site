/**
 * Crisp live chat bootstrap.
 *
 * Exposes window.abOpenCrisp(prefill) for the rest of the site, turns any
 * <a|button class="ab-crisp-open" data-crisp-msg="..."> into a chat opener,
 * and shows an accessible fallback panel with the prepared message when the
 * Crisp SDK has not loaded or cannot be reached.
 */
(function () {
  window.$crisp = window.$crisp || [];
  window.CRISP_WEBSITE_ID = "7e271486-98c1-4394-a6be-b323024b43cb";

  var fallbackTimer = null;
  var sdkFailed = false;
  var chatOpenedOnce = false;

  function isCrispReady() {
    return !!(window.$crisp && typeof window.$crisp.is === "function");
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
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

  function hideFallback() {
    var panel = document.getElementById("ab-crisp-fallback");
    if (panel) panel.remove();
  }

  function showFallback(message) {
    if (!document.body) return;
    var existing = document.getElementById("ab-crisp-fallback");
    if (existing) existing.remove();

    var wrap = document.createElement("div");
    wrap.id = "ab-crisp-fallback";
    wrap.className = "ab-chat-fallback";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-labelledby", "ab-chat-fallback-title");
    wrap.innerHTML =
      '<div class="ab-chat-fallback__panel">' +
        '<button type="button" class="ab-chat-fallback__close" data-chat-fallback-close aria-label="Close">&times;</button>' +
        '<p class="ab-chat-fallback__eyebrow">Proxy request</p>' +
        '<h2 id="ab-chat-fallback-title" class="ab-chat-fallback__title">Chat is taking a moment to load</h2>' +
        '<p class="ab-chat-fallback__text">Live chat is not available right now. Your request is ready below — copy it and try again in a moment, or retry opening chat.</p>' +
        '<pre class="ab-chat-fallback__message" tabindex="0">' + esc(message || "Hello, I'd like help with a proxy purchase.") + "</pre>" +
        '<div class="ab-chat-fallback__actions">' +
          '<button type="button" class="ab-chat-fallback__primary" data-chat-fallback-retry>Try chat again</button>' +
          '<button type="button" class="ab-chat-fallback__secondary" data-chat-fallback-copy>Copy message</button>' +
        "</div>" +
        '<p class="ab-chat-fallback__status" role="status" aria-live="polite"></p>' +
      "</div>";
    document.body.appendChild(wrap);

    var status = wrap.querySelector(".ab-chat-fallback__status");
    var copyBtn = wrap.querySelector("[data-chat-fallback-copy]");
    var retryBtn = wrap.querySelector("[data-chat-fallback-retry]");
    var closeBtn = wrap.querySelector("[data-chat-fallback-close]");

    function close() {
      wrap.remove();
      document.removeEventListener("keydown", onKey);
    }

    function onKey(e) {
      if (e.key === "Escape") close();
    }

    document.addEventListener("keydown", onKey);
    closeBtn.addEventListener("click", close);
    wrap.addEventListener("click", function (e) {
      if (e.target === wrap) close();
    });
    copyBtn.addEventListener("click", function () {
      copyText(message || "").then(function () {
        status.textContent = "Message copied.";
      }).catch(function () {
        status.textContent = "Could not copy automatically — select the text above and copy it.";
      });
    });
    retryBtn.addEventListener("click", function () {
      close();
      openCrisp(message || "");
    });
    retryBtn.focus();
  }

  function openCrisp(prefill) {
    var msg = (prefill || "").trim();
    window.$crisp = window.$crisp || [];
    if (msg) {
      window.$crisp.push(["set", "message:text", [msg]]);
    }
    window.$crisp.push(["do", "chat:open"]);

    if (isCrispReady() && !sdkFailed) {
      hideFallback();
      return;
    }

    clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(function () {
      if (!chatOpenedOnce && (!isCrispReady() || sdkFailed)) showFallback(msg);
    }, 1800);
  }

  window.abOpenCrisp = openCrisp;

  document.addEventListener(
    "click",
    function (e) {
      var el = e.target && e.target.closest
        ? e.target.closest("a.ab-crisp-open, button.ab-crisp-open")
        : null;
      if (!el) return;
      e.preventDefault();
      openCrisp(el.getAttribute("data-crisp-msg") || "");
    },
    true
  );

  function ensureCloseButton() {
    var btn = document.getElementById("ab-crisp-close");
    if (btn) return btn;

    btn = document.createElement("button");
    btn.id = "ab-crisp-close";
    btn.type = "button";
    btn.className = "ab-crisp-close";
    btn.setAttribute("aria-label", "Close chat");
    btn.setAttribute("title", "Close chat");
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
      '<path fill="currentColor" d="M18.3 5.7a1 1 0 0 0-1.4 0L12 10.6 7.1 5.7a1 1 0 0 0-1.4 1.4L10.6 12l-4.9 4.9a1 1 0 1 0 1.4 1.4L12 13.4l4.9 4.9a1 1 0 0 0 1.4-1.4L13.4 12l4.9-4.9a1 1 0 0 0 0-1.4z"/>' +
      "</svg>";
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      window.$crisp.push(["do", "chat:close"]);
    });
    document.body.appendChild(btn);
    return btn;
  }

  function setCloseVisible(on) {
    var btn = ensureCloseButton();
    btn.classList.toggle("is-visible", !!on);
    btn.setAttribute("aria-hidden", on ? "false" : "true");
  }

  window.$crisp.push(["on", "chat:opened", function () {
    chatOpenedOnce = true;
    hideFallback();
    setCloseVisible(true);
  }]);
  window.$crisp.push(["on", "chat:closed", function () {
    setCloseVisible(false);
  }]);

  if (document.getElementById("ab-crisp-sdk")) return;

  var s = document.createElement("script");
  s.id = "ab-crisp-sdk";
  s.src = "https://client.crisp.chat/l.js";
  s.async = true;
  s.onerror = function () {
    sdkFailed = true;
  };
  document.head.appendChild(s);
})();
