"use client";
import { useT } from "@/lib/i18n-client";

import { usePathname } from "next/navigation";
import { whatsappUrl } from "@/lib/format";
import { useStore } from "../StoreProvider";
import { WhatsAppIcon } from "../Icon";

/** Bouton WhatsApp flottant, présent sur toutes les pages. */
export function WhatsAppFloat() {
  const t = useT();
  const { whatsapp } = useStore();
  const pathname = usePathname();
  // Sur mobile, la barre du bas contient déjà WhatsApp ; le bouton rond n'y apparaît que sur les pages sans cette barre.
  const noTabBar = pathname.startsWith("/produit/") || pathname.startsWith("/commande");
  return (
    <a
      href={whatsappUrl(whatsapp, "Bonjour, j'ai une question sur un produit.")}
      target="_blank"
      rel="noopener"
      aria-label={t("Nous écrire sur WhatsApp")}
      /* En bas de l'écran ; remonte seulement quand la barre d'achat flottante de la fiche produit est affichée */
      className={`fixed bottom-[calc(6px+env(safe-area-inset-bottom))] end-4 z-30 transition-[bottom,background-color] duration-300 [[data-buybar]_&]:bottom-[calc(86px+env(safe-area-inset-bottom))] size-11 place-items-center rounded-full bg-[#0D7A3E] text-white shadow-pop hover:bg-[#0A6534] md:bottom-6 md:end-6 md:grid md:size-[52px] ${noTabBar ? "grid" : "hidden"}`}
    >
      <WhatsAppIcon className="size-[26px]" />
    </a>
  );
}
