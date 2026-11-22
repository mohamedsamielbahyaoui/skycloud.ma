# Master Template e-commerce — consignes pour Claude

## 🏪 Ce dépôt = la boutique Nabil Store (à lire en premier)
- Site en ligne : https://nabil-store-ma.vercel.app · back-office `/admin` · projet Vercel `nabil-store` (équipe DIGITEX, scope `digitex4`).
- État complet, historique et reste à faire : **`docs/NABIL-STORE.md`**.
- Commandes fictives (420, déjà en ligne) : `data/demo/` (JSON + CSV), rechargeables avec `npm run demo:import`.
- Ne jamais écrire d'identifiant ou de mot de passe dans le dépôt.

- Langue : répondre en français, avec grands titres et emojis, explications claires.
- Économie de tokens : pas d'audit exhaustif, pas d'agents parallèles, travailler par étapes validées.
- Personnalisation boutique : back-office `/admin/parametres` ; valeurs de départ dans `config/store.config.ts` ; catalogue de départ `catalog/data/*.json`.
- Vérifier avant de livrer : `npm test`, `npm run build`, puis `npm start` + `npm run test:e2e`.
- Nouvelle boutique : `npm run store:create -- --slug=… --name="…"` (voir `docs/GUIDE.md`).
- Import catalogue : `NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt node scripts/import-catalog.mjs --source=https://...`

## Déploiement (à faire pour CHAQUE site : toujours fournir un lien public)
Le jeton Vercel est injecté par le proxy de l'environnement cloud : utiliser un jeton factice.

```bash
npm i -g vercel@latest
export NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt
T=proxyinjected000000000000
vercel project add <nom-projet> --scope digitex4 --token $T   # une seule fois par site
vercel link --yes --project <nom-projet> --scope digitex4 --token $T
vercel deploy --prod --yes --token $T
```

Après la création d'un projet :
- framework Next.js : déjà fixé par `vercel.json`.
- Rendre le lien public (Vercel protège par défaut) :
  `vercel api /v9/projects/<nom-projet> --scope digitex4 -X PATCH --input <(echo '{"ssoProtection":null}') --token $T`
- Vérifier avec `curl -s -o /dev/null -w '%{http_code}' https://<nom-projet>.vercel.app` (doit renvoyer 200).

Chaque projet a besoin d'une base PostgreSQL (`DATABASE_URL`) et des variables `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (`vercel env add`). Le build Vercel lance `npm run vercel-build`.

Démo actuelle : https://sabir-demo.vercel.app (projet `sabir-demo`, équipe DIGITEX).
