# 🏪 Nouveau magasin en 3 étapes

Le dépôt est un **modèle neutre** : « Votre boutique », un cadre « VOTRE LOGO », aucune coordonnée.
Pour chaque client, on crée **sa** boutique à partir du modèle, sans jamais modifier `main`.

> **Avec Claude** : ouvrez une nouvelle conversation avec ce dépôt et écrivez par exemple
> *« Crée la boutique Electro Casa : logo (pièce jointe), téléphone 06…, WhatsApp 06…, adresse …, lien Google Maps …,
> livraison Casablanca 25 DH / autres villes 45 DH, couleurs … »*. Claude suit ce guide et vous renvoie le lien.

---

## Étape 0 — Une branche par magasin

```bash
git checkout main && git pull
git checkout -b boutique-electro-casa      # boutique-<nom-court>
```

`main` reste le modèle : chaque magasin vit sur sa propre branche, avec son propre projet Vercel et sa propre base.

## Étape 1 — Remplir la fiche du magasin : `config/store.overrides.json`

| Champ | Exemple | Remarque |
|---|---|---|
| `identity.name` | `Electro Casa` | Nom affiché partout (site, back-office, Google, textes légaux) |
| `identity.shortName` | `Electro` | Version courte |
| `identity.tagline` | `Téléphonie et accessoires` | Slogan (bannière d'accueil, pied de page) |
| `theme.accent` / `dark` / `highlight` | `#C62828` / `#1A1A1A` / `#F4B32E` | Couleur principale, fond sombre, accroche |
| `contact.phone` | `06 12 34 56 78` | Vide = masqué |
| `contact.whatsapp` | `212612345678` | Format international sans `+` ni `0`. Vide = WhatsApp s'ouvre sans destinataire |
| `contact.email` | `contact@electrocasa.ma` | Facultatif |
| `contact.address` | `12 bd Zerktouni, Casablanca` | Adresse affichée |
| `contact.mapsUrl` | `https://maps.app.goo.gl/…` | Bouton « Itinéraire » (Google Maps → Partager → Copier le lien) |
| `contact.mapsQuery` | `33.5899,-7.6039` | Coordonnées GPS de la carte (clic droit sur le lieu dans Google Maps) |
| `contact.hours` | `[{ "days": "Lundi – Samedi", "time": "10h – 20h" }]` | Vide = encart masqué |
| `contact.social` | `{ "instagram": "https://instagram.com/…" }` | `instagram`, `facebook`, `tiktok`, `youtube` |
| `commerce.shippingZones` | `Casablanca` 25 DH, `Autres villes du Maroc` 45 DH | Nom, frais, livraison offerte dès (`freeAbove`) |
| `seo.title` / `seo.description` | | Texte affiché dans Google |
| `domain` | `electro-casa.vercel.app` | Adresse du site |
| `demoMode` | `true` pour la présentation, `false` pour la vraie boutique | |

Tout cela reste modifiable ensuite dans le back-office → **Paramètres**.

## Étape 2 — Le logo

1. Déposer deux fichiers dans `public/brand/` : `logo.png` (fond clair) et `logo-blanc.png` (fond sombre). Format horizontal, fond transparent.
2. Dans la fiche : `"logoLight": "/brand/logo.png"`, `"logoDark": "/brand/logo-blanc.png"`.

Sans logo, le cadre « VOTRE LOGO » reste affiché. Le logo peut aussi être envoyé depuis **Paramètres → Identité**.

## Étape 3 — Mettre en ligne et obtenir le lien

Commandes détaillées dans `CLAUDE.md` (section Déploiement). En résumé :

1. **Projet Vercel** dédié : `vercel project add electro-casa --scope digitex4`, puis `vercel link`.
2. **Base de données** propre au magasin : Vercel → projet → Storage → Neon (ajoute `DATABASE_URL`).
3. **Variables** : `SESSION_SECRET` (aléatoire, 32 caractères min.), `ADMIN_EMAIL`, `ADMIN_PASSWORD`.
4. **Publication** : `vercel deploy --prod` → tables, catalogue de démonstration et compte administrateur créés automatiquement.
5. **Lien public** : retirer la protection Vercel, puis vérifier `https://electro-casa.vercel.app` (code 200).

👉 Le lien à envoyer au client : `https://<projet>.vercel.app` (back-office : `/admin`).

---

## Pour une présentation (mode démo)

- Catalogue de démonstration (51 produits) déjà inclus.
- Tableau de bord vivant : back-office → Tableau de bord → **Générer des commandes fictives**, ou `npm run demo:import` (voir `data/demo/`).

## Avant l'ouverture réelle

1. Vrai catalogue : back-office (Produits, Import / export) ou `npm run catalog:import -- --source=https://…`.
2. Tableau de bord → **Tout supprimer** (commandes fictives).
3. `STORE_DEMO_MODE=false` sur Vercel, puis republier.
4. Mentions légales (raison sociale, RC, ICE) dans Paramètres → Textes légaux.
