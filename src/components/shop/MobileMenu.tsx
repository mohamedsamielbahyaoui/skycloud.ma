"use client";

import Image from "next/image";
import Link from "@/components/PlainLink";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Heart, MapPin, Menu, PackagePlus, Phone, Tag, UserRound, X } from "lucide-react";
import { telLink, whatsappUrl } from "@/lib/format";
import { useT } from "@/lib/i18n-client";
import { useStore } from "../StoreProvider";
import { WhatsAppIcon } from "../Icon";
import { LangSwitch } from "./LangSwitch";

type Cat = { slug: string; name: string; image: string | null; count: number };

/** Menu mobile : tuiles de catégories illustrées (apparition en cascade), raccourcis, contact. */
export function MobileMenu({ categories, budgetMax, links: custom }: { categories: Cat[]; budgetMax: number; links?: { href: string; label: string }[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const store = useStore();
  const pathname = usePathname();

  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Liens du menu choisis dans le Studio de l'accueil (hors rayons, déjà affichés en tuiles)
  const top = custom
    ? custom.map((l) => ({
        ...l,
        icon: l.href.includes("promo=1") || l.href.includes("max=") ? Tag : PackagePlus,
      }))
    : [
        {
          href: "/boutique?tri=nouveautes",
          label: t("Nouveautés"),
          icon: PackagePlus,
        },
        {
          href: `/boutique?max=${budgetMax}&tri=prix-asc`,
          label: t("Petits prix"),
          icon: Tag,
        },
      ];
  const links = [
    ...top,
    { href: "/favoris", label: t("Favoris"), icon: Heart },
    { href: "/compte", label: t("Mon compte"), icon: UserRound },
    { href: "/contact", label: t("Magasin et contact"), icon: MapPin },
  ];

  return (
    <div className="md:hidden">
      <button
        onClick={() => setOpen(true)}
        className="-ms-2 grid size-11 place-items-center rounded-full transition active:bg-surface"
        aria-label={t("Ouvrir le menu")}
        aria-expanded={open}
      >
        <Menu className="size-6" strokeWidth={1.8} />
      </button>
      {/* Rendu à la racine de la page : le menu passe au-dessus de l'en-tête ET de la barre de navigation du bas */}
      {mounted &&
        createPortal(
          <div className={`fixed inset-0 z-[60] md:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open} inert={!open}>
            <div
              onClick={() => setOpen(false)}
              className={`absolute inset-0 bg-ink/50 backdrop-blur-[2px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
            />
            <aside
              role="dialog"
              aria-label={t("Menu")}
              className={`absolute inset-y-0 start-0 flex w-[90%] max-w-sm flex-col rounded-e-[28px] bg-white shadow-2xl transition-transform duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? "translate-x-0" : "-translate-x-full rtl:translate-x-full"}`}
            >
              <div className="flex h-16 shrink-0 items-center justify-between px-5">
                <span className="text-[19px] font-bold">{t("Catégories")}</span>
                <div className="flex items-center gap-1">
                  <LangSwitch />
                  <button
                    onClick={() => setOpen(false)}
                    className="grid size-10 place-items-center rounded-full bg-surface transition active:scale-90"
                    aria-label={t("Fermer le menu")}
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-4 pb-4">
                <ul className="grid grid-cols-2 gap-2.5">
                  {categories.map((c, i) => (
                    <li
                      key={c.slug}
                      className={`transition duration-500 ease-out ${open ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
                      style={{
                        transitionDelay: open ? `${90 + i * 45}ms` : "0ms",
                      }}
                    >
                      <Link
                        href={`/categorie/${c.slug}`}
                        className="relative flex h-[112px] flex-col overflow-hidden rounded-[20px] p-3 transition-transform duration-200 active:scale-[0.96]"
                        style={{
                          backgroundColor: `color-mix(in srgb, var(--accent) ${[7, 11, 5, 9][i % 4]}%, white)`,
                        }}
                      >
                        <span className="relative z-10 text-[13.5px] font-bold leading-tight">{c.name}</span>
                        <span className="relative z-10 text-[11.5px] text-ink/75">{c.count > 1 ? t("{n} produits", { n: c.count }) : t("1 produit")}</span>
                        {c.image && <Image src={c.image} alt="" width={96} height={96} className="absolute -bottom-1.5 end-0 size-[74px] object-contain mix-blend-multiply" />}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href="/boutique" className="btn btn-dark mt-3 w-full">
                  {t("Tout le catalogue")}
                </Link>
                <ul className="mt-3 grid gap-0.5">
                  {links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="flex items-center gap-3 rounded-[14px] px-3 py-3 text-[15px] font-semibold transition active:bg-surface">
                        <span className="grid size-9 place-items-center rounded-full bg-accent-soft text-accent">
                          <l.icon className="size-[18px]" />
                        </span>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid shrink-0 grid-cols-2 gap-2 p-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                {
                  <a href={whatsappUrl(store.whatsapp, "Bonjour, j'ai une question.")} target="_blank" rel="noopener" className="btn bg-[#0D7A3E] px-3 text-[14px] text-white">
                    <WhatsAppIcon className="size-5" /> WhatsApp
                  </a>
                }
                {store.phone && (
                  <a href={telLink(store.phone)} className="btn btn-outline px-3 text-[14px]">
                    <Phone className="size-[18px]" /> {t("Appeler")}
                  </a>
                )}
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </div>
  );
}
