# ☁️ Héberger une boutique sur Cloudflare Workers (OpenNext + D1 + R2)

Le site tourne avec le vrai Next.js, grâce à l'adaptateur **OpenNext pour Cloudflare** (`@opennextjs/cloudflare`).
La base de données est **Cloudflare D1** (SQLite) et les photos envoyées sont dans **Cloudflare R2**, comme Digitex.

## Fichiers
- `wrangler.jsonc` : nom du Worker, bindings `DB` (D1), `MEDIA` (R2), `ASSETS`, `IMAGES`.
- `db/schema.sql` : schéma SQLite complet (idempotent).
- `scripts/d1-init.ts` : génère `.data/d1-init.sql` (schéma + catalogue de départ + compte administrateur).
- `open-next.config.ts` : pas de cache persistant (chaque page relit la base : réglages et catalogue toujours à jour).
- `src/lib/db.ts` : D1 sur Workers (binding `DB`), SQLite local (`node:sqlite`) en développement et pour les tests.
- `src/lib/media-store.ts` : photos dans R2 (binding `MEDIA`), dans `.data/media` en développement.

## Commandes
| Commande | Rôle |
|---|---|
| `npm run cf:build` | Compile pour Workers (`.open-next/`) |
| `npm run d1:init` | Génère `.data/d1-init.sql` (exige `ADMIN_EMAIL` et `ADMIN_PASSWORD`) |
| `npm run cf:deploy` | Compile puis publie sur Cloudflare |

## Mise en place d'une boutique (une seule fois)
Dans le compte Cloudflare du client (ici : compte de Hamza), avec `npx wrangler login` :
1. `npx wrangler d1 create sky-cloud-db` : copier l'`database_id` affiché dans `wrangler.jsonc` (`REMPLACER-PAR-ID-D1`).
2. `npx wrangler r2 bucket create sky-cloud-media`.
3. Générer le fichier d'initialisation : `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run d1:init`.
4. L'envoyer dans D1 : `npx wrangler d1 execute sky-cloud-db --remote --file=.data/d1-init.sql`.
5. Secrets du Worker : `npx wrangler secret put SESSION_SECRET` (32 caractères aléatoires minimum).
6. Publier : `npm run cf:deploy`.

Le compte de la boutique doit être indiqué dans `wrangler.jsonc` (`account_id`) ou dans la variable `CLOUDFLARE_ACCOUNT_ID`.

## Mettre à jour une base existante
Le schéma est idempotent : rejouer `d1:init` ne touche pas aux données (les tables utilisent `IF NOT EXISTS`, le catalogue `ON CONFLICT DO NOTHING`).
Une modification de colonne demande une migration écrite à la main.

## Tester en local
- `npm run dev` : Next.js avec la base SQLite locale `.data/store.sqlite` (catalogue et compte admin créés au premier démarrage si `ADMIN_EMAIL` et `ADMIN_PASSWORD` sont définis).
- `npm test` : tests unitaires (commandes, stock, démo, médiathèque) sur une base SQLite en mémoire.
- `npm run cf:preview` : runtime Workers local (`workerd`). Sur certains postes Windows, il plante au démarrage (« overflowed its stack ») : dans ce cas, vérifier sur le déploiement.

## Limites connues
- D1 n'a pas de transactions interactives : les écritures qui doivent être atomiques (commandes, stock, retours, imports) sont envoyées en **lot** (`db.batch`), et un dépassement de stock (contrainte `CHECK (stock >= 0)`) annule tout le lot.
- Les dates sont stockées en texte ISO UTC. Les heures des graphiques (Maroc) utilisent un décalage fixe de +1 h.
