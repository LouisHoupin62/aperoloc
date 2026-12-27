/* Apéro'Loc — script unique (loader, menu, bande, révélations) */
(function () {
  "use strict";

  /* ---------- Écran de chargement : le logo se remplit de couleur ---------- */
  var jar = document.getElementById("pa-jar");
  if (jar && !jar.dataset.go) {
    jar.dataset.go = "1";
    var p = 6, t0 = Date.now(), fin = false;
    function set(v) { jar.style.setProperty("--p", v + "%"); }
    function done() {
      if (fin) return; fin = true;
      clearInterval(iv); set(100);
      setTimeout(function () {
        jar.classList.add("pa-jar--hide");
        setTimeout(function () { if (jar && jar.remove) jar.remove(); }, 520);
      }, 260);
    }
    var iv = setInterval(function () {
      var cible = Math.min(100, 8 + ((Date.now() - t0) / 2200) * 92);
      p += (cible - p) * 0.25;
      set(Math.round(p));
      if (p > 99 || Date.now() - t0 > 3200) done();
    }, 60);
    setTimeout(done, 3400); /* sécurité : le voile part toujours */
  }

  /* ---------- Menu mobile ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") { nav.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); }
    });
  }

  /* ---------- Bande défilante : duplication pour boucle continue ---------- */
  var track = document.getElementById("band-track");
  if (track) {
    var clone = track.cloneNode(true);
    clone.removeAttribute("id");
    while (clone.firstChild) track.appendChild(clone.firstChild);
  }

  /* ---------- Révélations au scroll ---------- */
  var els = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-visible"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  } else {
    els.forEach(function (el) { el.classList.add("is-visible"); });
  }
})();
