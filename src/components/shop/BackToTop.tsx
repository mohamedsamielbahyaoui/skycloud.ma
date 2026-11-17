"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";
import { useT } from "@/lib/i18n-client";

/** Bouton « Haut de page », au-dessus du bouton WhatsApp. Il apparaît après un peu de défilement. */
export function BackToTop() {
  const t = useT();
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Sur mobile, ces pages ont déjà une barre d'achat fixe en bas.
  const busy = pathname.startsWith("/commande") || pathname.startsWith("/produit/") || pathname === "/panier";
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label={t("Haut de page")}
      title={t("Haut de page")}
      tabIndex={show ? 0 : -1}
      aria-hidden={!show}
      className={`fixed bottom-[calc(74px+env(safe-area-inset-bottom))] end-4 z-30 size-11 place-items-center rounded-full bg-white text-ink shadow-pop transition duration-300 hover:-translate-y-1 hover:bg-ink hover:text-white md:bottom-[92px] md:end-6 md:size-[52px] ${busy ? "hidden md:grid" : "grid"} ${show ? "opacity-100" : "pointer-events-none translate-y-3 opacity-0"}`}
    >
      <ArrowUp className="size-5" />
    </button>
  );
}
