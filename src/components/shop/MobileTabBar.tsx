"use client";
import { useT } from "@/lib/i18n-client";

import Link from "@/components/PlainLink";
import { usePathname } from "next/navigation";
import { Heart, Home, LayoutGrid, ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart";
import { useFavorites } from "@/lib/favorites";
import { whatsappUrl } from "@/lib/format";
import { useStore } from "../StoreProvider";
import { WhatsAppIcon } from "../Icon";

/** Barre de navigation fixe en bas de l'écran (mobile). Masquée là où une barre d'action la remplace. */
export function MobileTabBar() {
  const t = useT();
  const pathname = usePathname();
  const { count, setOpen, ready, bump } = useCart();
  const fav = useFavorites();
  const { whatsapp } = useStore();
  if (pathname.startsWith("/produit/") || pathname.startsWith("/commande")) return null;

  const item = "relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold transition-colors active:bg-surface";
  const badge = "tabular absolute -end-2.5 -top-1.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent ring-2 ring-white";
  const tab = (href: string, label: string, Icon: typeof Home, active: boolean, n = 0) => (
    <Link href={href} className={`${item} ${active ? "text-accent-ink" : "text-ink/65"}`} aria-current={active ? "page" : undefined}>
      <span className={`absolute top-0 h-[3px] w-9 rounded-b-full bg-accent transition-transform duration-200 ${active ? "scale-x-100" : "scale-x-0"}`} />
      <span className="relative">
        <Icon className="size-[22px]" strokeWidth={active ? 2.1 : 1.7} />
        {n > 0 && <span className={badge}>{n}</span>}
      </span>
      {t(label)}
    </Link>
  );

  return (
    <nav aria-label={t("Navigation principale")} className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden" style={{ height: "calc(58px + env(safe-area-inset-bottom))" }}>
      {tab("/", "Accueil", Home, pathname === "/")}
      {tab("/categories", "Catégories", LayoutGrid, pathname.startsWith("/boutique") || pathname.startsWith("/categorie"))}
      {tab("/favoris", "Favoris", Heart, pathname === "/favoris", fav.ready ? fav.slugs.length : 0)}
      {(
        <a href={whatsappUrl(whatsapp, "Bonjour, j'ai une question sur un produit.")} target="_blank" rel="noopener" className={`${item} text-[#0D7A3E]`}>
          <WhatsAppIcon className="size-[22px]" />
          {t("WhatsApp")}
        </a>
      )}
      <button type="button" onClick={() => setOpen(true)} className={`${item} ${pathname === "/panier" ? "text-accent-ink" : "text-ink/65"}`} aria-label={t("Ouvrir le panier, {n} article(s)", { n: count })}>
        <span className="relative">
          <ShoppingBag className="size-[22px]" strokeWidth={1.7} />
          {ready && count > 0 && (
            <span key={bump} className={`${badge} animate-pop`}>
              {count}
            </span>
          )}
        </span>
        {t("Panier")}
      </button>
    </nav>
  );
}
