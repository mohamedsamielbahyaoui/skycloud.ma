# ☁️ Héberger une boutique sur Cloudflare Workers (OpenNext)

Le site tourne avec le vrai Next.js, grâce à l'adaptateur **OpenNext pour Cloudflare** (`@opennextjs/cloudflare`).
Vercel reste possible : rien ne change pour `npm run build` / `vercel deploy`.

## Fichiers
- `wrangler.jsonc` : nom du Worker, `nodejs_compat`, fichiers statiques, Cloudflare Images (`IMAGES`).
- `open-next.config.ts` : pas de cache persistant (chaque page relit la base : réglages et catalogue toujours à jour).
- `src/lib/db.ts` : sur Workers, **une connexion PostgreSQL par requête** (Workers interdit de partager une connexion entre deux requêtes).

## Commandes
| Commande | Rôle |
|---|---|
| `npm run cf:build` | Compile pour Workers (`.open-next/`) |
| `npm run cf:preview` | Compile puis lance le site dans le moteur Cloudflare local (http://localhost:8787) |
| `npm run cf:deploy` | Compile puis publie sur Cloudflare |

## Secrets du Worker (jamais dans le dépôt)
À définir une fois par boutique (`npx wrangler secret put NOM`) ou dans le tableau de bord Cloudflare → Worker → Settings → Variables :
- `DATABASE_URL` : base PostgreSQL de la boutique (Neon)
- `SESSION_SECRET` : 32 caractères aléatoires minimum
- `STORE_DOMAIN` (variable, facultative) : adresse publique du site

Les tables, le catalogue de départ et le compte administrateur se créent avec `scripts/db-setup.ts`
(`DATABASE_URL=… ADMIN_EMAIL=… ADMIN_PASSWORD=… npx tsx scripts/db-setup.ts`).

## Tester en local avec une vraie base
Créer un fichier `.dev.vars` (ignoré par git) :
```
DATABASE_URL=postgres://…
SESSION_SECRET=…
```
puis `npm run cf:preview` et `E2E_URL=http://localhost:8787 npm run test:e2e`.
