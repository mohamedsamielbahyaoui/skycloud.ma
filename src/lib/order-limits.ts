/**
 * Plafonds d'une commande en ligne (protection contre les fausses commandes qui bloqueraient tout le stock).
 * Au-delà, le client passe par un devis ou WhatsApp. Valeurs reprises par le panier et par le serveur.
 */
export const MAX_QTY_PER_LINE = 10; // pièces d'un même article
export const MAX_LINES = 20; // articles différents
export const MAX_UNITS = 30; // pièces au total

export const QTY_LIMIT_MESSAGE = `Pour une commande de plus de ${MAX_QTY_PER_LINE} pièces d'un même article ou de plus de ${MAX_UNITS} pièces au total, demandez un devis ou contactez-nous sur WhatsApp.`;
