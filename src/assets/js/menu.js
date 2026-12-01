/* Header navigation: the slide-in drawer that carries the menu links on
   small screens (the categories sit at the same level as News, no submenu). */
(function () {
  "use strict";

  var drawer = document.getElementById("navDrawer");
  var drawerBtn = document.getElementById("navDrawerBtn");
  var drawerClose = document.getElementById("navDrawerClose");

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
    if (drawer && drawer.classList.contains("is-open")) setDrawerOpen(false);
  });
})();
