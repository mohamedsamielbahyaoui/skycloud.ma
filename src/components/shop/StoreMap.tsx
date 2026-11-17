/** Carte Google centrée sur le magasin (aucune clé nécessaire). */
export function StoreMap({ query, name, className = "" }: { query: string; name: string; className?: string }) {
  if (!query) return null;
  return (
    <iframe
      title={`Carte : ${name}`}
      src={`https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&hl=fr&output=embed`}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
      className={`w-full border-0 ${className}`}
    />
  );
}
