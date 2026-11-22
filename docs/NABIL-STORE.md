# Nabil Store — fiche projet

- Site en ligne : https://nabil-store-ma.vercel.app (projet Vercel `nabil-store`, équipe DIGITEX)
- Base de données : PostgreSQL Neon `nabil-store-db`, reliée au projet Vercel (`DATABASE_URL`)
- Construit à partir du modèle maître (même code que SAB Technologie)

## Secrets à configurer (valeurs jamais dans le dépôt)
`DATABASE_URL`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STORE_DOMAIN`
(et `STORE_DEMO_MODE=false` au passage en vraie boutique).

## Lancer / publier
```bash
npm ci
npm run dev                      # http://localhost:3000 — back-office : /admin
npm test && npm run build        # vérifications
vercel deploy --prod             # le build Vercel lance « npm run vercel-build »
```

## Informations magasin intégrées
- Logo : `public/brand/nabil-lockup.png` (+ version blanche)
- Téléphone / WhatsApp : 06 22 07 74 48
- Adresse : Galerie Commerciale Al-Maârid, Sala Al Jadida — GPS 33.9997787,-6.7455237
- Livraison : Rabat, Témara, Sala Al Jadida 30 DH · autres villes 50 DH (à confirmer)

## Version complète (modèle « template-site-e-commerce »)
Intégrée le 22/11/2026 sans toucher au catalogue (produits, catégories, marques, photos) :
accès par rôles et invitations, double authentification, journal d'activité, statistiques, messages,
stock avec historique, codes promo, studio de l'accueil, médiathèque, fiches clients, import Excel annulable,
fiche produit enrichie (garantie, état, dates de promo, seuil d'alerte, traductions), FAQ, formulaire de contact,
réseaux sociaux (Instagram @nabil_store__ en pied de page).
Les nouvelles tables sont ajoutées automatiquement au déploiement (aucune donnée existante modifiée).

## Tableau de bord, statistiques et données de démonstration (22/11/2026)
- Graphiques : courbe du chiffre d'affaires (survol, clavier, tableau des données), tuiles avec variation
  vs période précédente et mini-courbe, statuts en barre segmentée, livraisons par zone, carte de chaleur jour × heure.
- Générateur de commandes fictives (encart « Données de démonstration » en bas du tableau de bord, mode démo +
  rôle Administrateur) : 420 commandes sur 8 mois, marquées « Fictive », sans toucher au stock ; bouton « Tout supprimer ».
- En ligne : 420 commandes fictives générées. Avant l'ouverture réelle : « Tout supprimer », puis `STORE_DEMO_MODE=false` sur Vercel.
- Copie dans le dépôt : `data/demo/commandes-fictives.json` (+ `.csv`), rechargeable avec `npm run demo:import`
  (export depuis le site : `/admin/export/demo`, connecté). Voir `data/demo/README.md`.
- Code : `src/lib/demo-orders.ts`, `src/lib/analytics.ts`, `src/components/admin/charts.tsx`, `src/components/admin/TrendChart.tsx`.

## Où se trouve quoi
- Code : ce dépôt, branche `main` (version à jour). Base de données : Neon `nabil-store-db` (produits, commandes, comptes).
  Site : projet Vercel `nabil-store`, publié avec `vercel deploy --prod` (voir CLAUDE.md).
- Catalogue de départ : `catalog/data/*.json` · commandes fictives : `data/demo/`.
- Identifiants et secrets : jamais dans le dépôt (variables Vercel « sensibles »).

## Reste à faire (cahier des charges)
1. Infos client : vrai catalogue (actuellement celui de démonstration), horaires complets, e-mail, mentions légales (RC, ICE, IF) dans Paramètres, second numéro 06 60 40 61 93.
2. Retouches : favicon Nabil, questions de la FAQ (Paramètres), page À propos.
3. E-mails transactionnels (confirmation client, alerte magasin, mot de passe oublié).
