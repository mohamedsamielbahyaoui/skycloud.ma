import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, LogOut, TriangleAlert } from "lucide-react";
import { logoutAction } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/auth";
import { getDb, isEphemeralDb } from "@/lib/db";
import { orderStats } from "@/lib/orders";
import { getStore } from "@/lib/store";
import { Logo } from "@/components/Logo";
import { AdminNav } from "@/components/admin/AdminNav";

export const metadata: Metadata = { title: { default: "Back-office", template: "%s | Back-office" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const db = await getDb();
  const [store, stats, ephemeral, [msg]] = await Promise.all([
    getStore(),
    orderStats(db.query),
    isEphemeralDb(),
    db.query<{ n: number }>(`SELECT count(*)::int AS n FROM messages WHERE status = 'nouveau'`),
  ]);
  return (
    <div className="min-h-screen bg-surface lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="bg-dark print:hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="flex items-center justify-between px-5 py-4 lg:py-6">
          <Logo name={store.identity.name} src={store.identity.logoDark} onDark className="h-9" />
          <Link href="/" target="_blank" className="flex items-center gap-1.5 text-xs font-semibold text-white/70 hover:text-white lg:hidden">
            Boutique <ExternalLink className="size-3.5" />
          </Link>
        </div>
        <AdminNav pending={stats.pending} owner={admin.role === "admin"} employee={admin.role === "employe"} messages={msg?.n ?? 0} />
        <div className="mt-auto hidden space-y-1 p-3 lg:block">
          <Link href="/" target="_blank" className="flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[13.5px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white">
            <ExternalLink className="size-[18px]" strokeWidth={1.8} /> Voir la boutique
          </Link>
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[13.5px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white">
              <LogOut className="size-[18px]" strokeWidth={1.8} /> Déconnexion
            </button>
          </form>
          <p className="truncate px-3 pt-2 text-[11px] text-white/40">{admin.email}</p>
        </div>
      </aside>
      <div className="min-w-0">
        {store.demoMode && <p className="bg-highlight px-4 py-1.5 text-center text-[12px] font-semibold text-on-highlight">Mode démonstration : les commandes sont fictives.</p>}
        {ephemeral && (
          <p className="flex items-center justify-center gap-2 bg-red-600 px-4 py-2 text-center text-[12.5px] font-semibold text-white">
            <TriangleAlert className="size-4 shrink-0" /> Base de données temporaire : les modifications et commandes seront perdues au redémarrage. Configurez DATABASE_URL.
          </p>
        )}
        <main className="mx-auto max-w-[1180px] p-4 md:p-8 print:max-w-none print:p-0">{children}</main>
        <form action={logoutAction} className="p-4 text-center lg:hidden">
          <button className="text-sm font-semibold text-muted underline">Déconnexion</button>
        </form>
      </div>
    </div>
  );
}
