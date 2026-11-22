# Template site e-commerce — Master Template

Modèle unique de boutique en ligne pour magasins d'électronique, de téléphonie et d'accessoires au Maroc.
Une seule base de code ; chaque client obtient sa propre boutique indépendante (dossier, dépôt, secrets, base, déploiement).

Démo du modèle (neutre, sans magasin) → https://modele-boutique.vercel.app

**Nouveau magasin : voir [`docs/NOUVEAU-MAGASIN.md`](docs/NOUVEAU-MAGASIN.md)** (3 étapes).

## Ce que contient la boutique

**Côté client** : accueil, catalogue par rayons, recherche instantanée, filtres (marque, prix, stock, caractéristiques) et tri, fiches produit avec galerie, variantes et caractéristiques, panier, commande sur un seul écran sans compte, paiement à la livraison, frais par zone, liens WhatsApp, pages contact et informations, prix en dirhams.

**Back-office** (`/admin`) : connexion sécurisée, tableau de bord, commandes et statuts, produits (photos, prix, stock, promotions, variantes), rayons, paramètres du magasin (logo, couleurs, coordonnées, horaires, zones de livraison, textes légaux).

## Installation

Prérequis : Node.js 20 ou plus.

```bash
npm install
cp .env.example .env.local     # puis compléter SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run dev                    # http://localhost:3000 — back-office : /admin
```

Sans `DATABASE_URL`, une base PostgreSQL embarquée est créée dans `./.data` et remplie avec le catalogue de `catalog/data/`.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
|---|---|---|
| `SESSION_SECRET` | oui en production | Signature des sessions du back-office (32 caractères minimum) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | à la première installation | Premier compte administrateur |
| `DATABASE_URL` | oui en production | Base PostgreSQL de la boutique (une base par boutique) |
| `STORE_DOMAIN` | non | Nom de domaine public (liens, sitemap) |
| `STORE_DEMO_MODE` | non | `true` / `false` : force le mode démonstration |

## Commandes

| Commande | Effet |
|---|---|
| `npm run dev` / `npm run build` / `npm start` | Développement / build / production |
| `npm test` | Tests unitaires (commandes, stock, filtres, validation) |
| `npm run test:e2e` | Test de bout en bout dans un navigateur (application démarrée, Playwright requis) |
| `npm run db:setup` | Crée les tables, charge le catalogue de départ, crée l'administrateur |
| `npm run admin:create -- email "mot-de-passe"` | Ajoute un administrateur ou change son mot de passe |
| `npm run catalog:import -- --source=https://…` | Importe un catalogue public dans `catalog/data/` |
| `npm run store:create -- --slug=… --name="…"` | Génère une nouvelle boutique indépendante |
| `npm run zip` | ZIP de livraison du code dans `dist/` |

## Organisation

```
config/       valeurs de départ de la boutique (store.config.ts, store.overrides.json)
catalog/      catalogue de départ (JSON) ; photos dans public/catalog/
db/           schéma SQL
scripts/      création de boutique, base, import, ZIP
src/app/      pages : (shop) = boutique, admin = back-office
src/components/  composants réutilisables (shop, home, admin)
src/lib/      logique : catalogue, commandes, livraison, authentification, validation
tests/        tests unitaires et de bout en bout
docs/GUIDE.md personnalisation, nouvelle boutique, mise en ligne, sécurité
```
