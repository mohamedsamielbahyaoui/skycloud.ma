# Journal de finalisation

Chaque ligne est un cycle : constat → correction → vérification.

| # | Constat | Correction | Vérification |
|---|---|---|---|
| 1 | Accueil chargé d'effets (fond lumineux, anneaux, bande défilante, compteurs) | Bannière claire, encarts catégories, blocs sobres | Captures 390 px et 1440 px |
| 2 | Photos de tailles et de fonds différents | `scripts/normalize-images.py` : fond blanc, cadrage carré, marge identique (135 photos) | Planche de contrôle des 51 produits |
| 3 | Petites photos restées minuscules après recadrage | Agrandissement à la taille du cadre | Planche de contrôle |
| 4 | Fonds gris clair non reconnus | Remise à blanc des fonds clairs uniformes | Planche de contrôle |
| 5 | « Rayons » | « Catégories » partout, boutique et back-office | Recherche dans le code |
| 6 | Zoom produit limité au survol | Plein écran, miniatures, clavier, pincement sur mobile | Test navigateur aux deux tailles |
| 7 | Visionneuse recouverte par la colonne voisine | Rendu dans `document.body` | Test navigateur |
| 8 | Barre de navigation basse sur mobile | Supprimée ; recherche toujours visible en haut | Capture |
| 9 | Deux polices, graisses très fortes | Une police (Inter), graisses réduites | Capture |
| 10 | Boutons de formes variées | Classes `.btn` uniques (8 px) | Capture |
| 11 | Bouton « + » rond sur les cartes | Bouton panier carré | Capture |
| 12 | Textes légaux génériques | Textes fondés sur les lois 31-08, 09-08 et 53-05 | Lecture des 5 pages en ligne |
| 13 | JSON enregistré deux fois avec PostgreSQL (pages en erreur) | Paramètres typés `text` puis convertis ; 51 produits réparés | Parcours complet en ligne |
| 14 | Fonctions hébergées loin de la base | Région `fra1` | Temps de réponse |
| 15 | Page de commande peu lisible | Cartes à icône, zones en boutons radio, récapitulatif repliable sur mobile, total mis en valeur | Captures 375 px et 1440 px |
| 16 | Double clic possible sur « Confirmer » | Identifiant de demande unique + index unique en base | Test unitaire dédié |
| 17 | Aucune limite d'envoi de commandes | 6 par connexion et 4 par téléphone, par demi-heure | 5e commande refusée (test navigateur) |
| 18 | Coupure réseau non gérée à la commande | Message clair, données conservées, renvoi sans doublon | Lecture du code + test anti-doublon |
| 19 | Coordonnées à ressaisir à chaque commande | Pré-remplissage depuis l'appareil | Test navigateur |
| 20 | Page de confirmation chargée d'animations | Carte sobre, numéro, 3 étapes, récapitulatif, WhatsApp | Captures |
| 21 | Panier : fond gris, bouton spécifique | Carte blanche, total mis en valeur, bouton commun | Captures |
| 22 | Pas de politique de contenu ni HSTS | En-têtes CSP et HSTS | `curl -I` en ligne |
| 23 | Pas de fil d'Ariane ni de fiche magasin pour Google | Données `BreadcrumbList` et `ElectronicsStore` | Lecture du HTML |
| 24 | Adresses canoniques absentes sur plusieurs pages | Canonique par page | Lecture du HTML |
| 25 | Page inexistante renvoyée avec le code 200 | Suppression de l'écran de chargement global : vrai 404 | `curl` sur 4 adresses |
| 26 | Police inutilisée encore chargée | Dépendance retirée | Build |
| 27 | Listes du back-office illisibles sur téléphone | Cartes pour les commandes et les produits | Captures 375 px |
| 28 | Aucune procédure de sauvegarde | `npm run db:backup` / `db:restore` | Aller-retour identique |
| 29 | Débordement horizontal à 768 px (menu des catégories trop large) | Largeur bornée à l'écran | Contrôle automatique à 8 largeurs, 320 à 1440 px |
| 30 | Bannière collée aux bords sur tablette | Marges dès 768 px | Capture 768 px |
| 31 | Aucun suivi après la commande | Frise de statut sur la page de confirmation (lien conservé par le client) | Capture |
| 32 | Achat en plusieurs clics | Bouton « Commander maintenant » sur la fiche produit | Test navigateur à 320 px |
| 33 | Barre d'achat mobile toujours affichée, texte sur deux lignes | Affichée seulement quand le bouton principal sort de l'écran | Test de défilement |
| 34 | 46 défauts d'accessibilité relevés par axe (contrastes, tiroirs fermés focalisables, rôle de liste) | Vert assombri, attribut `inert`, structure corrigée | axe WCAG A/AA : 0 violation sur 8 pages × 2 tailles |
| 35 | Connexion admin limitée par compte seulement | Limite supplémentaire par connexion (20 essais / 15 min) | Parcours complet |
| 36 | Encarts de catégorie qui se chevauchent à 320 px | Image réduite et ancrée en bas | Capture 320 px |
| 37 | Nouvelles commandes invisibles sans recharger le back-office | Actualisation automatique chaque minute (tableau de bord, commandes) | Lecture du code, build |
| 38 | Limite de commandes bloquante en local (adresse inconnue) | Limite par connexion ignorée sans adresse ; seuils réglables | 5e commande refusée, 4 premières acceptées |
| 39 | Balise HTML saisie comme nom de client | Aucune correction nécessaire : React échappe le texte | Test navigateur (aucune exécution) |
| 40 | Liens internes | Aucun lien cassé sur 68 pages ; titres tous différents | Parcours automatique |
| 41 | Palette fixée à la main | Couleur principale extraite du logo (contraste garanti), aperçu, correction manuelle possible | Lecture du code, build |
| 42 | Pas de favoris | Cœur sur les cartes, page « Mes favoris », compteur dans l'en-tête et la barre mobile | Test navigateur |
| 43 | Navigation mobile sans barre basse | Barre Accueil / Catégories / Favoris / WhatsApp / Panier | Capture 375 px |
| 44 | Accueil : sélections répétitives | Promotions, Les plus commandés, Nouveautés, Petits prix, sans produit en double ; sections vides masquées | Lecture du code, capture |
| 45 | Avis Google | Lien vers la fiche Google (aucun avis inventé) | Capture |
| 46 | Fiche produit sans référence ni état | Référence, état neuf, retrait en magasin ; miniature dans la barre d'achat | Capture |
| 47 | Recherche limitée au nom et à la marque | Référence (SKU) prise en compte dans les suggestions | Lecture du code |
| 48 | Commande : CGV implicites | Case à cocher obligatoire, vérifiée côté serveur | Test navigateur + test unitaire |
| 49 | Bouton de confirmation hors écran sur mobile | Barre fixe avec le total | Capture 375 px |
| 50 | Retrait en magasin non géré | Mode de réception, gratuit, paiement au retrait, activable dans les paramètres | Test navigateur + test unitaire |
| 51 | Suivi réservé au lien de confirmation | Page « Suivre ma commande » (numéro + téléphone, essais limités) | Test navigateur (bon et mauvais téléphone) |
| 52 | Formulaire de suivi vidé après une erreur | Saisies conservées | Test navigateur |
| 53 | Pas de fichier clients | Module Clients (par téléphone, total, dernière commande) | Test navigateur |
| 54 | Pas d'import/export | Exports CSV produits, commandes, clients ; import produits tout ou rien | Aller-retour testé, fichier invalide refusé |
| 55 | Un seul type de compte | Rôles administrateur et gestionnaire, gestion des comptes, changement de mot de passe | 4 contrôles d'accès testés |
| 56 | Micro-interactions absentes | Élévation des cartes, zoom léger, retour au clic, cœur animé (mouvements réduits respectés) | Capture, lecture du code |
| 57 | Site en français uniquement | Français, anglais, arabe : sélecteur en haut, cookie, dictionnaire `src/lib/i18n-dict.ts` (environ 290 textes), mise en page de droite à gauche | Captures arabe et anglais, téléphone et ordinateur |
| 58 | Numéros de téléphone inversés en arabe | Numéros isolés de gauche à droite | Capture |
| 59 | Bannière sans photo | Photo de fond fixe, produits qui défilent par-dessus | Captures |
| 60 | Encarts latéraux sans visuel | « Nouveautés » et « Contactez-nous » sur photo | Captures |
| 61 | Catégories peu visibles | Grandes tuiles arrondies, visuel animé au survol | Captures |
| 62 | Cadres et fonds gris | Cadres supprimés, formes arrondies, fonds teintés par la couleur du logo | Captures |
| 63 | Menus sobres | Méga-menu et menu mobile en tuiles illustrées, apparition en cascade | Captures |
| 64 | Marques en texte | Logos officiels pour 7 marques, nom pour les autres | Capture |
| 65 | Garanties en haut de page | Déplacées avant le bloc magasin | Capture |
| 66 | Pas d'avis | Note générale et avis Google recopiés de la fiche (réglables dans la configuration) | Capture |
| 67 | Liens vers l'administration visibles | Retirés du site : accès par /admin uniquement | Recherche dans le code |
| 68 | Page de suivi | Supprimée (les commandes sont dans le compte client) | 404 vérifié après déploiement |
| 69 | Pas de compte client | Inscription par téléphone, connexion, commandes, informations, pré-remplissage | 8 contrôles navigateur |
| 70 | Un jeton client aurait pu être présenté comme jeton administrateur | Audience distincte dans les jetons | Test : jeton client refusé par /admin |
| 71 | Mode démonstration actif | Coupé en production (`STORE_DEMO_MODE=false`) : commandes réelles, site ouvert à Google | Parcours complet sans mention fictive |
| 72 | Zone locale sans Sala Al Jadida | « Rabat, Témara et Sala Al Jadida », modifiable dans Paramètres | Lecture du site en ligne |
| 73 | Logos de marques non modifiables | Module Marques dans le back-office (envoi et retrait) ; logos Anker et Goui ajoutés | Build, lecture du code |
| 74 | Photos d'accueil non modifiables | Envoi des trois photos depuis Paramètres | Build, lecture du code |
| 75 | Pas de présentation du magasin | Bloc « Une équipe près de chez vous » avec photo du magasin, envoyée depuis Paramètres | Envoi testé dans le back-office, capture |
