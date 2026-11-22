import { MapPin } from "lucide-react";
import { t } from "@/lib/i18n";

/** Emplacement de la carte quand aucun lien Google Maps n'est encore saisi (modèle de démonstration). */
export function MapPlaceholder({ className = "" }: { className?: string }) {
  return (
    <div className={`grid place-items-center bg-[repeating-linear-gradient(45deg,transparent,transparent_14px,rgba(0,0,0,0.025)_14px,rgba(0,0,0,0.025)_28px)] p-8 text-center ${className}`}>
      <div>
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-white text-accent shadow-soft">
          <MapPin className="size-7" strokeWidth={1.8} />
        </span>
        <p className="mt-4 text-[15px] font-bold">{t("Carte du magasin")}</p>
        <p className="mt-1 text-sm text-muted">{t("Ajoutez votre lien Google Maps dans Paramètres.")}</p>
      </div>
    </div>
  );
}
