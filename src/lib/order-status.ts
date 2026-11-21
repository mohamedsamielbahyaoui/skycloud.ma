/** Statuts de commande (fichier sans dépendance serveur : utilisable côté navigateur). */
export const ORDER_STATUSES = ["nouvelle", "confirmee", "expediee", "livree", "annulee"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const STATUS_LABELS: Record<OrderStatus, string> = {
  nouvelle: "Nouvelle",
  confirmee: "Confirmée",
  expediee: "Expédiée",
  livree: "Livrée",
  annulee: "Annulée",
};

