"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Loader2, Printer } from "lucide-react";
import { changeOrderStatus } from "@/app/admin/actions";
import { ORDER_STATUSES, STATUS_LABELS, type OrderStatus } from "@/lib/order-status";

export function OrderStatusControl({ id, status }: { id: number; status: OrderStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function set(next: OrderStatus) {
    if (next === "annulee" && !confirm("Annuler cette commande ? Les articles seront remis en stock.")) return;
    setError(null);
    start(async () => {
      const res = await changeOrderStatus(id, next);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {ORDER_STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => set(s)}
            disabled={pending || s === status}
            className={`h-10 rounded-btn px-4 text-[13px] font-semibold transition disabled:cursor-default ${
              s === status ? "bg-ink text-white" : s === "annulee" ? "text-danger ring-1 ring-red-200 hover:bg-red-50" : "bg-white ring-1 ring-line hover:ring-ink/50"
            }`}
          >
            {STATUS_LABELS[s]}
          </button>
        ))}
        {pending && <Loader2 className="size-5 animate-spin self-center text-muted" />}
      </div>
      {error && (
        <p className="mt-3 text-[13px] font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function PrintButton({ label = "Imprimer" }: { label?: string }) {
  return (
    <button onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-btn bg-white px-4 text-[13.5px] font-semibold ring-1 ring-line transition hover:ring-ink/40 print:hidden">
      <Printer className="size-4" /> {label}
    </button>
  );
}
