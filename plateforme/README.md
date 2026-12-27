# Plateforme Apéro'Loc (comme celle de la box)

Application Cloudflare Workers + D1 hébergée sur `gerer.aperoloc.fr` (sous-domaine de la zone).
Le site vitrine reste statique sur GitHub Pages ; la plateforme gère le commercial.

## Périmètre (reprise de la chaîne pa-creation, adaptée)

1. **Comptes** — administrateur (Louis) + clients. Le client s'inscrit ou est créé par Louis.
2. **Clients / utilisateurs** — fiche : nom, 2e contact, tél, mail, adresse, notes, compteur de locations.
3. **Devis en ligne** — lignes (mange-debout, fontaine, formule 70/200 €, punch, livraison), total TTC,
   remise %, statut (brouillon → envoyé → signé → acompte → payé → rendu), référence DEV-AAAA-NNN,
   lien de signature « bon pour accord » pour le client.
4. **Contrats** — généré depuis le devis signé, reprenant le texte du Contrat V4 (12 articles + article boissons),
   signature électronique (nom + case), copie PDF-like imprimable.
5. **Acompte** — montant paramétrable (ex. 30 %) affiché au client après signature ;
   encaissement = encaissement chèque/espèces (pas de CB prévue par Louis), marqué « acompte reçu » par Louis.
6. **Fidélité** — compteur de locations PAYÉES + RENDUES par client ; au 5e location suivante,
   remise automatique 10 % proposée à la création du devis. Carte fidélité : « X locations avant la remise » (5 - compteur).
7. **Carte dans le wallet** — bouton « Ajouter à mon wallet » :
   - **Google Wallet** (jeton JWT, gratuit, fonctionne sur Android ET sur l'app Google Wallet iOS) :
     carte de fidélité générique, logo, compteur « N locations restantes », code = lien court /fidelite/TOKEN.
   - **Apple Wallet (.pkpass)** : exige un compte Apple Developer à 99 $/an pour signer les passes — DÉCISION EN ATTENTE.
     Sans cela : lien + QR code vers la page /fidelite/TOKEN (toujours possible d'épingler sur l'écran d'accueil).
8. **Page fidélité publique** — /fidelite/TOKEN : progres 0-5, design crème/nuit/or, bouton wallet.

## Décisions en attente

- [ ] Compte Cloudflare pour la plateforme : **le compte de Louis à créer** (recommandé, il gère tout)
      ou provisoire sur le compte de Paul (transfert ensuite). La zone aperoloc.fr est pour l'instant chez Paul.
- [ ] Apple Developer (99 $/an) pour le vrai pass Apple Wallet : oui / non.
- [ ] Taux d'acompte par défaut (30 % ? 50 % ?).

## Structure

- `worker.js` — application (auth sessions signées, D1, rendu HTML serveur, style du site)
- `schema.sql` — base D1 `aperoloc-db`
- `wrangler.toml` — déploiement, D1, cron (relances devis)
- secrets : SESSION_SECRET, ADMIN_INIT_PASSWORD, (GOOGLE_WALLET_* quand branche)

## Deploy (quand compte décidé)

```
npx wrangler d1 create aperoloc-db
npx wrangler d1 execute aperoloc-db --remote --file=schema.sql
npx wrangler secret put SESSION_SECRET
npx wrangler deploy
```
Puis DNS : CNAME gerer → <worker> (zone aperoloc.fr) ou custom_domain.
