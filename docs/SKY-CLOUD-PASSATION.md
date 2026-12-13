# ☁️ Sky Cloud : dossier de passation (mise en ligne Cloudflare)

> Pour Claude : réponds en français, avec titres et emojis. L'utilisateur n'est pas technique :
> guide-le une action à la fois et dis-lui à chaque étape ce que tu fais.
> Aucun mot de passe ni clé dans ce fichier ni dans le dépôt.

## 🎯 Objectif
Publier la boutique **Sky Cloud** sur **Cloudflare Workers**, dans le compte Cloudflare
**« Hamzadouiri22@gmail.com's Account »**, puis donner le lien du site et du back-office.

La connexion Cloudflare de l'utilisateur (mohamedsamielbahyaoui@gmail.com) est **membre, avec tous les droits,
du compte de Hamza**. Son propre compte (« Default account ») héberge son site digitex.
**Tout doit être créé dans le compte de Hamza** : ses limites et sa facturation sont séparées.

## 📦 Le code (prêt et testé)
- Dépôt : `mohamedsamielbahyaoui/site-e-commerce-v2`, branche **`boutique-douiri-info`**.
- OpenNext (le vrai Next.js sur Workers), déjà configuré, voir **`docs/CLOUDFLARE.md`** :
  `wrangler.jsonc` (Worker `sky-cloud`), `open-next.config.ts`, scripts `cf:build` / `cf:preview` / `cf:deploy`,
  `src/lib/db.ts` (une connexion PostgreSQL par requête sur Workers, sinon erreurs 500).
- Base passée de PostgreSQL à D1 (SQLite), photos dans R2 : tests unitaires 40/40, build Next.js et build Workers OK.
  Le test e2e navigateur (`tests/e2e/parcours.mjs`) reste à lancer : Playwright n'est pas installé dans le dépôt.
- Le test unitaire `tests/demo-orders.test.ts` est instable (données aléatoires), sans lien avec Cloudflare.

## 🚀 Étapes de mise en ligne
1. `npx wrangler whoami` : vérifier la connexion et que le compte de Hamza est visible.
   Publier **dans ce compte** : `account_id` dans `wrangler.jsonc` ou variable `CLOUDFLARE_ACCOUNT_ID`.
2. **Base de données : D1 + R2, comme Digitex** (dans le compte de Hamza) :
   - `npx wrangler d1 create sky-cloud-db` puis mettre l'`database_id` dans `wrangler.jsonc` ;
   - `npx wrangler r2 bucket create sky-cloud-media` ;
   - `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run d1:init` puis `npx wrangler d1 execute sky-cloud-db --remote --file=.data/d1-init.sql`
     (tables, catalogue de démo de 51 produits, compte admin). Détail : `docs/CLOUDFLARE.md`.
3. Secret du Worker : `SESSION_SECRET` (32 caractères aléatoires min.) avec `npx wrangler secret put SESSION_SECRET`.
4. `npm run cf:deploy`, puis vérifier `sky-cloud.<sous-domaine>.workers.dev` : accueil, /boutique, /devis,
   /devis-cameras, /admin. Lancer le test e2e contre cette adresse.
5. **Vérifier le nom et le logo** : les réglages enregistrés dans le back-office (Paramètres) passent avant
   `config/store.overrides.json`. Si « Douiri Info » apparaît : Paramètres → Identité → nom « Sky Cloud »,
   logos `/brand/logo-v3.png (PC) et /brand/logo-compact-v3.png (téléphone)` (clair) et `/brand/logo-blanc-v3.png` (sombre).
6. Donner à l'utilisateur : lien du site, lien /admin, e-mail admin, et le mot de passe admin généré
   (dans la conversation seulement, jamais dans le dépôt).

## 🏪 La boutique (client : Hamza, magasin d'informatique)
- Nom : **Sky Cloud** (anciennement « Douiri Info » sur Google). Slogan : « Matériel informatique à Tamesna ».
- Adresse : Magasin 11, Amal 1 phase 3, Imm. 9, Tamesna 12150. Téléphone et WhatsApp : 06 72 49 22 86.
- Instagram : https://www.instagram.com/douiri.info/
- Google Maps : https://maps.app.goo.gl/aMr8hwta8rw7hLSc7 (4,0 sur 5, 6 avis ; 5 avis positifs affichés,
  sans étoiles par avis car inconnues).
- Livraison : Tamesna / Témara 20 DH, autres villes 40 DH, retrait gratuit en magasin. Paiement à la livraison.
  Aucune mention de retours.
- Couleurs : bleu #1565C0, bleu nuit #0B1426, accroche cyan #00B8D4. Mode démo activé.
- **Logo officiel** (nuage + « S », circuit) : `public/brand/logo-v3.png (PC) et /brand/logo-compact-v3.png (téléphone)`, `public/brand/logo-blanc-v3.png`,
  `public/brand/sky-cloud-logo.png` (carré), `src/app/icon.png`, `src/app/apple-icon.png`, `src/app/opengraph-image.png`.

## ✅ Fonctions déjà développées
- **Bon de commande A4** par commande : bouton dans le back-office → `/admin/bon/[id]`.
- **Devis PDF depuis le panier** : `/devis`, numéro DV-AAMM-0000, validité 15 jours, remise grosses commandes
  **provisoire** (−3 % dès 5 000 DH, −5 % dès 10 000 DH, réglage `quotes` dans `config/store.overrides.json`,
  à confirmer avec Hamza). Le devis arrive aussi dans le back-office → Messages.
- **Devis caméras de surveillance** : `/devis-cameras` → back-office → Messages.

## 🌐 Ancien hébergement (Vercel)
https://douiri-info.vercel.app : ancienne version (nom Douiri Info, sans devis, formulaire caméras ni logo).
Les publications Vercel sont bloquées (équipe en offre Hobby). On l'abandonne une fois Cloudflare en ligne.

## 📝 Ensuite
- Nom de domaine chez **Nindohost** (à choisir avec Hamza), DNS chez Cloudflare (compte de Hamza), branchement sur le Worker.
- E-mails automatiques avec **Resend** (à développer : la commande ne demande pas encore l'e-mail du client).
- Catalogue : 50 à 100 produits envoyés par Hamza sur WhatsApp (photo avec référence + prix).
- À recevoir de Hamza : CIN recto verso, avance de 500 DH, adresse Gmail du site, choix du nom de domaine.
- Conseiller à Hamza de renommer sa fiche Google en « Sky Cloud ».
- Avant l'ouverture réelle : supprimer les commandes fictives, `STORE_DEMO_MODE=false`,
  mentions légales (raison sociale, RC, ICE, IF) dans Paramètres.
