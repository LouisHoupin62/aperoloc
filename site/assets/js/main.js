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

  /* ---------- Formulaire de devis (comme la box : envoi plateforme, secours mailto) ---------- */
  var form = document.getElementById("devisform");
  if (form && !form.dataset.go) {
    form.dataset.go = "1";
    var unite = document.getElementById("bloc-unite");
    if (unite) form.addEventListener("change", function () {
      var r = form.querySelector("input[name=formule]:checked");
      if (r) unite.style.display = r.value === "alacarte" ? "" : "none";
    });
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var d = {};
      new URLSearchParams(new FormData(form)).forEach(function (v, k) { d[k] = v; });
      if (!d.first1 || !d.last1 || (!d.phone && !d.email)) {
        alert(form.dataset.lang === "en"
          ? "Please fill in first name, last name and phone (or email)."
          : "Merci d'indiquer prénom, nom et téléphone (ou e-mail).");
        return;
      }
      var btn = form.querySelector("button[type=submit]");
      btn.disabled = true;
      var ok = function () {
        form.innerHTML = '<div class="devis-ok"><div class="tick">✓</div>' +
          (form.dataset.lang === "en"
            ? "<p><b>Thank you!</b></p><p>Your request is on its way — we'll get back to you personally very soon, usually within 24h.</p>"
            : "<p><b>Merci !</b></p><p>Votre demande est bien partie — on vous répond personnellement très vite, en général sous 24&nbsp;h.</p>") +
          '<p class="mut" style="margin-top:.8rem;font-size:.85rem">' +
          (form.dataset.lang === "en" ? "Event coming up soon? A WhatsApp goes even faster." : "Votre événement est proche ? Un WhatsApp va encore plus vite.") +
          ' <a href="https://wa.me/33771106710">WhatsApp</a></p></div>';
      };
      var mailtoFallback = function () {
        var sujet = form.dataset.lang === "en" ? "Quote request" : "Demande de devis Apéro'Loc";
        var corps = Object.keys(d).filter(function (k) { return ["first1", "last1", "phone", "email", "date", "lieu", "convives", "message", "formule", "nb_md", "nb_font", "housse", "want_md", "want_font", "want_punch", "autre"].indexOf(k) >= 0; })
          .map(function (k) { return k + " : " + d[k]; }).join("\n");
        window.location.href = "mailto:contact@aperoloc.fr?subject=" + encodeURIComponent(sujet) + "&body=" + encodeURIComponent(corps);
        ok();
      };
      fetch("https://gerer.aperoloc.fr/devis", {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: new URLSearchParams(d).toString()
      }).then(ok).catch(mailtoFallback);
    });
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
