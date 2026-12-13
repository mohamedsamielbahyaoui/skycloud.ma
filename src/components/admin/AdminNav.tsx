"use client";

import Link from "@/components/PlainLink";
import { usePathname } from "next/navigation";
import { ArrowDownUp, BadgeCheck, BarChart3, Boxes, CircleUser, FolderTree, Images, LayoutDashboard, Mail, Package, PanelsTopLeft, ScrollText, Settings, ShoppingCart, Tag, UserCog, Users } from "lucide-react";

type NavLink = { href: string; label: string; icon: typeof LayoutDashboard; exact?: boolean; manager?: true; owner?: true };

/** Menu du back-office, rangé par sections (titres visibles sur ordinateur). */
const SECTIONS: { title: string | null; links: NavLink[] }[] = [
  {
    title: null,
    links: [{ href: "/admin", label: "Tableau de bord", icon: LayoutDashboard, exact: true }],
  },
  {
    title: "Ventes",
    links: [
      { href: "/admin/commandes", label: "Commandes", icon: ShoppingCart },
      { href: "/admin/clients", label: "Clients", icon: Users, manager: true },
      { href: "/admin/messages", label: "Messages", icon: Mail },
      { href: "/admin/promotions", label: "Promotions", icon: Tag, manager: true },
      { href: "/admin/statistiques", label: "Statistiques", icon: BarChart3, manager: true },
    ],
  },
  {
    title: "Catalogue",
    links: [
      { href: "/admin/produits", label: "Produits", icon: Package, manager: true },
      { href: "/admin/stock", label: "Stock", icon: Boxes },
      { href: "/admin/categories", label: "Catégories", icon: FolderTree, manager: true },
      { href: "/admin/marques", label: "Marques", icon: BadgeCheck, manager: true },
      { href: "/admin/import-export", label: "Import / export", icon: ArrowDownUp, manager: true },
    ],
  },
  {
    title: "Site",
    links: [
      { href: "/admin/accueil", label: "Studio de l'accueil", icon: PanelsTopLeft, manager: true },
      { href: "/admin/medias", label: "Médiathèque", icon: Images, manager: true },
    ],
  },
  {
    title: "Réglages",
    links: [
      { href: "/admin/parametres", label: "Paramètres", icon: Settings, owner: true },
      { href: "/admin/utilisateurs", label: "Accès & équipe", icon: UserCog, owner: true },
      { href: "/admin/journal", label: "Journal d'activité", icon: ScrollText, owner: true },
      { href: "/admin/mon-compte", label: "Mon compte", icon: CircleUser },
    ],
  },
];

export function AdminNav({ pending, owner, employee = false, messages = 0 }: { pending: number; owner: boolean; employee?: boolean; messages?: number }) {
  const pathname = usePathname();
  const allowed = (l: NavLink) => (owner || !l.owner) && (!employee || !l.manager);
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:gap-0 lg:px-3 lg:pb-0" aria-label="Back-office">
      {SECTIONS.map((section) => {
        const links = section.links.filter(allowed);
        if (!links.length) return null;
        return (
          // Mobile : une seule rangée qui défile (les titres sont masqués) ; ordinateur : sections empilées
          <div key={section.title ?? "accueil"} className="contents lg:block lg:pb-2" role="group" aria-label={section.title ?? undefined}>
            {section.title && <p className="hidden px-3 pb-1.5 pt-3 text-[10.5px] font-bold uppercase tracking-[0.12em] text-white/40 lg:block">{section.title}</p>}
            {links.map((l) => {
              const active = l.exact ? pathname === l.href : pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[13.5px] font-semibold transition lg:py-2 ${active ? "bg-white text-ink" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
                >
                  <l.icon className="size-[18px]" strokeWidth={1.8} />
                  {l.label}
                  {l.href === "/admin/commandes" && pending > 0 && <span className="tabular ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-highlight px-1.5 text-[11px] font-bold text-on-highlight">{pending}</span>}
                  {l.href === "/admin/messages" && messages > 0 && <span className="tabular ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-highlight px-1.5 text-[11px] font-bold text-on-highlight">{messages}</span>}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
