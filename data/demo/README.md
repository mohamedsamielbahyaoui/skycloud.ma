# Commandes fictives du modèle

**420 commandes de démonstration** (fin mars → fin novembre 2026, 580 articles du catalogue de démonstration),
pour présenter un tableau de bord et des statistiques vivants. Ce sont celles de la démo en ligne
https://modele-boutique.vercel.app.

| Fichier | Rôle |
|---|---|
| `commandes-fictives.json` | Données complètes : clients, villes, statuts, dates, encaissements, articles. Rechargeable dans une base. |
| `commandes-fictives.csv` | Même contenu, lisible sur GitHub ou dans Excel. |

Toutes les commandes sont **fictives** : noms inventés, numéros en 06 00 …, marquées « Fictive » dans le back-office.
Elles ne modifient ni le stock ni les produits.

## Recharger ces commandes

```bash
npm run demo:import                # base locale (./.data) ou DATABASE_URL de .env.local
npm run demo:import -- --replace   # remplace les commandes fictives déjà présentes
```

## Les créer ou les retirer depuis le back-office

Tableau de bord → encart **Données de démonstration** (mode démo, rôle Administrateur) :
« Générer des commandes fictives » (420 commandes sur 8 mois, avec les zones de la boutique) ou « Tout supprimer ».

Nouvel instantané depuis un site en ligne : connecté au back-office, ouvrir `/admin/export/demo`.

⚠️ Avant l'ouverture réelle d'une boutique : « Tout supprimer », puis `STORE_DEMO_MODE=false`.
