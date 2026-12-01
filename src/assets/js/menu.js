/* Header navigation: the Shop dropdown on desktop and the slide-in drawer
   that carries the same links plus the category list on small screens. */
(function () {
  "use strict";

  var menu = document.getElementById("shopMenu");
  var menuBtn = document.getElementById("shopMenuBtn");
  var drawer = document.getElementById("navDrawer");
  var drawerBtn = document.getElementById("navDrawerBtn");
  var drawerClose = document.getElementById("navDrawerClose");

  /* ---------- shop dropdown ---------- */

  function setMenuOpen(open) {
    if (!menu || !menuBtn) return;
    menu.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  if (menuBtn) {
    menuBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      setMenuOpen(!menu.classList.contains("is-open"));
    });
  }

  document.addEventListener("click", function (event) {
    if (menu && menu.classList.contains("is-open") && !menu.contains(event.target)) {
      setMenuOpen(false);
    }
  });

  /* ---------- mobile drawer ---------- */

  function setDrawerOpen(open) {
    if (!drawer || !drawerBtn) return;
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", open ? "false" : "true");
    drawerBtn.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.style.overflow = open ? "hidden" : "";
    if (open) {
      var first = drawer.querySelector("a");
      if (first && first.focus) first.focus({ preventScroll: true });
    } else if (drawerBtn.focus) {
      drawerBtn.focus({ preventScroll: true });
    }
  }

  if (drawerBtn) {
    drawerBtn.addEventListener("click", function () { setDrawerOpen(true); });
  }
  if (drawerClose) {
    drawerClose.addEventListener("click", function () { setDrawerOpen(false); });
  }

  if (drawer) {
    drawer.addEventListener("click", function (event) {
      if (!event.target.closest) return;
      if (event.target.closest(".ab-drawer__backdrop")) {
        setDrawerOpen(false);
      } else if (event.target.closest(".ab-drawer__link")) {
        /* Let the link navigate, but unlock the page on the way out. */
        setDrawerOpen(false);
      }
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (drawer && drawer.classList.contains("is-open")) {
      setDrawerOpen(false);
      return;
    }
    if (menu && menu.classList.contains("is-open")) {
      setMenuOpen(false);
      if (menuBtn) menuBtn.focus();
    }
  });
})();
