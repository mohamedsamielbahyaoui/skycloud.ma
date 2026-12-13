/**
 * Carte Google centrée sur le magasin (aucune clé nécessaire).
 * Avec `place` (nom exact de la fiche Google + adresse), la carte affiche la fiche du magasin
 * et son lien « Ouvrir dans Maps » mène à cette fiche ; sinon elle pointe simplement `query` (coordonnées ou adresse).
 */
export function StoreMap({ query, place, name, className = "" }: { query: string; place?: string; name: string; className?: string }) {
  const q = place?.trim() || query;
  if (!q) return null;
  return (
    <iframe
      title={`Carte : ${name}`}
      src={`https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=16&hl=fr&output=embed`}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
      className={`w-full border-0 ${className}`}
    />
  );
}
