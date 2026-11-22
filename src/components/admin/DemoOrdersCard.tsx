"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { deleteDemoOrders, generateDemoOrders } from "@/app/admin/demo-actions";

/** Encart « Données de démonstration » du tableau de bord (mode démo, administrateur). */
export function DemoOrdersCard({ seeded }: { seeded: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: typeof generateDemoOrders, done: (n: number) => string) =>
    start(async () => {
      const res = await fn();
      setMsg(res.ok ? { ok: true, text: done(res.count) } : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  return (
    <section className="mt-6 rounded-card bg-white p-5 ring-1 ring-line" aria-labelledby="demo-orders-title">
      <div className="flex flex-wrap items-start gap-4">
        <FlaskConical className="mt-0.5 size-5 shrink-0 text-accent" strokeWidth={1.8} />
        <div className="min-w-0 flex-1">
          <h2 id="demo-orders-title" className="font-extrabold">Données de démonstration</h2>
          <p className="mt-1 text-[13px] text-muted">
            Crée 420 commandes fictives sur les 8 derniers mois pour remplir le tableau de bord et les statistiques. Elles sont marquées « Démo », ne modifient ni le stock ni les produits, et se suppriment en un clic.
          </p>
          <p className="mt-1 text-[13px]">
            Actuellement : <strong className="tabular">{seeded}</strong> commande{seeded > 1 ? "s" : ""} de démonstration.
          </p>
          {msg && <p role="status" className={`mt-2 text-[13px] font-semibold ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending} onClick={() => run(generateDemoOrders, (n) => `${n} commandes fictives créées.`)} className="btn btn-primary !h-10 text-[13px] disabled:opacity-60">
            {pending ? "Patientez…" : "Générer des commandes fictives"}
          </button>
          {seeded > 0 && (
            <button
              type="button"
              disabled={pending}
              onClick={() => confirm("Supprimer toutes les commandes de démonstration générées ?") && run(deleteDemoOrders, (n) => `${n} commandes fictives supprimées.`)}
              className="btn btn-outline !h-10 text-[13px] disabled:opacity-60"
            >
              Tout supprimer
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
