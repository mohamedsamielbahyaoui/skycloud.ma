"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowDownUp, BadgeCheck, FolderTree, LayoutDashboard, Package, Settings, ShoppingCart, UserCog, Users } from "lucide-react";

const LINKS = [
  { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
  { href: "/admin/commandes", label: "Commandes", icon: ShoppingCart },
  { href: "/admin/produits", label: "Produits", icon: Package },
  { href: "/admin/categories", label: "Catégories", icon: FolderTree },
  { href: "/admin/marques", label: "Marques", icon: BadgeCheck },
  { href: "/admin/clients", label: "Clients", icon: Users },
  { href: "/admin/import-export", label: "Import / export", icon: ArrowDownUp },
  { href: "/admin/parametres", label: "Paramètres", icon: Settings, owner: true },
  { href: "/admin/utilisateurs", label: "Utilisateurs", icon: UserCog, owner: true },
];

export function AdminNav({ pending, owner }: { pending: number; owner: boolean }) {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3 lg:pb-0" aria-label="Back-office">
      {LINKS.filter((l) => owner || !("owner" in l)).map((l) => {
        const active = l.exact ? pathname === l.href : pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[13.5px] font-semibold transition ${active ? "bg-white text-ink" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
          >
            <l.icon className="size-[18px]" strokeWidth={1.8} />
            {l.label}
            {l.href === "/admin/commandes" && pending > 0 && <span className="tabular ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-highlight px-1.5 text-[11px] font-bold text-on-highlight">{pending}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
