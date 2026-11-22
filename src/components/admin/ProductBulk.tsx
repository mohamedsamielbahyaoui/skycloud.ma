"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Copy, Loader2 } from "lucide-react";
import { bulkProducts, duplicateProduct } from "@/app/admin/actions";

/** Barre d'actions groupées : agit sur les cases « ids » cochées dans la liste (attribut form="bulk"). */
export function BulkBar({ total }: { total: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const boxes = () => [...document.querySelectorAll<HTMLInputElement>('input[name="ids"][form="bulk"]')];
  const [count, setCount] = useState(0);

  function run(action: "show" | "hide" | "feature" | "unfeature" | "delete") {
    const ids = boxes().filter((b) => b.checked).map((b) => Number(b.value));
    if (!ids.length) return setMsg("Cochez au moins un produit.");
    if (action === "delete" && !confirm(`Supprimer définitivement ${ids.length} produit(s) ?`)) return;
    start(async () => {
      const r = await bulkProducts(ids, action);
      setMsg(r.ok ? `${ids.length} produit(s) mis à jour.` : r.error);
      boxes().forEach((b) => (b.checked = false));
      setCount(0);
      router.refresh();
    });
  }

  return (
    <form
      id="bulk"
      onChange={() => setCount(boxes().filter((b) => b.checked).length)}
      onSubmit={(e) => e.preventDefault()}
      className="mb-3 flex flex-wrap items-center gap-2 rounded-card bg-white px-4 py-2.5 text-[13px] ring-1 ring-line"
    >
      <label className="flex items-center gap-2 font-semibold">
        <input
          type="checkbox"
          className="size-4 accent-[var(--accent)]"
          aria-label="Tout sélectionner"
          onChange={(e) => {
            boxes().forEach((b) => (b.checked = e.target.checked));
            setCount(e.target.checked ? boxes().length : 0);
          }}
        />
        {count ? `${count} sélectionné(s)` : `Tout sélectionner (${total})`}
      </label>
      <span className="mx-1 h-5 w-px bg-line" />
      {(
        [
          ["show", "Publier"],
          ["hide", "Masquer"],
          ["feature", "Mettre en vedette"],
          ["unfeature", "Retirer de la vedette"],
        ] as const
      ).map(([a, label]) => (
        <button key={a} type="button" disabled={pending || !count} onClick={() => run(a)} className="h-8 rounded-btn bg-surface px-3 font-semibold transition hover:bg-line disabled:opacity-40">
          {label}
        </button>
      ))}
      <button type="button" disabled={pending || !count} onClick={() => run("delete")} className="h-8 rounded-btn px-3 font-semibold text-danger ring-1 ring-red-200 transition hover:bg-red-50 disabled:opacity-40">
        Supprimer
      </button>
      {pending && <Loader2 className="size-4 animate-spin text-muted" />}
      {msg && <span className="ms-auto text-muted">{msg}</span>}
    </form>
  );
}

export function DuplicateButton({ id }: { id: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      title="Dupliquer"
      aria-label="Dupliquer le produit"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await duplicateProduct(id);
          if (r.ok) router.push(`/admin/produits/${r.id}?ok=copie`);
        })
      }
      className="grid size-8 place-items-center rounded-btn text-muted transition hover:bg-surface hover:text-ink"
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Copy className="size-4" />}
    </button>
  );
}
