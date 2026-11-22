# Commandes fictives de Nabil Store

Instantané des **420 commandes de démonstration** visibles sur https://nabil-store-ma.vercel.app
(exporté le 22/11/2026, de fin mars à fin novembre 2026, 563 articles).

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

## Les recréer ou les retirer depuis le back-office

Tableau de bord → encart **Données de démonstration** (mode démo, rôle Administrateur) :
« Générer des commandes fictives » (420 nouvelles commandes sur 8 mois) ou « Tout supprimer ».

Nouvel instantané depuis le site en ligne : connecté au back-office, ouvrir `/admin/export/demo`.
