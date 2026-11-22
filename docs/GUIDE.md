# Guide — personnaliser, dupliquer, mettre en ligne

## 1. Personnaliser une boutique

Tout ce que le commerçant change au quotidien se fait dans le **back-office → Paramètres**, sans toucher au code :

| Élément | Où |
|---|---|
| Nom, slogan, logos (fond clair / fond sombre) | Paramètres → Identité |
| Couleurs (principale, enseigne, accroche) | Paramètres → Couleurs |
| Téléphone, WhatsApp, e-mail, adresse, horaires, lien Maps | Paramètres → Coordonnées |
| Zones, frais, seuil de livraison offerte, délai | Paramètres → Livraison |
| Messages du bandeau | Paramètres → Bandeau du haut |
| CGV, mentions légales, retours, confidentialité | Paramètres → Textes légaux |
| Produits, photos, prix, promotions, stock, variantes | Produits |
| Rayons, ordre, filtres du rayon | Rayons |

Ce qui se règle dans le code, une fois par boutique, dans `config/store.config.ts` :
bannières d'accueil (`heroSlides`), tuiles promotionnelles (`promoTiles`), seuil « Petits prix » (`budgetMax`), arguments de réassurance, mode démonstration, nom de domaine.

Règle : n'afficher que ce qui est vrai pour le magasin (garanties, délais, promotions).

## 2. Créer une nouvelle boutique

```bash
npm run store:create -- --slug=electro-casa --name="Electro Casa" --theme=rouge --empty-catalog
```

Options : `--short`, `--tagline`, `--theme=bleu|rouge|orange|vert|noir|classique`, `--accent=#RRGGBB`, `--admin=email`, `--domain=…`, `--out=dossier`, `--empty-catalog`, `--demo`.

Le script crée `../boutiques/<slug>/` avec :

- une copie du code (sans secrets, sans base, sans `node_modules`) ;
- `config/store.overrides.json` : nom, couleurs, domaine ;
- `.env.local` : `SESSION_SECRET` et mot de passe administrateur **générés pour cette boutique** ;
- son propre dépôt Git.

Ensuite : `npm install`, `npm run dev`, puis logo et coordonnées dans le back-office.

Catalogue du client : saisie dans le back-office, ou `npm run catalog:import -- --source=https://site-du-client` (site au même format), ou fichiers `catalog/data/*.json` puis `npm run db:setup` sur une base vide.

### Isolation entre clients

Une boutique = un dossier + un dépôt + un `.env.local` + une base + un projet d'hébergement.
Ne jamais réutiliser une `DATABASE_URL` ni un `SESSION_SECRET` d'un client à l'autre : une session signée pour une boutique ne doit pas ouvrir le back-office d'une autre.

### Récupérer une amélioration du modèle maître

Dans le dépôt de la boutique : `git remote add modele <url-du-modele>` puis `git pull modele main`. Les réglages propres à la boutique vivent dans `store.overrides.json`, `.env.local` et la base : ils ne sont pas écrasés.

## 3. Mettre en ligne

L'application est un site Next.js avec un serveur : il lui faut un hébergement Node.js et une base PostgreSQL. Un hébergement de fichiers statiques ou un simple import de ZIP ne suffit pas (le back-office et les commandes ont besoin du serveur).

### Vercel (recommandé)

1. Créer un projet Vercel par boutique, et une base PostgreSQL pour ce projet (Vercel → Storage → Neon). `DATABASE_URL` est alors ajoutée au projet.
2. Ajouter les variables `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STORE_DOMAIN`.
3. `vercel deploy --prod`. Le build exécute `npm run db:setup` (tables, catalogue de départ, administrateur) puis compile le site.
4. Rendre le lien public si besoin : Project → Settings → Deployment Protection.
5. Brancher le nom de domaine : Project → Settings → Domains, puis mettre à jour `STORE_DOMAIN`.

Sans `DATABASE_URL`, le site démarre sur une base temporaire en mémoire : acceptable pour montrer le design, pas pour un vrai magasin (un bandeau rouge le signale dans le back-office).

### VPS

```bash
npm ci && npm run db:setup && npm run build && npm start   # port 3000, derrière Nginx/Caddy en HTTPS
```

### Passer une démo en vrai magasin

1. Compléter Admin → Paramètres : adresse, horaires, zones et frais de livraison, e-mail.
2. Compléter les mentions légales (forme juridique, registre du commerce, ICE, identifiant fiscal) et relire les quatre autres pages légales.
3. Vérifier prix et stocks réels de chaque produit (Admin → Produits).
4. Cliquer sur « Réinitialiser la démo » pour effacer les commandes fictives.
5. Sur l'hébergeur, définir `STORE_DEMO_MODE=false` puis redéployer : le bandeau démo disparaît, les commandes deviennent réelles et le site s'ouvre à Google (`robots.txt`, `sitemap.xml`).
6. Brancher le nom de domaine et mettre à jour `STORE_DOMAIN`.
7. Passer une vraie commande de contrôle, la retrouver dans Admin → Commandes, puis l'annuler.

### Sauvegarde, restauration et retour arrière

- **Sauvegarder la base** : `npm run db:backup` écrit `backups/sauvegarde-AAAA-MM-JJ-HHMM.json` (catalogue, commandes, réglages, comptes). Ce fichier contient des données clients : le garder hors du dépôt (le dossier `backups/` est ignoré par git) et hors de tout envoi.
- **Restaurer** : `npm run db:restore -- backups/<fichier>.json --confirm`. Cette commande remplace tout le contenu de la base ; faire une sauvegarde juste avant.
- **Neon** conserve en plus un historique permettant de revenir à un instant précis (console Neon → Branches → Restore).
- **Revenir à la version précédente du site** : `vercel rollback` (ou Vercel → Deployments → version voulue → Promote). Le code change, la base reste telle quelle : les modifications de schéma sont uniquement additives.
- **Avant chaque mise en ligne** : `npm test`, `npm run build`, `npm start` puis `npm run test:e2e`.

## 4. Sécurité

- Une même validation de commande ne crée jamais deux commandes (identifiant de demande unique), même en cas de double clic ou de réseau instable.
- Les commandes sont limitées à 6 par demi-heure et par connexion, 4 par numéro de téléphone (`ORDER_LIMIT_PER_IP`, `ORDER_LIMIT_PER_PHONE`).
- En-têtes HTTP : politique de contenu (aucun script tiers), HSTS, protection contre l'encadrement, `nosniff`.

- Mots de passe hachés (scrypt), session par cookie `httpOnly` signé, 5 tentatives de connexion par quart d'heure.
- Chaque page et chaque action du back-office revérifie la session côté serveur.
- Toutes les données reçues sont validées côté serveur ; le total d'une commande est recalculé depuis la base, jamais depuis le navigateur.
- Le stock est décrémenté dans la même transaction que la commande ; une annulation le restitue.
- Secrets uniquement dans `.env.local` ou les variables de l'hébergeur ; `.env*` et `.data` sont ignorés par Git et absents du ZIP.
- En mode démonstration : commandes marquées « fictives », aucun message envoyé, site exclu des moteurs de recherche.
