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

## Reste à faire (cahier des charges)
1. Infos client : vrai catalogue (actuellement celui de démonstration), horaires complets, e-mail, mentions légales (RC, ICE, IF) dans Paramètres, second numéro 06 60 40 61 93.
2. Retouches : favicon Nabil, questions de la FAQ (Paramètres), page À propos.
3. E-mails transactionnels (confirmation client, alerte magasin, mot de passe oublié).
