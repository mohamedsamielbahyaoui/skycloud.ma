"use client";

import Link from "@/components/PlainLink";
import { useEffect } from "react";
import { ArrowLeft, Printer } from "lucide-react";

/** Barre du bon de commande (masquée à l'impression). Avec ?print=1, la fenêtre d'impression s'ouvre seule. */
export function BonToolbar({ orderId, autoPrint }: { orderId: number; autoPrint: boolean }) {
  useEffect(() => {
    if (!autoPrint) return;
    const t = setTimeout(() => window.print(), 500); // laisse le logo se charger
    return () => clearTimeout(t);
  }, [autoPrint]);
  return (
    <div className="sticky top-0 z-10 border-b border-line bg-white print:hidden">
      <div className="mx-auto flex max-w-[210mm] items-center justify-between gap-3 px-4 py-3">
        <Link href={`/admin/commandes/${orderId}`} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> Retour à la commande
        </Link>
        <button onClick={() => window.print()} className="btn btn-primary !h-10 text-[13.5px]">
          <Printer className="size-4" /> Imprimer ou enregistrer en PDF
        </button>
      </div>
    </div>
  );
}
