/** Le back-office reste en français, de gauche à droite, quelle que soit la langue choisie dans la boutique. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div dir="ltr" lang="fr">
      {children}
    </div>
  );
}
