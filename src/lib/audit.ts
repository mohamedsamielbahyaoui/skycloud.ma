/** Journal d'activité du back-office : qui a fait quoi, et quand. N'empêche jamais une action d'aboutir. */
import { getAdmin } from "./auth";
import { getDb, type Query } from "./db";

export const AUDIT_LABELS: Record<string, string> = {
  "connexion": "Connexion",
  "produit.cree": "Produit créé",
  "produit.modifie": "Produit modifié",
  "produit.prix": "Prix modifié",
  "produit.stock": "Stock modifié",
  "produit.visibilite": "Visibilité produit",
  "produit.duplique": "Produit dupliqué",
  "produit.supprime": "Produit supprimé",
  "produits.groupe": "Action groupée sur des produits",
  "stock.enregistre": "Stock enregistré",
  "commande.statut": "Statut de commande",
  "commande.note": "Note de commande",
  "commande.encaissement": "Encaissement",
  "commande.retour": "Retour enregistré",
  "promo.enregistre": "Code promo enregistré",
  "promo.supprime": "Code promo supprimé",
  "promo.active": "Code promo activé / désactivé",
  "rayon.enregistre": "Rayon enregistré",
  "rayon.supprime": "Rayon supprimé",
  "marque.logo": "Logo de marque",
  "parametres": "Paramètres enregistrés",
  "demo.reinitialise": "Démonstration réinitialisée",
  "demo.commandes": "Commandes de démonstration",
  "import.produits": "Import de produits",
  "acces.invite": "Invitation envoyée",
  "acces.active": "Accès activé",
  "acces.retire": "Accès retiré",
  "acces.cree": "Accès créé",
  "acces.2fa": "Double authentification",
  "client.supprime": "Compte client supprimé",
  "client.demande": "Demande de suppression traitée",
  "message.statut": "Message",
  "accueil.brouillon": "Brouillon de l'accueil",
  "accueil.publie": "Accueil publié",
  "accueil.version": "Version de l'accueil reprise",
  "media.ajoute": "Photos ajoutées",
  "media.remplace": "Photo remplacée",
  "media.supprime": "Photo supprimée",
};

export async function audit(action: string, target = "", details = "", q?: Query, actor?: { id: number; email: string } | null) {
  try {
    const who = actor === undefined ? await getAdmin() : actor;
    await (q ?? (await getDb()).query)(`INSERT INTO audit_log (admin_id, admin_email, action, target, details) VALUES ($1,$2,$3,$4,$5)`, [
      who?.id ?? null,
      who?.email ?? "",
      action,
      target.slice(0, 200),
      details.slice(0, 500),
    ]);
  } catch {
    // le journal ne bloque jamais l'action elle-même
  }
}

export type AuditEntry = { id: number; adminEmail: string; action: string; target: string; details: string; createdAt: string };

export async function listAudit(q: Query, opts: { search?: string; limit?: number } = {}) {
  const params: unknown[] = [];
  const where = opts.search?.trim() ? `WHERE (admin_email ILIKE $${params.push(`%${opts.search.trim()}%`)} OR target ILIKE $1 OR details ILIKE $1 OR action ILIKE $1)` : "";
  const rows = await q<{ id: number; admin_email: string; action: string; target: string; details: string; created_at: string | Date }>(
    `SELECT * FROM audit_log ${where} ORDER BY created_at DESC, id DESC LIMIT ${Math.min(opts.limit ?? 200, 1000)}`,
    params,
  );
  return rows.map((r): AuditEntry => ({ id: r.id, adminEmail: r.admin_email, action: r.action, target: r.target, details: r.details, createdAt: new Date(r.created_at).toISOString() }));
}
