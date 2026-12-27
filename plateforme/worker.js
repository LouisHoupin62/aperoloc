/* Apéro'Loc — plateforme de gestion (gerer.aperoloc.fr)
   Workers + D1. Schéma : schema.sql. Styles : palette du site. */

const encoder = new TextEncoder();

/* ---------- utilitaires ---------- */
function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function money(v) {
  return (Number(v) || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}
function today() { return new Date().toISOString().slice(0, 10); }
function fdate(s) {
  if (!s) return "—";
  const d = String(s).slice(0, 10).split("-");
  return d.length === 3 ? `${d[2]}/${d[1]}/${d[0]}` : s;
}
function tok(bytes = 16) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return [...a].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function sha(text) {
  const d = await crypto.subtle.digest("SHA-256", encoder.encode(text));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function pbkdf2(pass, saltHex) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(pass), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(saltHex), iterations: 100000, hash: "SHA-256" },
    key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function hashPass(pass) { const salt = tok(8); return salt + ":" + await pbkdf2(pass, salt); }
async function checkPass(pass, stored) {
  const [salt, h] = String(stored || "").split(":");
  if (!salt || !h) return false;
  return (await pbkdf2(pass, salt)) === h;
}
async function sign(payload, secret) {
  const k = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, encoder.encode(payload));
  return btoa(String.fromCharCode(...new Uint8Array(s)));
}
function cookieVal(req, name) {
  const c = req.headers.get("Cookie") || "";
  for (const part of c.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}
async function makeSession(userId, secret) {
  const payload = JSON.stringify({ u: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 });
  const p = btoa(unescape(encodeURIComponent(payload)));
  return p + "." + await sign(p, secret);
}
async function readSession(req, env) {
  const v = cookieVal(req, "apa_sess");
  if (!v) return null;
  const [p, s] = v.split(".");
  if (!p || !s || s !== await sign(p, env.SESSION_SECRET)) return null;
  try {
    const j = JSON.parse(decodeURIComponent(escape(atob(p))));
    if (j.exp < Date.now()) return null;
    return j.u;
  } catch { return null; }
}

/* ---------- HTML de base ---------- */
const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:"Segoe UI",system-ui,Arial,sans-serif;background:linear-gradient(180deg,#faf4e7,#f6efe0 40%);color:#242c3d;line-height:1.55;min-height:100vh}
a{color:#1e2a44;text-decoration:none}
.wrap{max-width:1060px;margin:0 auto;padding:0 1rem}
.top{background:linear-gradient(100deg,#16203a,#1e2a44 55%,#2b3a5e);color:#fff;padding:.85rem 0;display:flex;align-items:center;gap:1rem;box-shadow:0 4px 18px rgba(22,32,58,.25)}
.top a{color:#fff}.top .brand{font-weight:800;font-size:1.2rem;letter-spacing:.01em}
.top .brand i{background:linear-gradient(95deg,#f7941d,#e23b2e);-webkit-background-clip:text;background-clip:text;color:transparent;font-style:normal}
.top .right{margin-left:auto;display:flex;gap:.7rem;align-items:center;font-size:.9rem}
.card{background:#fff;border:1px solid #ece3d2;border-radius:18px;box-shadow:0 10px 28px rgba(30,42,68,.07);padding:1.25rem 1.4rem;margin:1rem 0}
h1{font-size:1.4rem;color:#1e2a44;margin:.3rem 0 .9rem;display:inline-block;border-bottom:3px solid;border-image:linear-gradient(95deg,#f7941d,#e23b2e) 1;border-radius:0;padding-bottom:.15rem}
h2{font-size:1.02rem;color:#1e2a44;margin:.7rem 0 .5rem}
table{width:100%;border-collapse:collapse;font-size:.92rem}
th{text-align:left;color:#8a7f6d;font-size:.74rem;text-transform:uppercase;letter-spacing:.06em;padding:.5rem .55rem;border-bottom:2px solid #efe6d3}
td{padding:.6rem .55rem;border-bottom:1px solid #f2ebdd;vertical-align:middle}
tbody tr:hover td,tr:hover td{background:#fbf6ea}
.btn{display:inline-block;background:linear-gradient(100deg,#1e2a44,#2b3a5e);color:#fff;border:0;border-radius:999px;padding:.55rem 1.15rem;font-weight:700;font-size:.88rem;cursor:pointer;box-shadow:0 4px 12px rgba(30,42,68,.18);transition:transform .12s}
.btn:hover{transform:translateY(-1px)}
.btn--or{background:linear-gradient(95deg,#f7941d,#e23b2e);box-shadow:0 4px 14px rgba(226,59,46,.3)}
.btn--ghost{background:#fff;color:#1e2a44;border:1.5px solid #cfc3ab;box-shadow:none}
.btn--wa{background:#25d366;box-shadow:0 4px 12px rgba(37,211,102,.35)}
.btn--sm{padding:.32rem .8rem;font-size:.8rem}
label{display:block;font-weight:600;font-size:.85rem;margin:.7rem 0 .25rem;color:#1e2a44}
input,select,textarea{width:100%;padding:.62rem .8rem;border:1.5px solid #ddd2ba;border-radius:11px;font-size:16px;background:#fff;font-family:inherit}
input:focus,select:focus,textarea:focus{outline:2px solid #f7941d;border-color:transparent}
.row{display:flex;gap:1rem;flex-wrap:wrap}.row>div{flex:1 1 220px}
.pill{display:inline-block;padding:.2rem .7rem;border-radius:999px;font-size:.74rem;font-weight:800;letter-spacing:.02em}
.st-brouillon{background:#efe7d6;color:#6b5f52}.st-envoye{background:#dbeafe;color:#1d4ed8}
.st-signe{background:#d1fae5;color:#047857}.st-acompte{background:#fef3c7;color:#b45309}
.st-paye{background:#dcfce7;color:#15803d}.st-rendu{background:#e5e7eb;color:#374151}.st-annule{background:#fee2e2;color:#b91c1c}
.tuiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:.9rem}
.tuile{background:#fff;border:1px solid #ece3d2;border-radius:16px;padding:1rem 1.1rem;box-shadow:0 8px 20px rgba(30,42,68,.06)}
.tuile b{display:block;font-size:1.65rem;background:linear-gradient(95deg,#f7941d,#e23b2e);-webkit-background-clip:text;background-clip:text;color:transparent}
.tuile span{font-size:.8rem;color:#66708a}
.alert{padding:.72rem 1rem;border-radius:12px;margin:.6rem 0;font-size:.92rem}
.alert--ok{background:#d1fae5;color:#065f46}.alert--err{background:#fee2e2;color:#991b1b}
.cases{display:flex;gap:.6rem;margin:.6rem 0}
.caze{width:46px;height:46px;border-radius:50%;border:2px dashed #b9c3d6;display:grid;place-items:center;font-weight:800;color:#b9c3d6;font-size:.9rem}
.caze.ok{border:0;background:linear-gradient(95deg,#f7941d,#e23b2e);color:#fff;box-shadow:0 4px 10px rgba(226,59,46,.3)}
.mut{color:#66708a;font-size:.85rem}
code{background:#f4ecdc;padding:.15rem .45rem;border-radius:6px;font-size:.85em}
.tab-esc{margin-top:2rem}
@media(max-width:700px){.wrap{padding:0 .6rem}.btn{box-shadow:none}}
@media print{.top,.noimp,.navtabs{display:none!important}body{background:#fff}.card{box-shadow:none;border:none;padding:0;margin:.4rem 0}h1{border:none}}
`;

function layout(titre, corps, opts = {}) {
  const raw = opts.logout || "";
  const [session, role] = raw.includes("|") ? [raw.slice(0, raw.lastIndexOf("|")), raw.slice(raw.lastIndexOf("|") + 1)] : [raw, ""];
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex"><title>${esc(titre)} — Apéro'Loc</title>
<style>${CSS}</style></head><body>
<div class="top"><div class="wrap" style="display:flex;align-items:center;gap:1rem;width:100%">
<a class="brand" href="${opts.home || (session ? "/" : "https://www.aperoloc.fr/")}"><i>Apéro'</i>Loc</a>
<span style="opacity:.6;font-size:.8rem">${esc(opts.sousTitre || (role === "admin" ? "Gestion" : "Espace client"))}</span>
<div class="right">${session ? `<span>${esc(session.split("|")[0])}</span> <a class="btn btn--sm btn--ghost" style="color:#fff;border-color:#fff" href="/mot-de-passe">Mot de passe</a> <form method="post" action="/deconnexion" style="display:inline"><button class="btn btn--sm btn--ghost" style="color:#fff;border-color:#fff">Quitter</button></form>` : ""}</div>
</div></div>
<div class="wrap">${corps}</div></body></html>`;
}

function navAdmin(active) {
  const items = [["/admin", "Tableau de bord"], ["/admin/clients", "Clients"], ["/admin/devis", "Devis"], ["/admin/reglages", "Réglages"]];
  return `<div class="card noimp" style="padding:.8rem 1rem"><div style="display:flex;gap:.6rem;flex-wrap:wrap">
${items.map(([u, l]) => `<a class="btn btn--sm ${active === u ? "" : "btn--ghost"}" href="${u}">${l}</a>`).join("")}
</div></div>`;
}

const html = (s, status = 200) => new Response(s, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
const redir = (u, cookie) => {
  const h = { Location: u };
  if (cookie) h["Set-Cookie"] = cookie;
  return new Response(null, { status: 302, headers: h });
};
const clearCookie = "apa_sess=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";

/* ---------- statuts & libellés ---------- */
const STATUTS = {
  brouillon: "Brouillon", envoye: "Envoyé", signe: "Signé",
  acompte: "Acompte reçu", paye: "Payé", rendu: "Matériel rendu", annule: "Annulé",
};
function pill(st) { return `<span class="pill st-${esc(st)}">${STATUTS[st] || esc(st)}</span>`; }

/* ---------- calculs ---------- */
function calcItems(items) {
  let t = 0;
  for (const it of items) {
    it.total = Math.round((Number(it.qty) || 0) * (Number(it.prix) || 0) * 100) / 100;
    t += it.total;
  }
  return Math.round(t * 100) / 100;
}
function acompteDe(quote, reglages) {
  const pct = Number(quote.acompte_pct ?? reglages.acompte_pct ?? 30);
  return Math.round(quote.total * pct) / 100;
}

/* ---------- textes légers pour le contrat ---------- */
const CG = [["A", 1, "Parties"], ["A", 2, "Objet — matériel loué et prestations"], ["A", 3, "Remise du matériel — lieu et horaires"], ["L", "Adresse d'utilisation : .............................................................................  (aucun changement de lieu sans accord écrit du loueur)."], ["L", "Frais de livraison : OFFERTS jusqu'à 50 km avec la L'Inoubliable (200 €). Pour les autres formules et locations à l'unité, la livraison est une option facturée 0,50 € par km, calculée aller-retour, notée au devis."], ["L", "Le locataire vérifie le matériel à la remise. Les défauts visibles doivent être signalés sur-le-champ ; passé ce contrôle, le matériel est réputé conforme, propre et en bon état."], ["L", "Lorsque le contrat inclut des boissons alcoolisées (article 9), le locataire présente à la remise une pièce d'identité officielle en cours de validité attestant de sa majorité ; à défaut, le loueur refuse la remise des boissons alcoolisées, sans remboursement."], ["L", "Le transport assuré par le locataire est placé sous sa seule responsabilité (arrimage, protection, code de la route)."], ["A", 4, "Restitution"], ["L", "Le matériel se restitue à l'heure convenue, débarrassé, trié et rangé comme à la remise, propre au-delà de l'usage normal (housses pliées). La fontaine à punch se restitue fermée, dans l'état où elle a été remise : son contenu n'est manipulé QUE par le loueur (voir articles 7 et 9)."], ["L", "Retard de restitution : une indemnité forfaitaire de prolongation de 30 € par jour entamé est due (elle rémunère l'immobilisation du matériel, sans valeur de pénalité). Au-delà de 48 heures sans nouvelle du locataire, le loueur se réserve le droit de déposer plainte pour détournement de matériel."], ["L", "Matériel sales ou non nettoyé (housses tachées de vin, fontaine renversée ou souillée de l'extérieur…) : frais de nettoyage professionnel au tarif en vigueur, retenus sur le dépôt de garantie."], ["L", "Matériel dégradé, taché de façon définitive, cassé, manquant ou rendu incomplet : remplacé à neuf au tarif en vigueur, sur facture, avec retour du matériel abîmé au loueur."], ["A", 5, "Prix et conditions de règlement"], ["L", "Le montant total TTC (location + prestations) est réglé intégralement le jour de la remise ou de la livraison, avant la première utilisation."], ["L", "Moyens de paiement : espèces dans la limite légale (1 000 € lorsque le locataire est un particulier), chèque ou virement. La carte bancaire n'est pas acceptée."], ["L", "À défaut de règlement à l'échéance et après mise en demeure restée vaine : intérêts au taux légal pour les locataires particuliers ; pour les locataires professionnels, pénalités de retard au triple du taux d'intérêt légal et indemnité forfaitaire de recouvrement de 40 €."], ["A", 6, "Dépôt de garantie (caution)"], ["L", "Le dépôt de garantie se fait UNIQUEMENT par chèque, remis à la remise du matériel et non encaissé. Barème : 150 € pour la fontaine à punch + 40 € par mange-debout + ........... € pour les autres matériels loués."], ["L", "Ce dépôt n'est pas un acompte. Il est restitué intégralement au plus tard 7 jours après la restitution et le contrôle du matériel, en l'absence de dégradation, perte, retard ou nettoyage professionnel nécessaire."], ["L", "En cas de retenue : un justificatif (facture de remplacement ou de nettoyage) est remis au locataire ; l'éventuel complément est dû dans les 15 jours. Si le dépôt ne couvre pas le dommage, le locataire rembourse le surplus."], ["A", 7, "Utilisation — INTERDICTIONS"], ["L", "Le matériel s'utilise conformément à sa destination, sous la surveillance du locataire, avec soin et responsabilité."], ["L", "Sont interdits, sans exception : ouvrir, démonter, réparer ou modifier quoi que ce soit — notamment la fontaine à punch, qui ne doit être NI ouverte NI inclinée (le robinet seul s'utilise doucement, à la verticale) ; la sous-location, le prêt ou la revente ; le surchargement des tables et supports ; monter, s'asseoir ou danser sur les mange-debout, bars et présentoirs ; l'utilisation extérieure en cas de vent annoncé supérieur à 40 km/h, d'orage ou de vigilance météo ; tout point nu à proximité du matériel sans surveillance ; toute utilisation contraire au règlement de sécurité du lieu."], ["L", "En cas de manquement à ces interdictions, le loueur peut retirer immédiatement le matériel, sans remboursement ni dédommagement, sans préjudice de l'indemnisation des dommages."], ["A", 8, "Assurance et responsabilité"], ["L", "Le matériel est placé sous la garde du locataire de la remise à la restitution. Il répond de sa conservation : pertes, vols, casses et dégradations sont à sa charge, sauf vice caché du matériel ou force majeure qui ne lui serait pas imputable."], ["L", "Le locataire doit être couvert : assurance responsabilité civile de la vie privée avec garantie « biens confiés / objets prêtés » pour les particuliers, ou RC professionnelle pour les professionnels. Justificatif sur simple demande du loueur."], ["L", "Les dommages causés aux personnes ou aux biens des tiers par le matériel loué engagent le locataire et son assureur."], ["L", "Le loueur s'oblige à remettre un matériel conforme, entretenu et hygiéniquement sain. En cas de panne non imputable au locataire : remplacement au plus vite par un matériel équivalent ou remboursement de la ligne concernée. En dehors d'une faute lourde ou dolosive du loueur, l'indemnisation est limitée à la valeur de la ligne de location concernée : les préjudices indirects (perte de jouissance, événement perturbé…) ne sont pas indemnisés."], ["A", 9, "Vente de boissons à emporter (y compris alcoolisées)"], ["L", "Le loueur prépare et vend à emporter des boissons alcoolisées et non alcoolisées (fontaine à punch pleine, packs de boissons…). Le loueur n'assure aucune prestation de service sur le lieu de l'événement : il livre, et le locataire conserve et utilise les boissons sous sa seule responsabilité. Les prix sont uniquement ceux du devis."], ["L", "Le loueur déclare détenir la licence l'autorisant à vendre de l'alcool à emporter (petite licence – vente à emporter, n° ................................) et ne vend pas d'alcool aux mineurs de 18 ans (art. L. 3342-1 du Code de la santé publique) : la vérification de la majorité du locataire est faite à la remise, pièce d'identité à l'appui (article 3)."], ["L", "Le punch est préparé par le loueur avec des produits frais et livré en fontaine fermée, uniquement manipulée par le loueur (ouverture, remplissage, vidange). La chaîne du froid est assurée jusqu'à la remise ; après la remise, le locataire conserve les boissons au frais et les consomme dans les délais indiqués. Les boissons vendues ne sont ni reprises ni remboursées."], ["L", "Devenu gardien des boissons, le locataire est seul responsable de leur consommation pendant l'événement. Il informe ses convives de la présence de boissons alcoolisées, veille à ce qu'elles ne soient pas consommées par des mineurs et respecte les règles du lieu (nuisances sonores, couvre-feu préfectoral)."], ["A", 10, "Annulation"], ["L", "Boissons fraîches (punch, préparations du loueur) : étant achetées et préparées pour la commande, elles ne sont revendables ni stockables. En cas d'annulation, quel qu'en soit le motif ou le délai, le prix des boissons commandées reste intégralement dû au titre du coût des matières et de la préparation."], ["L", "Matériel loué : annulation à plus de 14 jours avant l'événement → aucune somme conservée (outre les boissons ci-dessus) ; de 7 à 14 jours → 50 % du prix du matériel ; à moins de 7 jours ou en cas de « no show » → la totalité du prix du matériel est due."], ["L", "Cas de force majeure ou d'interdiction administrative (vent, orage, vigilance, arrêté) : priorité au report de la réservation d'un commun accord ; à défaut, remboursement des sommes versées, à l'exception du coût des boissons déjà préparées, sans autre indemnité."], ["L", "Si le loueur ne peut finalement pas assurer (panne majeure, indisponibilité imprévisible) : remboursement intégral des sommes versées, sans autre indemnité."], ["A", 11, "Données personnelles et droit à l'image"], ["L", "Les informations collectées servent uniquement au traitement de la commande et à la relation client (RGPD). Droit d'accès, de rectification et d'effacement : par simple demande à l'adresse e-mail du loueur ci-dessus."], ["L", "Le loueur peut photographier ou filmer l'installation réalisée pour sa communication professionnelle (site, réseaux sociaux), sans identifier les personnes. [  ] Je m'y oppose pour ce qui me concerne."], ["A", 12, "Loi applicable et règlement des litiges"], ["L", "Loi française. En cas de différend : réclamation écrite d'abord au loueur, recherche d'une solution amiable. Pour les locataires particuliers, les règles légales de compétence restent acquises (juridiction du domicile du défendeur ; droit de recours à un médiateur de la consommation selon les conditions légales). Pour les locataires professionnels : juridiction du ressort du siège du loueur."]];
function contratHTML(q, client, reglages) {
  const items = JSON.parse(q.items_json || "[]");
  const nbFont = items.filter(it => /fontaine/i.test(it.label)).reduce((t, it) => t + (Number(it.qty) || 0), 0);
  const nbMd = items.filter(it => /mange/i.test(it.label)).reduce((t, it) => t + (Number(it.qty) || 0), 0);
  const caution = nbFont * 150 + nbMd * 40;
  const loc = client ? esc((client.first1 || "") + " " + (client.last1 || "")) : esc(q.signed_name || "");
  const adr = client && client.address ? esc(client.address + ", " + (client.cp || "") + " " + (client.city || "")) : "______________________________";
  let corps = "";
  for (const e of CG) {
    if (e[0] === "A") {
      corps += `<h2 style="margin:1.4rem 0 .4rem;font-size:.95rem;letter-spacing:.06em;color:#1e2a44">ARTICLE ${e[1]} — ${esc(String(e[2]).toUpperCase())}</h2>`;
      if (e[1] === 1) corps += `<p><b>LE LOUEUR :</b> ${esc(reglages.nom || "Apéro'Loc")} — SIRET ${esc(reglages.siret || "108 863 135 00019")} — ${esc(reglages.tel || "07 71 10 67 10")} — ${esc(reglages.mail || "contact@aperoloc.fr")}<br>
<b>LE LOCATAIRE :</b> ${loc} — ${adr}<br>
Statut :&nbsp; [ ] Particulier &nbsp;&nbsp; [ ] Professionnel — SIRET : ____________________<br>
Pièce d'identité (majorité) vérifiée :&nbsp; [ ] oui, présentée à la remise</p>`;
      if (e[1] === 2) corps += `<table style="width:100%;border-collapse:collapse;margin:.5rem 0">
${items.map(it => `<tr><td style="border:1px solid #d8d2c4;padding:.35rem .55rem">${esc(it.label)} × ${esc(String(it.qty))}</td><td style="border:1px solid #d8d2c4;padding:.35rem .55rem;text-align:right">${money((Number(it.qty) || 1) * (Number(it.prix) || 0))}</td></tr>`).join("")}
<tr><td style="border:1px solid #d8d2c4;padding:.35rem .55rem"><b>TOTAL TTC</b></td><td style="border:1px solid #d8d2c4;padding:.35rem .55rem;text-align:right"><b>${money(q.total)}</b></td></tr>
<tr><td style="border:1px solid #d8d2c4;padding:.35rem .55rem">Acompte dû à la signature</td><td style="border:1px solid #d8d2c4;padding:.35rem .55rem;text-align:right">${money(acompteDe(q, reglages))}</td></tr>
<tr><td style="border:1px solid #d8d2c4;padding:.35rem .55rem">Dépôt de garantie (chèque non encaissé : 150 € / fontaine, 40 € / mange-debout)</td><td style="border:1px solid #d8d2c4;padding:.35rem .55rem;text-align:right"><b>${caution ? money(caution) : "............ €"}</b></td></tr></table>`;
      if (e[1] === 3) corps += `<p>Remise prévue le <b>${q.event_date ? fdate(q.event_date) : "____ / ____ / ........"}</b>${q.event_address ? " — sur le lieu de l'événement : " + esc(q.event_address) : " — lieu : ______________________________"}</p>`;
      continue;
    }
    let t = esc(e[1]);
    t = t.replace(/\[  \]/g, '<span style="letter-spacing:0">[&nbsp;&nbsp;]</span>');
    corps += `<p style="margin:.35rem 0;font-size:.9rem;text-align:justify">${t}</p>`;
  }
  return `<div style="font-family:Georgia,'Times New Roman',serif;max-width:760px;margin:0 auto;background:#fff;padding:2.2rem 2.4rem;color:#1c2230">
<h1 style="text-align:center;font-size:1.3rem;margin:0 0 .1rem">CONTRAT DE LOCATION ET DE VENTE DE BOISSONS À EMPORTER</h1>
<p style="text-align:center;color:#66708a;margin:0 0 1.2rem">${esc(reglages.nom || "Apéro'Loc")} — ${esc(q.ref)} — génération du ${fdate(new Date().toISOString())}</p>
${corps}
<p style="margin-top:1.6rem">Fait à ${esc(q.event_address || "____________________")} , le ${fdate(q.signed_at || new Date().toISOString())}<br><br>
<b>Le loueur</b> : ________________________ &nbsp;&nbsp;&nbsp;&nbsp; <b>Le locataire</b> : ${loc} ${q.signed_at ? "(signé électroniquement le " + fdate(q.signed_at) + ")" : ""}</p>
<p style="margin-top:1.2rem;font-size:.75rem;color:#8a93a6;text-align:center">${esc(reglages.siret || "108 863 135 00019")} — ${esc(reglages.tel || "07 71 10 67 10")} — ${esc(reglages.mail || "contact@aperoloc.fr")} — Version 4<br>
L'abus d'alcool est dangereux pour la santé, à consommer avec modération.</p></div>`;
}

/* ================================================================
   ROUTES
   ================================================================ */
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname.replace(/\/+$/, "") || "/";
    const method = req.method;
    try {
      /* seed admin au premier démarrage */
      if (env.ADMIN_INIT_PASSWORD) {
        const n = await env.DB.prepare("SELECT COUNT(*) n FROM users").first();
        if (n.n === 0) {
          await env.DB.prepare("INSERT INTO users (email,password_hash,role,first_name) VALUES (?,?,?,?)")
            .bind(env.ADMIN_EMAIL || "contact@aperoloc.fr", await hashPass(env.ADMIN_INIT_PASSWORD), "admin", "Louis")
            .run();
        }
      }
      const userId = await readSession(req, env);
      const user = userId ? await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(userId).first() : null;
      const reglages = await getReglages(env);

      /* --- déconnexion --- */
      if (method === "POST" && p === "/deconnexion") return redir("/login", clearCookie);

      /* --- connexion --- */
      if (p === "/login" && method !== "POST") {
        if (!user) {
          return html(layout("Espace client", `<div class="card" style="max-width:400px;margin:3rem auto;text-align:center">
<img src="https://www.aperoloc.fr/assets/img/logo-badge.png" alt="Logo Apéro'Loc" width="84" height="84" style="border-radius:50%">
<h1 style="margin-top:.6rem">Espace client</h1>
<p class="mut" style="margin:.3rem 0 1rem">Réservé à nos clients&nbsp;: retrouvez vos devis, votre contrat et votre carte fidélité.<br>Vos identifiants vous ont été envoyés avec votre premier devis.</p>
<form method="post" style="text-align:left"><label>E-mail</label><input name="email" type="email" required autocomplete="username">
<label>Mot de passe</label><input name="pass" type="password" required autocomplete="current-password">
<button class="btn btn--or" style="margin-top:1rem;width:100%">Accéder à mon espace</button></form>
<p class="mut" style="margin-top:1rem;font-size:.85rem">Un problème pour vous connecter&nbsp;? Appelez le 07 71 10 67 10.</p>
<p style="margin-top:.8rem"><a href="https://www.aperoloc.fr/">← Retour au site</a></p></div>`));
        }
        return redir(user.role === "admin" ? "/admin" : "/compte");
      }
      if (method === "POST" && p === "/login") {
        const f = await req.formData();
        const em = String(f.get("email") || "").trim().toLowerCase();
        const u = await env.DB.prepare("SELECT * FROM users WHERE lower(email)=?").bind(em).first();
        if (!u || !await checkPass(String(f.get("pass") || ""), u.password_hash)) {
          return html(layout("Espace client", `<div class="card" style="max-width:400px;margin:3rem auto;text-align:center">
<img src="https://www.aperoloc.fr/assets/img/logo-badge.png" alt="Logo Apéro'Loc" width="84" height="84" style="border-radius:50%">
<h1 style="margin-top:.6rem">Espace client</h1>
<div class="alert alert--err" style="text-align:left">E-mail ou mot de passe incorrect.</div>
<form method="post" style="text-align:left"><label>E-mail</label><input name="email" type="email" required>
<label>Mot de passe</label><input name="pass" type="password" required>
<button class="btn btn--or" style="margin-top:1rem">Entrer</button></form></div>`), 401);
        }
        const cookie = `apa_sess=${await makeSession(u.id, env.SESSION_SECRET)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`;
        return redir(u.role === "admin" ? "/admin" : "/compte", cookie);
      }
      if (p === "/testmail") {
        if (!user || user.role !== "admin") return html("Réservé", 403);
        try {
          await env.EMAIL.send({ to: "contact@aperoloc.fr", from: "Apéro'Loc <noreply@aperoloc.fr>", subject: "Test SMTP Apéro'Loc", text: "Test d'envoi." });
          return html("Envoi OK — vérifie ta boîte (et les spam).");
        } catch (e) { return html("ERREUR ENVOI : " + esc(String(e && e.message || e)), 500); }
      }
      if (p === "/mot-de-passe") {
        if (!user) return redir("/login");
        const carte = (err) => html(layout("Mot de passe", `<div class="card" style="max-width:420px;margin:3rem auto">
<h1>Changer mon mot de passe</h1>
${err ? `<div class="alert alert--err">${err}</div>` : ""}
<form method="post"><label>Mot de passe actuel</label><input name="ancien" type="password" required autocomplete="current-password">
<label>Nouveau mot de passe (8 caractères minimum)</label><input name="nouveau" type="password" required minlength="8" autocomplete="new-password">
<label>Retapez le nouveau mot de passe</label><input name="confirm" type="password" required autocomplete="new-password">
<button class="btn btn--or" style="margin-top:1rem">Enregistrer</button></form></div>`, { logout: (user.first_name || user.email) + "|" + user.role }));
        if (method !== "POST") return carte(url.searchParams.get("ok") ? "" : "");
        const f = await req.formData();
        const u = await env.DB.prepare("SELECT * FROM users WHERE id=?").bind(user.id).first();
        if (!u || !await checkPass(String(f.get("ancien") || ""), u.password_hash)) return carte("Mot de passe actuel incorrect.");
        const nv = String(f.get("nouveau") || "");
        if (nv.length < 8 || nv !== String(f.get("confirm") || "")) return carte("Le nouveau mot de passe doit faire au moins 8 caractères et être identique dans les deux cases.");
        await env.DB.prepare("UPDATE users SET password_hash=? WHERE id=?").bind(await hashPass(nv), user.id).run();
        return redir((user.role === "admin" ? "/admin" : "/compte") + "?mdp=ok");
      }
      if (p === "/") return redir(user ? (user.role === "admin" ? "/admin" : "/compte") : "/login");

      /* ================= ADMIN ================= */
      if (p.startsWith("/admin")) {
        if (!user) return redir("/login");
        if (user.role !== "admin") return html("Accès réservé", 403);

        /* tableau de bord */
        if (p === "/admin") {
          const nb = q => env.DB.prepare(q).first();
          const [nc, devisOuverts, attente, rendu] = await Promise.all([
            nb("SELECT COUNT(*) n FROM clients"),
            env.DB.prepare("SELECT COUNT(*) n FROM quotes WHERE status IN ('brouillon','envoye','signe','acompte')").first(),
            env.DB.prepare("SELECT COUNT(*) n FROM quotes WHERE status='envoye'").first(),
            env.DB.prepare("SELECT COUNT(*) n FROM quotes WHERE status='rendu'").first(),
          ]);
          const derniers = await env.DB.prepare("SELECT q.*, c.first1, c.last1 FROM quotes q LEFT JOIN clients c ON c.id=q.client_id ORDER BY q.id DESC LIMIT 6").all();
          return html(layout("Tableau de bord", navAdmin("/admin") + `
<h1>Tableau de bord</h1>
<div class="tuiles">
<div class="tuile"><b>${nc.n}</b><span>clients</span></div>
<div class="tuile"><b>${devisOuverts.n}</b><span>dossiers en cours</span></div>
<div class="tuile"><b>${attente.n}</b><span>devis envoyés, sans réponse</span></div>
<div class="tuile"><b>${rendu.n}</b><span>prestations fidélisées</span></div>
</div>
<div class="card"><h2>Derniers devis</h2><table><tr><th>Réf</th><th>Client</th><th>Total</th><th>Statut</th><th></th></tr>
${derniers.results.map(q => `<tr><td>${esc(q.ref || "#" + q.id)}</td><td>${esc((q.first1 || "") + " " + (q.last1 || ""))}</td><td>${money(q.total)}</td><td>${pill(q.status)}</td><td><a class="btn btn--sm btn--ghost" href="/admin/devis/${q.id}">Ouvrir</a></td></tr>`).join("") || `<tr><td colspan="5" class="mut">Aucun devis — créez le premier.</td></tr>`}
</table></div>`, { logout: (user.first_name || user.email) + "|" + user.role }));
        }

        /* clients — liste + création */
        if (p === "/admin/clients" && method === "GET") {
          const cls = await env.DB.prepare("SELECT * FROM clients ORDER BY last1").all();
          return html(layout("Clients", navAdmin("/admin/clients") + `
<h1>Clients</h1><a class="btn btn--or noimp" href="/admin/clients/nouveau">+ Nouveau client</a>
<div class="card"><table><tr><th>Nom</th><th>Téléphone</th><th>E-mail</th><th>Fidélité</th><th></th></tr>
${cls.results.map(c => `<tr><td>${esc(c.first1 || "")} ${esc(c.last1 || "")}</td><td>${esc(c.phone || "")}</td><td>${esc(c.email || "")}</td>
<td>${c.loyalty_count}/${reglages.fidelite_seuil || 5}${(c.loyalty_count >= (reglages.fidelite_seuil || 5)) ? " 🎁" : ""}</td>
<td><a class="btn btn--sm btn--ghost" href="/admin/clients/${c.id}">Fiche</a></td></tr>`).join("") || `<tr><td colspan="5" class="mut">Aucun client pour l'instant.</td></tr>`}
</table></div>`, { logout: (user.first_name || user.email) + "|" + user.role }));
        }

        if (p === "/admin/clients/nouveau" && method === "GET") {
          return html(layout("Nouveau client", navAdmin("/admin/clients") + ficheClientHTML({}), { logout: (user.first_name || user.email) + "|" + user.role }));
        }
        if (p === "/admin/clients/nouveau" && method === "POST") {
          const f = await req.formData();
          const r = await env.DB.prepare(`INSERT INTO clients (first1,last1,first2,last2,address,cp,city,phone,email,notes)
            VALUES (?,?,?,?,?,?,?,?,?,?)`).bind(
              ...["first1", "last1", "first2", "last2", "address", "cp", "city", "phone", "email", "notes"].map(k => String(f.get(k) || "").trim() || null)).run();
          return redir("/admin/clients/" + r.meta.last_row_id);
        }

        let m = p.match(/^\/admin\/clients\/(\d+)$/);
        if (m) {
          const id = Number(m[1]);
          const c = await env.DB.prepare("SELECT * FROM clients WHERE id=?").bind(id).first();
          if (!c) return html("Introuvable", 404);
          if (method === "GET") {
            const devis = await env.DB.prepare("SELECT * FROM quotes WHERE client_id=? ORDER BY id DESC").bind(id).all();
            const compte = await env.DB.prepare("SELECT * FROM users WHERE client_id=?").bind(id).first();
            return html(layout("Client", navAdmin("/admin/clients") + ficheClientHTML(c) + `
<div class="card"><h2>Compte en ligne</h2>
${compte ? `<p class="mut">Se connecte avec <b>${esc(compte.email)}</b> — <a class="btn btn--sm btn--ghost" href="/admin/clients/${id}/mdp">Réinitialiser le mot de passe</a></p>`
    : `<form method="post" action="/admin/clients/${id}/compte" class="row noimp"><div><label>Créer un accès client — e-mail</label><input name="email" type="email" value="${esc(c.email || "")}" required></div>
<div><label>Mot de passe provisoire</label><input name="pass" required minlength="8" placeholder="8 caractères minimum"></div>
<div style="flex:0 1 140px;align-self:end"><button class="btn btn--sm">Créer l'accès</button></div></form>`}
</div>
<div class="card"><h2>Ses devis</h2><table><tr><th>Réf</th><th>Événement</th><th>Total</th><th>Statut</th><th></th></tr>
${devis.results.map(q => `<tr><td>${esc(q.ref || "#" + q.id)}</td><td>${fdate(q.event_date)}</td><td>${money(q.total)}</td><td>${pill(q.status)}</td><td><a class="btn btn--sm btn--ghost" href="/admin/devis/${q.id}">Ouvrir</a></td></tr>`).join("") || `<tr><td colspan="5" class="mut">Aucun devis.</td></tr>`}
</table></div>
<div class="card noimp"><form method="post" action="/admin/clients/${id}/fidelite"><label>Locations comptées (fidélité)</label>
<div style="display:flex;gap:.6rem"><input name="n" type="number" min="0" max="99" value="${c.loyalty_count}" style="max-width:100px"><button class="btn btn--sm">Corriger</button></div></form></div>`, { logout: (user.first_name || user.email) + "|" + user.role }));
          }
          if (method === "POST") {
            const f = await req.formData();
            await env.DB.prepare(`UPDATE clients SET first1=?,last1=?,first2=?,last2=?,address=?,cp=?,city=?,phone=?,email=?,notes=? WHERE id=?`).bind(
              ...["first1", "last1", "first2", "last2", "address", "cp", "city", "phone", "email", "notes"].map(k => String(f.get(k) || "").trim() || null), id).run();
            return redir(`/admin/clients/${id}?ok=1`);
          }
        }
        m = p.match(/^\/admin\/clients\/(\d+)\/compte$/);
        if (m && method === "POST") {
          const f = await req.formData();
          const pass = String(f.get("pass") || "");
          if (pass.length < 8) return html(errPage("Mot de passe trop court", navAdmin("/admin/clients")), 400);
          await env.DB.prepare("INSERT INTO users (email,password_hash,role,client_id) VALUES (?,?,'client',?)")
            .bind(String(f.get("email")).trim().toLowerCase(), await hashPass(pass), Number(m[1])).run();
          return redir("/admin/clients/" + m[1]);
        }
        m = p.match(/^\/admin\/clients\/(\d+)\/mdp$/);
        if (m && method === "POST") {
          const f = await req.formData();
          const pass = String(f.get("pass") || "");
          if (pass.length < 8) return html(errPage("Mot de passe trop court", navAdmin("/admin/clients")), 400);
          await env.DB.prepare("UPDATE users SET password_hash=? WHERE client_id=?").bind(await hashPass(pass), Number(m[1])).run();
          return redir("/admin/clients/" + m[1]);
        }
        m = p.match(/^\/admin\/clients\/(\d+)\/fidelite$/);
        if (m && method === "POST") {
          const f = await req.formData();
          await env.DB.prepare("UPDATE clients SET loyalty_count=? WHERE id=?").bind(Math.max(0, Number(f.get("n")) || 0), Number(m[1])).run();
          return redir("/admin/clients/" + m[1]);
        }

        /* devis — liste, création */
        if (p === "/admin/devis" && method === "GET") {
          const qs = await env.DB.prepare("SELECT q.*, c.first1, c.last1 FROM quotes q LEFT JOIN clients c ON c.id=q.client_id ORDER BY q.id DESC").all();
          return html(layout("Devis", navAdmin("/admin/devis") + `
<h1>Devis</h1><a class="btn btn--or noimp" href="/admin/devis/nouveau">+ Nouveau devis</a>
<div class="card"><table><tr><th>Réf</th><th>Client</th><th>Événement</th><th>Total</th><th>Statut</th><th></th></tr>
${qs.results.map(q => `<tr><td>${esc(q.ref || "#" + q.id)}</td><td>${esc((q.first1 || "") + " " + (q.last1 || ""))}</td><td>${fdate(q.event_date)}</td><td>${money(q.total)}</td><td>${pill(q.status)}</td>
<td><a class="btn btn--sm btn--ghost" href="/admin/devis/${q.id}">Ouvrir</a></td></tr>`).join("") || `<tr><td colspan="6" class="mut">Aucun devis.</td></tr>`}
</table></div>`, { logout: (user.first_name || user.email) + "|" + user.role }));
        }

        if (p === "/admin/devis/nouveau") {
          const cls = await env.DB.prepare("SELECT id,first1,last1,loyalty_count FROM clients ORDER BY last1").all();
          if (method === "GET") return html(layout("Nouveau devis", navAdmin("/admin/devis") + devisFormHTML({ clients: cls.results, reglages }), { logout: (user.first_name || user.email) + "|" + user.role }));
          const f = await req.formData();
          const q = await enregistrerDevis(env, f, null);
          if (!q.ok) return html(layout("Nouveau devis", navAdmin("/admin/devis") + devisFormHTML({ clients: cls.results, reglages, erreur: q.erreur })), 400);
          return redir("/admin/devis/" + q.id);
        }

        m = p.match(/^\/admin\/devis\/(\d+)$/);
        if (m) {
          const id = Number(m[1]);
          const q = await env.DB.prepare("SELECT * FROM quotes WHERE id=?").bind(id).first();
          if (!q) return html("Introuvable", 404);
          const client = q.client_id ? await env.DB.prepare("SELECT * FROM clients WHERE id=?").bind(q.client_id).first() : null;
          const cls = await env.DB.prepare("SELECT id,first1,last1,loyalty_count FROM clients ORDER BY last1").all();
          const paiements = await env.DB.prepare("SELECT * FROM payments WHERE quote_id=? ORDER BY id").bind(id).all();
          const contrat = await env.DB.prepare("SELECT * FROM contracts WHERE quote_id=?").bind(id).first();
          const paye = paiements.results.reduce((s, x) => s + x.amount, 0);

          if (method === "GET") {
            return html(layout("Devis " + (q.ref || ""), navAdmin("/admin/devis") + (url.searchParams.get("mail") ? `<div class="alert alert--ok" style="max-width:860px">Devis envoyé par e-mail au client.</div>` : url.searchParams.get("err") ? `<div class="alert alert--err" style="max-width:860px">Envoi échoué : ${esc(url.searchParams.get("err"))}</div>` : "") + devisFormHTML({ clients: cls.results, reglages, q, client }) + `
<div class="card noimp"><h2>Actions</h2>
<div style="display:flex;gap:.5rem;flex-wrap:wrap">
${!q.token ? `<form method="post" action="/admin/devis/${id}/lien"><button class="btn btn--sm">Générer le lien client</button></form>`
    : `<a class="btn btn--sm btn--or" href="/d/${q.token}" target="_blank">Voir comme le client</a>
<button class="btn btn--sm btn--ghost" onclick="navigator.clipboard.writeText(location.origin+'/d/${q.token}');this.textContent='Copié !'">Copier le lien</button>`}
${["envoye", "signe", "acompte", "paye", "rendu", "annule"].filter(s2 => s2 !== q.status).map(s2 => `<form method="post" action="/admin/devis/${id}/statut"><input type="hidden" name="statut" value="${s2}"><button class="btn btn--sm btn--ghost">${STATUTS[s2]}</button></form>`).join("")}
</div>${q.token ? `<p class="mut" style="margin-top:.6rem">Lien de signature : <code>${url.origin}/d/${q.token}</code> — à envoyer par WhatsApp/mail au client.</p>` : ""}</div>
<div class="card"><h2>Paiements</h2>
${paiements.results.map(x => `<p>${fdate(x.at)} — ${money(x.amount)} (${esc(x.kind)}${x.method ? ", " + esc(x.method) : ""})</p>`).join("") || `<p class="mut">Aucun paiement enregistré.</p>`}
<p><b>Encaissé :</b> ${money(paye)} / ${money(q.total)}${paye >= q.total ? " — soldé ✅" : ""}</p>
<form method="post" action="/admin/devis/${id}/paiement" class="row noimp"><div><label>Montant</label><input name="montant" type="number" step="0.01" value="${Math.max(0, q.total - paye)}" required></div>
<div><label>Nature</label><select name="kind"><option value="acompte">Acompte</option><option value="solde">Solde</option></select></div>
<div><label>Moyen</label><select name="method"><option>chèque</option><option>espèces</option><option>virement</option></select></div>
<div style="flex:0 1 150px;align-self:end"><button class="btn btn--sm">Encaisser</button></div></form></div>
<div class="card"><h2>Contrat</h2>${contrat ? `<p>${contrat.signed_at ? "Signé par <b>" + esc(contrat.signed_name) + "</b> le " + fdate(contrat.signed_at) : "En attente de signature."}</p>
<a class="btn btn--sm" href="/c/${contrat.token}">Voir le contrat</a> ${contrat.token ? `<a class="btn btn--sm btn--ghost" href="/c/${contrat.token}?pdf=1">Version imprimable</a>` : ""}`
    : `<p class="mut">Le contrat se crée automatiquement quand le client signe le devis.</p>`}</div>`, { logout: (user.first_name || user.email) + "|" + user.role }));
          }
          if (method === "POST") {
            const f = await req.formData();
            const r = await enregistrerDevis(env, f, q);
            if (!r.ok) return html(layout("Devis", navAdmin("/admin/devis") + devisFormHTML({ clients: cls.results, reglages, q: r.q || q, client, erreur: r.erreur })), 400);
            return redir(`/admin/devis/${id}?ok=1`);
          }
        }
        m = p.match(/^\/admin\/devis\/(\d+)\/envoi$/);
        if (m && method === "POST") {
          const id = Number(m[1]);
          const q = await env.DB.prepare("SELECT * FROM quotes WHERE id=?").bind(id).first();
          const f = await req.formData();
          const to = String(f.get("to") || "").trim();
          if (!q || !q.token || !to) return redir("/admin/devis/" + id + "?err=envoi");
          const cl = q.client_id ? await env.DB.prepare("SELECT * FROM clients WHERE id=?").bind(q.client_id).first() : null;
          try {
            await env.EMAIL.send({
              to, from: `${reglages.nom || "Apéro'Loc"} <noreply@aperoloc.fr>`, replyTo: reglages.mail || "contact@aperoloc.fr",
              subject: `Votre devis Apéro'Loc ${q.ref}`,
              text: `Bonjour ${cl ? cl.first1 + " " + (cl.last1 || "") : ""},\n\nVotre devis Apéro'Loc ${q.ref}${q.event_date ? " du " + q.event_date : ""} est prêt : ${q.total ? Number(q.total).toFixed(2).replace(".", ",") + " € TTC" : ""}\n\nConsultez-le et signez-le en ligne ici :\nhttps://gerer.aperoloc.fr/d/${q.token}\n\nÀ très bientôt pour la fête !\n${reglages.nom || "Apéro'Loc"} — ${reglages.tel || "07 71 10 67 10"}`,
            });
            return redir("/admin/devis/" + id + "?mail=ok");
          } catch (e) { return redir("/admin/devis/" + id + "?err=" + encodeURIComponent(e.message || "envoi")); }
        }
        m = p.match(/^\/admin\/devis\/(\d+)\/lien$/);
        if (m && method === "POST") {
          const t = tok(12);
          await env.DB.prepare("UPDATE quotes SET token=?, status=CASE WHEN status='brouillon' THEN 'envoye' ELSE status END WHERE id=?").bind(t, Number(m[1])).run();
          return redir("/admin/devis/" + m[1]);
        }
        m = p.match(/^\/admin\/devis\/(\d+)\/statut$/);
        if (m && method === "POST") {
          const id = Number(m[1]);
          const f = await req.formData();
          const st = String(f.get("statut") || "");
          if (!STATUTS[st]) return html("Statut inconnu", 400);
          const q = await env.DB.prepare("SELECT * FROM quotes WHERE id=?").bind(id).first();
          await env.DB.prepare("UPDATE quotes SET status=? WHERE id=?").bind(st, id).run();
          /* fidélité : crédit à "rendu", une seule fois */
          if (st === "rendu" && q && q.client_id && !q.loyalty_credited) {
            const paid = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE quote_id=?").bind(id).first();
            if (paid.s >= q.total * 0.999) {
              await env.DB.prepare("UPDATE clients SET loyalty_count = loyalty_count + 1 WHERE id=?").bind(q.client_id).run();
              await env.DB.prepare("UPDATE quotes SET loyalty_credited=1 WHERE id=?").bind(id).run();
            }
          }
          return redir("/admin/devis/" + id);
        }
        m = p.match(/^\/admin\/devis\/(\d+)\/paiement$/);
        if (m && method === "POST") {
          const id = Number(m[1]);
          const f = await req.formData();
          const montant = Math.round((Number(f.get("montant")) || 0) * 100) / 100;
          if (montant <= 0) return html(errPage("Montant invalide", navAdmin("/admin/devis")), 400);
          const q = await env.DB.prepare("SELECT * FROM quotes WHERE id=?").bind(id).first();
          await env.DB.prepare("INSERT INTO payments (quote_id,amount,method,kind) VALUES (?,?,?,?)")
            .bind(id, montant, String(f.get("method") || ""), String(f.get("kind") || "acompte")).run();
          const tot = await env.DB.prepare("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE quote_id=?").bind(id).first();
          let st = q.status;
          if (tot.s >= q.total * 0.999) st = "paye";
          else if (["brouillon", "envoye", "signe"].includes(st)) st = "acompte";
          await env.DB.prepare("UPDATE quotes SET paid_amount=?, status=? WHERE id=?").bind(tot.s, st, id).run();
          return redir("/admin/devis/" + id);
        }

        /* réglages */
        if (p === "/admin/reglages") {
          if (method === "GET") {
            return html(layout("Réglages", navAdmin("/admin/reglages") + `<div class="card" style="max-width:560px"><h1>Réglages</h1>
<form method="post"><div class="row"><div><label>Acompte par défaut (%)</label><input name="acompte_pct" type="number" min="0" max="100" value="${esc(reglages.acompte_pct ?? 30)}"></div>
<div><label>Locations seuil fidélité</label><input name="fidelite_seuil" type="number" min="1" max="99" value="${esc(reglages.fidelite_seuil ?? 5)}"></div>
<div><label>Remise fidélité (%)</label><input name="fidelite_remise" type="number" min="1" max="100" value="${esc(reglages.fidelite_remise ?? 10)}"></div></div>
<div class="row"><div><label>Nom de l'entreprise</label><input name="nom" value="${esc(reglages.nom || "Apéro'Loc")}"></div>
<div><label>SIRET</label><input name="siret" value="${esc(reglages.siret || "108 863 135 00019")}"></div></div>
<div class="row"><div><label>Téléphone</label><input name="tel" value="${esc(reglages.tel || "07 71 10 67 10")}"></div>
<div><label>E-mail</label><input name="mail" value="${esc(reglages.mail || "contact@aperoloc.fr")}"></div></div>
<button class="btn btn--or" style="margin-top:1rem">Enregistrer</button></form></div>`, { logout: (user.first_name || user.email) + "|" + user.role }));
          }
          const f = await req.formData();
          for (const [k, nom] of [["acompte_pct", "acompte_pct"], ["fidelite_seuil", "fidelite_seuil"], ["fidelite_remise", "fidelite_remise"], ["nom", "nom"], ["siret", "siret"], ["tel", "tel"], ["mail", "mail"]]) {
            const v = f.get(k);
            if (v !== null) await env.DB.prepare("INSERT INTO settings (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(nom, String(v).trim()).run();
          }
          return redir("/admin/reglages?ok=1");
        }
      }

      /* ================= CLIENT (espace + signature) ================= */
      if (p === "/compte") {
        if (!user) return redir("/login");
        const client = user.client_id ? await env.DB.prepare("SELECT * FROM clients WHERE id=?").bind(user.client_id).first() : null;
        const devis = user.client_id
          ? await env.DB.prepare("SELECT * FROM quotes WHERE client_id=? ORDER BY id DESC").bind(user.client_id).all()
          : { results: [] };
        const seuil = Number(reglages.fidelite_seuil || 5);
        const remise = Number(reglages.fidelite_remise || 10);
        const nb = client ? client.loyalty_count : 0;
        const avant = Math.max(0, seuil - nb);
        return html(layout("Mon espace", `
<h1>Mon espace${client ? " — " + esc(client.first1 || "") : ""}</h1>
<div class="card"><h2>Carte fidélité</h2>
<div class="cases">${Array.from({ length: seuil }, (_, i) => `<span class="caze ${i < nb ? "ok" : ""}">${i === seuil - 1 ? remise + "%" : (i + 1)}</span>`).join("")}</div>
<p>${nb >= seuil ? `<b>Remise ${remise} % acquise !</b> Elle est appliquée automatiquement sur vos nouveaux devis.`
    : `Plus que <b>${avant} location${avant > 1 ? "s" : ""}</b> avant votre remise de <b>${remise} %</b>.`}</p>
<p class="mut">Chaque location payée et rendue est comptée automatiquement.</p></div>
<div class="card"><h2>Mes devis</h2><table><tr><th>Réf</th><th>Événement</th><th>Total</th><th>Statut</th><th></th></tr>
${devis.results.map(q => `<tr><td>${esc(q.ref || "#" + q.id)}</td><td>${fdate(q.event_date)}</td><td>${money(q.total)}</td><td>${pill(q.status)}</td>
<td>${q.token && q.status === "envoye" ? `<a class="btn btn--sm btn--or" href="/d/${q.token}">Signer</a>` : q.token ? `<a class="btn btn--sm btn--ghost" href="/d/${q.token}">Ouvrir</a>` : ""}</td></tr>`).join("") || `<tr><td colspan="5" class="mut">Aucun devis pour le moment.</td></tr>`}
</table></div>
<div class="card"><h2>Nous joindre</h2><p>${esc(reglages.tel || "07 71 10 67 10")} — <a href="mailto:${esc(reglages.mail || "contact@aperoloc.fr")}">${esc(reglages.mail || "contact@aperoloc.fr")}</a>
<br><a href="https://wa.me/33771106710">Écrire sur WhatsApp</a></p></div>`),
          { logout: user.first_name || user.email, home: "/compte", sousTitre: "Espace client" });
      }

      let mm;
      /* lien public du devis + signature */
      mm = p.match(/^\/d\/([a-f0-9]{8,40})$/);
      if (mm) {
        const q = await env.DB.prepare("SELECT * FROM quotes WHERE token=?").bind(mm[1]).first();
        if (!q) return html("Lien invalide", 404);
        const client = q.client_id ? await env.DB.prepare("SELECT * FROM clients WHERE id=?").bind(q.client_id).first() : null;
        const items = JSON.parse(q.items_json || "[]");
        if (method === "POST") {
          if (!["envoye", "brouillon"].includes(q.status)) return html(layout("Devis", `<div class="card"><h1>Dejà traité</h1><p>Ce devis a déjà été ${STATUTS[q.status].toLowerCase()}.</p></div>`));
          const f = await req.formData();
          const nom = String(f.get("nom") || "").trim();
          if (!nom || !f.get("accord")) return html(clientPageDevis(q, client, reglages, "Indiquez votre nom et cochez la case."), 400);
          await env.DB.prepare("UPDATE quotes SET status='signe', signed_name=?, signed_at=datetime('now') WHERE id=?").bind(nom, q.id).run();
          const ct = tok(16);
          await env.DB.prepare("INSERT INTO contracts (quote_id,token) VALUES (?,?)").bind(q.id, ct).run();
          return redir("/c/" + ct + "?sign=1");
        }
        return html(clientPageDevis(q, client, reglages));
      }

      /* contrat (signature via token, ou lecture admin) */
      mm = p.match(/^\/c\/([a-f0-9]{8,40})$/);
      if (mm) {
        const ct = await env.DB.prepare("SELECT * FROM contracts WHERE token=?").bind(mm[1]).first();
        if (!ct) return html("Lien invalide", 404);
        const q = await env.DB.prepare("SELECT * FROM quotes WHERE id=?").bind(ct.quote_id).first();
        const client = q && q.client_id ? await env.DB.prepare("SELECT * FROM clients WHERE id=?").bind(q.client_id).first() : null;
        if (method === "POST") {
          if (ct.signed_at) return html(layout("Contrat", contratHTML(q, client, reglages) + `<div class="card" style="max-width:720px;margin:0 auto">Déjà signé.</div>`));
          const f = await req.formData();
          const nom = String(f.get("nom") || "").trim();
          if (!nom || !f.get("accord")) return redir(`/c/${mm[1]}?err=1`);
          await env.DB.prepare("UPDATE contracts SET signed_name=?, signed_at=datetime('now') WHERE id=?").bind(nom, ct.id).run();
          if (q && !q.signed_name) await env.DB.prepare("UPDATE quotes SET signed_name=?, signed_at=datetime('now') WHERE id=?").bind(nom, q.id).run();
          return redir(`/c/${mm[1]}?done=1`);
        }
        const msg = url.searchParams.get("sign") ? `<div class="alert alert--ok" style="max-width:720px;margin:1rem auto">Devis signé ✅ — vérifiez le contrat puis signez-le à votre tour.</div>`
          : url.searchParams.get("done") ? `<div class="alert alert--ok" style="max-width:720px;margin:1rem auto">Merci ! Votre contrat est signé. L'acompte de ${money(q ? acompteDe(q, reglages) : 0)} est attendu à la remise du matériel.</div>`
          : url.searchParams.get("err") ? `<div class="alert alert--err" style="max-width:720px;margin:1rem auto">Nom et case d'accord obligatoires.</div>` : "";
        const signature = !ct.signed_at && url.searchParams.get("pdf") !== "1" ? `<div class="card" style="max-width:720px;margin:1rem auto noimp">
<form method="post"><label>Votre nom et prénom</label><input name="nom" required placeholder="Prénom Nom">
<label style="display:flex;gap:.5rem;align-items:start;font-weight:400"><input type="checkbox" name="accord" style="width:auto;margin-top:.35rem"> J'ai lu et j'approuve le contrat et les conditions générales (bon pour accord)</label>
<button class="btn btn--or" style="margin-top:.8rem">Signer le contrat</button></form></div>` : "";
        return html(`<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Contrat — Apéro'Loc</title><style>${CSS}</style></head><body><div class="wrap">${msg}${contratHTML(q, client, reglages)}${signature}<p class="tab-esc" style="text-align:center"><a class="btn btn--sm btn--ghost noimp" onclick="window.print()">Imprimer / PDF</a></p></div></body></html>`);
      }

      /* ================= DEMANDE DE DEVIS EN LIGNE (publique) ================= */
      if (p === "/devis") {
        if (method === "GET") {
          return html(pageDemandeDevis(reglages));
        }
        let f;
        if ((req.headers.get("content-type") || "").includes("application/x-www-form-urlencoded")) {
          const up = new URLSearchParams(await req.text()); /* formData() décode l'urlencoded en latin-1 : accents cassés */
          f = { get: k => up.get(k) };
        } else { f = await req.formData(); }
        if (String(f.get("v") || "") !== "2" || String(f.get("site") || "") !== "") return html(pageDemandeDevis(reglages, "Formulaire incomplet, merci de réessayer."), 400);
        const d = {
          first1: String(f.get("first1") || "").trim(), last1: String(f.get("last1") || "").trim(),
          phone: String(f.get("phone") || "").trim(), email: String(f.get("email") || "").trim(),
          date: String(f.get("date") || "").trim(), lieu: String(f.get("lieu") || "").trim(),
          convives: String(f.get("convives") || "").trim(), message: String(f.get("message") || "").trim(),
        };
        if (!d.first1 || !d.last1 || (!d.phone && !d.email)) return html(pageDemandeDevis(reglages, "Prénom, nom et téléphone (ou e-mail) sont nécessaires."), 400);
        const em = d.email ? d.email.toLowerCase() : null;
        let client = em ? await env.DB.prepare("SELECT * FROM clients WHERE lower(email)=?").bind(em).first() : null;
        if (!client && em) {
          const r = await env.DB.prepare("INSERT INTO clients (first1,last1,phone,email,notes) VALUES (?,?,?,?,?)")
            .bind(d.first1, d.last1, d.phone || null, em, "Demande reçue du site le " + today()).run();
          client = { id: r.meta.last_row_id };
        } else if (!client && d.phone) {
          const r = await env.DB.prepare("INSERT INTO clients (first1,last1,phone,notes) VALUES (?,?,?,?)")
            .bind(d.first1, d.last1, d.phone, "Demande reçue du site le " + today()).run();
          client = { id: r.meta.last_row_id };
        } else if (client) {
          await env.DB.prepare("UPDATE clients SET notes=COALESCE(notes,'')||? WHERE id=?")
            .bind(" | Nouvelle demande le " + today(), client.id).run();
        }
        const formule = String(f.get("formule") || "").toLowerCase();
        const wantMd = String(f.get("want_md") || "") === "oui";
        const wantFont = String(f.get("want_font") || "") === "oui";
        const wantPunch = String(f.get("want_punch") || "") === "oui";
        const nbmd = wantMd ? Math.max(1, Math.min(10, Number(f.get("nb_md")) || 1)) : 0; /* 10 mange-debout en stock max */
        const nbfont = wantFont ? 1 : 0; /* un seul modèle de fontaine */
        const housse = ["noire", "blanche"].includes(String(f.get("housse"))) ? String(f.get("housse")) : "non";
        const autre = String(f.get("autre") || "").trim();
        let items = [], choix = "";
        if (formule === "essentielle") { items = [{ label: "Formule L'Essentielle (fontaine + 4 mange-debout)", qty: 1, prix: 70 }]; choix = "L'Essentielle (70 €)"; }
        else if (formule === "inoubliable") { items = [{ label: "Formule L'Inoubliable — livraison offerte ≤ 50 km", qty: 1, prix: 200 }]; choix = "L'Inoubliable (200 €)"; }
        else if (formule === "alacarte") {
          if (nbmd) { items.push({ label: housse === "non" ? "Mange-debout (sans housse)" : "Mange-debout avec housse stretch " + housse, qty: nbmd, prix: housse === "non" ? 5 : 6 }); }
          if (nbfont) { items.push({ label: "Fontaine à punch", qty: nbfont, prix: 60 }); }
          if (wantPunch) items.push({ label: "Punch & boissons à emporter — à chiffrer sur devis", qty: 1, prix: 0 });
          choix = "À la carte : " + [nbmd ? nbmd + " mange-debout " + (housse === "non" ? "sans housse" : "housses stretch " + housse + "s") : "", nbfont ? "fontaine à punch réservée" : "", wantPunch ? "punch/boissons à chiffrer" : ""].filter(Boolean).join(" + ") || "À la carte (détail à préciser)";
        }
        if (!items.length) items = [{ label: "Devis à établir suite à la demande en ligne", qty: 1, prix: 0 }];
        const totalDemande = items.reduce((t, it) => t + it.qty * it.prix, 0);
        const n = await env.DB.prepare("SELECT COUNT(*)+1 x FROM quotes").first();
        const ref = `DEV-${new Date().getFullYear()}-${String(n.x).padStart(3, "0")}`;
        const qr = await env.DB.prepare("INSERT INTO quotes (ref,client_id,items_json,total,remise_pct,event_date,event_address,notes) VALUES (?,?,?,?,0,?,?,?)")
          .bind(ref, client ? client.id : null, JSON.stringify(items), totalDemande, d.date || null, d.lieu || null,
            `Demande du site — ${choix || "formule non précisée"}. ${d.convives ? d.convives + " convives. " : ""}${autre ? "Autre : " + autre + ". " : ""}${d.message}`).run();
        /* notification e-mail à Louis */
        try {
          if (env.EMAIL) await env.EMAIL.send({
            to: reglages.mail,
            cc: "aperoloc@gmail.com",
            from: `${reglages.nom} <noreply@aperoloc.fr>`,
            replyTo: em || reglages.mail,
            subject: `Nouvelle demande de devis ${ref} — ${d.first1} ${d.last1}`,
            text: `Nouvelle demande reçue sur aperoloc.fr :\n\n` +
              `Nom : ${d.first1} ${d.last1}\nTéléphone : ${d.phone || "—"}\nE-mail : ${d.email || "—"}\n` +
              `Date événement : ${d.date || "—"}\nLieu : ${d.lieu || "—"}\nConvives : ${d.convives || "—"}\n` +
              `Choix : ${choix || "non précisé"}\nTotal estimé : ${totalDemande.toFixed(2).replace(".", ",")} € TTC\n\nMessage :\n${d.message || "—"}\n\n` +
              `Devis ${ref} créé en brouillon : https://gerer.aperoloc.fr/admin/devis/${qr.meta.last_row_id}`,
          });
        } catch (e) { /* l'e-mail ne doit jamais casser la demande */ }
        return html(layout("Merci", `<div class="card" style="max-width:520px;margin:3rem auto;text-align:center">
<div class="alert alert--ok" style="font-size:1.05rem">Merci ${esc(d.first1)} !</div>
<p>Votre demande est bien partie — on vous répond personnellement très vite (souvent sous 24&nbsp;h).</p>
<p class="mut" style="margin-top:1rem">Votre événement est proche ? Un WhatsApp au 07 71 10 67 10 va encore plus vite.</p>
<a class="btn btn--ghost" style="margin-top:1rem" href="https://www.aperoloc.fr/">Retour au site</a></div>`));
      }

      return html("Page introuvable", 404);
    } catch (e) {
      return html(layout("Erreur", `<div class="card"><h1>Oups</h1><p class="mut">${esc(e.message)}</p></div>`), 500);
    }
  },
};

/* ---------- sous-fonctions (déclarées après mais hoistées) ---------- */
async function getReglages(env) {
  const rows = await env.DB.prepare("SELECT k,v FROM settings").all();
  const o = { acompte_pct: 30, fidelite_seuil: 5, fidelite_remise: 10, nom: "Apéro'Loc", siret: "108 863 135 00019", tel: "07 71 10 67 10", mail: "contact@aperoloc.fr" };
  for (const r of rows.results) o[r.k] = r.v;
  return o;
}
function errPage(msg, nav) { return nav + `<div class="card"><h1>Erreur</h1><p>${esc(msg)}</p></div>`; }

function ficheClientHTML(c) {
  const v = k => esc(c[k] || "");
  return `<form method="post" class="card" style="max-width:720px">
<h1>${c.id ? "Fiche client" : "Nouveau client"}</h1>
<div class="row"><div><label>Prénom organisateur *</label><input name="first1" value="${v("first1")}" required></div>
<div><label>Nom *</label><input name="last1" value="${v("last1")}" required></div></div>
<div class="row"><div><label>2e prénom</label><input name="first2" value="${v("first2")}"></div>
<div><label>2e nom</label><input name="last2" value="${v("last2")}"></div></div>
<div class="row"><div><label>Téléphone</label><input name="phone" value="${v("phone")}"></div>
<div><label>E-mail</label><input name="email" type="email" value="${v("email")}"></div></div>
<div class="row"><div style="flex:2"><label>Adresse</label><input name="address" value="${v("address")}"></div>
<div><label>Code postal</label><input name="cp" value="${v("cp")}"></div>
<div><label>Ville</label><input name="city" value="${v("city")}"></div></div>
<label>Notes</label><textarea name="notes" rows="2">${v("notes")}</textarea>
<button class="btn btn--or" style="margin-top:.8rem">Enregistrer</button></form>`;
}

function devisFormHTML({ clients, reglages, q = null, client = null, erreur }) {
  const items = q ? JSON.parse(q.items_json || "[]") : [{ label: "Mange-debout (avec housse stretch)", qty: 4, prix: 6 }];
  const seuil = Number(reglages.fidelite_seuil || 5), remiseDef = Number(reglages.fidelite_remise || 10);
  const lignesHTML = arr => arr.map(it => `<div class="row ligne" style="margin:.3rem 0">
<div style="flex:3"><input name="label[]" value="${esc(it.label)}" placeholder="Désignation" required></div>
<div style="flex:0 1 90px"><input name="qty[]" type="number" min="0" step="1" value="${Number(it.qty) || 1}"></div>
<div style="flex:0 1 120px"><input name="prix[]" type="number" min="0" step="0.01" value="${Number(it.prix) || 0}"></div>
<div style="flex:0 1 110px;align-self:center"><button type="button" class="btn btn--sm btn--ghost" onclick="this.closest('.ligne').remove()">Retirer</button></div></div>`).join("");
  const v = k => esc(q ? (q[k] ?? "") : "");
  const eligFide = client && (client.loyalty_count || 0) >= seuil;
  const lienSign = q && q.token ? "https://gerer.aperoloc.fr/d/" + q.token : "";
  const telNum = client && client.phone ? client.phone.replace(/\D/g, "").replace(/^0(\d)/, "33$1") : "";
  const waLien = telNum && lienSign ? "https://wa.me/" + telNum + "?text=" + encodeURIComponent("Bonjour " + (client.first1 || "") + ", voici votre devis Apéro'Loc " + q.ref + " : " + lienSign + " — vous pouvez le consulter et le signer en ligne. À très vite !") : "";
  const remiseV = q ? (q.remise_pct || 0) : (eligFide ? remiseDef : 0);
  return `${erreur ? `<div class="alert alert--err">${esc(erreur)}</div>` : ""}
${q && q.token ? `<div class="card noimp" style="max-width:860px">
<h2>Envoyer ce devis au client</h2>
<div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:.5rem;align-items:center">
${waLien ? `<a class="btn btn--sm btn--wa" target="_blank" rel="noopener" href="${waLien}">Envoyer par WhatsApp</a>` : `<span class="mut">WhatsApp : pas de numéro client</span>`}
${client && client.email ? `<form method="post" action="/admin/devis/${q.id}/envoi" style="display:inline"><button class="btn btn--sm">Envoyer par e-mail (${esc(client.email)})</button></form>` : `<span class="mut">E-mail : pas d'adresse client</span>`}
<button type="button" class="btn btn--sm btn--ghost" onclick="window.print()">Télécharger (Imprimer → PDF)</button>
</div>
<p class="mut" style="margin-top:.5rem;word-break:break-all">Lien de signature : <code>${lienSign}</code></p></div>` : ""}
<form method="post" class="card" style="max-width:860px">
<h1>${q ? "Devis " + esc(q.ref || "#" + q.id) : "Nouveau devis"}</h1>
<div class="row"><div><label>Client</label><select name="client_id">
<option value="">— choisir un client —</option>
${clients.map(c => `<option value="${c.id}" ${q && q.client_id === c.id ? "selected" : ""}>${esc(c.first1 || "")} ${esc(c.last1 || "")} (${c.loyalty_count}/${seuil})</option>`).join("")}
</select>${eligFide ? `<p class="mut" style="margin-top:.3rem">🎁 Fidélité atteinte : remise ${remiseDef} % pré-remplie.</p>` : ""}</div>
<div><label>Date de l'événement</label><input name="event_date" type="date" value="${v("event_date")}"></div>
<div><label>Lieu / adresse</label><input name="event_address" value="${v("event_address")}"></div></div>
<h2>Lignes du devis</h2>
<div id="lignes">${lignesHTML(items)}</div>
<div style="display:flex;gap:.4rem;flex-wrap:wrap;margin:.5rem 0">
<button type="button" class="btn btn--sm btn--ghost ajout" data-l="Mange-debout (avec housse stretch)" data-q="4" data-p="6">+ Mange-debout 6 €</button>
<button type="button" class="btn btn--sm btn--ghost ajout" data-l="Fontaine à punch" data-q="1" data-p="60">+ Fontaine 60 €</button>
<button type="button" class="btn btn--sm btn--ghost ajout" data-l="L'Essentielle (fontaine + 4 mange-debout)" data-q="1" data-p="70">+ Formule 70 €</button>
<button type="button" class="btn btn--sm btn--ghost ajout" data-l="L'Inoubliable (livraison offerte &lt; 50 km)" data-q="1" data-p="200">+ Formule 200 €</button>
<button type="button" class="btn btn--sm btn--ghost ajout" data-l="Livraison (0,50 €/km aller-retour)" data-q="0" data-p="0.5">+ Livraison km</button>
<button type="button" class="btn btn--sm btn--ghost" id="ajoutligne">+ Ligne libre</button></div>
<div class="row" style="margin-top:.9rem"><div><label>Remise (%)</label><input name="remise_pct" id="remise" type="number" min="0" max="100" step="0.5" value="${remiseV}"></div>
<div><label>Acompte (%) — vide = réglage</label><input name="acompte_pct" type="number" min="0" max="100" value="${q && q.acompte_pct != null ? esc(q.acompte_pct) : ""}"></div>
<div style="flex:0 1 200px;align-self:end"><div class="tuile" style="box-shadow:none;background:#fdf3e3"><b id="total">—</b><span>Total TTC estimé</span></div></div></div>
<label>Notes internes</label><textarea name="notes" rows="2">${v("notes")}</textarea>
<button class="btn btn--or" style="margin-top:.9rem">Enregistrer le devis</button></form>
<script>
(function(){
  var mod = document.createElement('template');
  mod.innerHTML = '<div class="ligne row" style="margin:.3rem 0"><div style="flex:3"><input name="label[]" placeholder="Désignation" required></div><div style="flex:0 1 90px"><input name="qty[]" type="number" min="0" step="1" value="1"></div><div style="flex:0 1 120px"><input name="prix[]" type="number" min="0" step="0.01" value="0"></div><div style="flex:0 1 110px;align-self:center"><button type="button" class="btn btn--sm btn--ghost" onclick="this.closest(\\'.ligne\\').remove();calc()">Retirer</button></div></div>';
  document.getElementById('ajoutligne').addEventListener('click', function(){ document.getElementById('lignes').appendChild(mod.content.cloneNode(true)); calc(); });
  document.querySelectorAll('.ajout').forEach(function(b){ b.addEventListener('click', function(){
    var l = mod.content.cloneNode(true).querySelector('.ligne');
    var inps = l.querySelectorAll('input');
    inps[0].value = b.dataset.l; inps[1].value = b.dataset.q; inps[2].value = b.dataset.p;
    document.getElementById('lignes').appendChild(l); calc();
  }); });
  function calc(){
    var t = 0;
    document.querySelectorAll('#lignes .ligne').forEach(function(l){
      var inputs = l.querySelectorAll('input');
      t += (Number(inputs[1].value) || 0) * (Number(inputs[2].value) || 0);
    });
    var r = Number(document.getElementById('remise').value) || 0;
    t = t * (1 - r / 100);
    document.getElementById('total').textContent = t.toLocaleString('fr-FR', {style:'currency',currency:'EUR'});
  }
  document.getElementById('lignes').addEventListener('input', calc);
  document.getElementById('remise').addEventListener('input', calc);
  calc();
})();
</script>`;
}

function clientPageDevis(q, client, reglages, erreur) {
  const items = JSON.parse(q.items_json || "[]");
  const acc = acompteDe(q, reglages);
  const signe = !["envoye", "brouillon"].includes(q.status);
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Votre devis ${esc(q.ref || "")} — Apéro'Loc</title><style>${CSS}</style></head><body>
<div class="top"><div class="wrap" style="width:100%"><a class="brand" href="/"><i>Apéro'</i>Loc</a></div></div>
<div class="wrap"><div class="card" style="max-width:640px;margin:1.6rem auto">
<h1>Votre devis ${esc(q.ref || "")}</h1>
${erreur ? `<div class="alert alert--err">${esc(erreur)}</div>` : ""}
<p>${client ? "Bonjour " + esc(client.first1 || "") + " " + esc(client.last1 || "") + ",<br>" : ""}Événement prévu le <b>${fdate(q.event_date)}</b>${q.event_address ? " — " + esc(q.event_address) : ""}</p>
<table>${items.map(it => `<tr><td>${esc(it.label)} × ${esc(it.qty)}</td><td style="text-align:right">${money(it.total)}</td></tr>`).join("")}
${q.remise_pct ? `<tr><td>Remise fidélité ${esc(q.remise_pct)} %</td><td style="text-align:right">— déjà appliquée</td></tr>` : ""}
<tr><td><b>TOTAL TTC</b></td><td style="text-align:right"><b>${money(q.total)}</b></td></tr>
<tr><td class="mut">Acompte à la signature</td><td class="mut" style="text-align:right">${money(acc)}</td></tr></table>
${signe ? `<div class="alert alert--ok">Ce devis est <b>${STATUTS[q.status].toLowerCase()}</b>${q.signed_name ? " — signé par " + esc(q.signed_name) + " le " + fdate(q.signed_at) : ""}.</div>` : `
<form method="post" style="margin-top:1rem"><label>Votre nom et prénom</label><input name="nom" required placeholder="Prénom Nom">
<label style="display:flex;gap:.5rem;align-items:start;font-weight:400"><input type="checkbox" name="accord" style="width:auto;margin-top:.35rem"> J'accepte ce devis et les conditions générales (bon pour accord) — les boissons fraîches commandées ne sont pas remboursables en cas d'annulation</label>
<button class="btn btn--or" style="margin-top:.8rem">Signer le devis</button></form>`}
<p class="mut" style="margin-top:1rem">Des questions ? <a href="https://wa.me/33771106710">WhatsApp 07 71 10 67 10</a></p>
</div></div></body></html>`;
}

function pageDemandeDevis(reglages, erreur) {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Demande de devis — Apéro'Loc</title><style>${CSS}
.hero-simple{background:#1e2a44;color:#fff;padding:1.4rem 0;text-align:center}
.hero-simple h1{color:#fff;margin:0}
.form-site .card{max-width:640px;margin:1.4rem auto}
</style></head><body>
<div class="hero-simple"><div class="wrap"><a class="brand" href="https://www.aperoloc.fr/" style="color:#fff"><i style="color:#f7941d;font-style:normal">Apéro'</i>Loc</a>
<h1 style="font-size:1.2rem;margin-top:.3rem">Demande de devis gratuit</h1></div></div>
<div class="form-site"><form method="post" class="card">
<style>.opt{display:flex;gap:.6rem;align-items:center;border:1.5px solid #d9cfba;border-radius:10px;padding:.65rem .85rem;margin:.45rem 0;cursor:pointer;font-weight:700}
.opt:has(input:checked){border-color:#f7941d;box-shadow:0 0 0 3px rgba(247,148,29,.15)}
.opt small{display:block;font-weight:400;color:#667085}</style>
<fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:700;margin-bottom:.3rem">Votre formule</legend>
<label class="opt"><input type="radio" name="formule" value="alacarte" onchange="document.getElementById('bloc-unite').style.display=''"> À la carte <small>mange-debout, fontaine… vous composez</small></label>
<label class="opt"><input type="radio" name="formule" value="essentielle" onchange="document.getElementById('bloc-unite').style.display='none'"> L'Essentielle — 70 € <small>fontaine à punch + 4 mange-debout</small></label>
<label class="opt"><input type="radio" name="formule" value="inoubliable" onchange="document.getElementById('bloc-unite').style.display='none'"> L'Inoubliable — 200 € <small>la grosse prestation · livraison offerte ≤ 50 km</small></label>
<div id="bloc-unite" style="display:none;border:1.5px dashed #d9cfba;border-radius:10px;padding:.5rem .9rem .9rem;margin-top:.4rem">
<label class="check"><input type="checkbox" name="want_md" value="oui" onchange="document.getElementById('q-md').style.display=this.checked?'':'none'"> <b>Des mange-debout&nbsp;?</b>&nbsp;<small style="font-weight:400;color:var(--muted)">5 € l'unité, 6 € avec housse</small></label>
<div id="q-md" style="display:none;margin:.2rem 0 .5rem 1.6rem">
  <div class="row">
    <div><label for="nb_md">Combien&nbsp;?</label><input id="nb_md" name="nb_md" type="number" min="1" value="4"></div>
    <div><label>Couleur des housses stretch&nbsp;?</label>
      <div style="display:flex;gap:1rem;flex-wrap:wrap;padding:.35rem 0">
        <label style="font-weight:400;display:flex;gap:.4rem;align-items:center"><input type="radio" name="housse" value="noire" checked style="width:auto"> Noire</label>
        <label style="font-weight:400;display:flex;gap:.4rem;align-items:center"><input type="radio" name="housse" value="blanche" style="width:auto"> Blanche</label>
        <label style="font-weight:400;display:flex;gap:.4rem;align-items:center"><input type="radio" name="housse" value="non" style="width:auto"> Sans housse</label>
      </div>
    </div>
  </div>
</div>
<label class="check"><input type="checkbox" name="want_font" value="oui"> <b>Une fontaine à punch&nbsp;?</b>&nbsp;<small style="font-weight:400;color:var(--muted)">60 € — un seul modèle disponible, réservez-la vite</small></label>
<label for="autre" style="margin-top:.7rem">Autre chose&nbsp;?</label>
<input id="autre" name="autre" placeholder="Punch, glaçons, vaisselle, décor… dites-nous tout">
</div>
</fieldset>
${erreur ? `<div class="alert alert--err">${esc(erreur)}</div>` : ""}
<p class="mut">Tous nos prix sont TTC, devis gratuit et sans engagement — réponse en général sous 24&nbsp;h.</p>
<div class="row"><div><label>Prénom *</label><input name="first1" required></div>
<div><label>Nom *</label><input name="last1" required></div></div>
<div class="row"><div><label>Téléphone *</label><input name="phone" required></div>
<div><label>E-mail</label><input name="email" type="email"></div></div>
<div class="row"><div><label>Date de l'événement</label><input name="date" type="date"></div>
<div><label>Lieu / commune</label><input name="lieu"></div>
<div><label>Nombre de convives</label><input name="convives" type="number" min="0"></div></div>
<label>Votre message (matériel souhaité, formules, questions…)</label>
<textarea name="message" rows="4" placeholder="Ex : formule complète 70 € + punch 20 L pour 30 personnes, jardin à Outreau…"></textarea>
<input type="hidden" name="v" value="2"><input type="text" name="site" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
<button class="btn btn--or" style="margin-top:1rem;font-size:1rem">Envoyer ma demande</button>
<p class="mut" style="margin-top:.8rem">Ou directement : 07 71 10 67 10 · WhatsApp · ${esc(reglages.mail)}</p>
</form></div></body></html>`;
}

async function enregistrerDevis(env, f, qExistante) {
  const labels = f.getAll("label[]"), qtys = f.getAll("qty[]"), prix = f.getAll("prix[]");
  const items = [];
  for (let i = 0; i < labels.length; i++) {
    const label = String(labels[i] || "").trim();
    if (!label) continue;
    items.push({ label, qty: Number(qtys[i]) || 1, prix: Number(prix[i]) || 0 });
  }
  if (!items.length) return { ok: false, erreur: "Ajoutez au moins une ligne au devis." };
  const brut = calcItems(items);
  const remisePct = Math.max(0, Math.min(100, Number(f.get("remise_pct")) || 0));
  const total = Math.round(brut * (1 - remisePct / 100) * 100) / 100;
  const clientId = Number(f.get("client_id")) || null;
  const acomptePct = f.get("acompte_pct") !== null && String(f.get("acompte_pct")).trim() !== "" ? Number(f.get("acompte_pct")) : null;
  const evDate = String(f.get("event_date") || "").trim() || null;
  const evAddr = String(f.get("event_address") || "").trim() || null;
  const notes = String(f.get("notes") || "").trim() || null;
  if (qExistante) {
    await env.DB.prepare("UPDATE quotes SET client_id=?,items_json=?,total=?,remise_pct=?,acompte_pct=?,event_date=?,event_address=?,notes=? WHERE id=?")
      .bind(clientId, JSON.stringify(items), total, remisePct, acomptePct, evDate, evAddr, notes, qExistante.id).run();
    return { ok: true, id: qExistante.id };
  }
  const n = await env.DB.prepare("SELECT COUNT(*)+1 x FROM quotes").first();
  const ref = `DEV-${new Date().getFullYear()}-${String(n.x).padStart(3, "0")}`;
  const r = await env.DB.prepare("INSERT INTO quotes (ref,client_id,items_json,total,remise_pct,acompte_pct,event_date,event_address,notes) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(ref, clientId, JSON.stringify(items), total, remisePct, acomptePct, evDate, evAddr, notes).run();
  return { ok: true, id: r.meta.last_row_id };
}
